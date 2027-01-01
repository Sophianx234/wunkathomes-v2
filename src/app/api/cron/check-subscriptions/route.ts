import { NextResponse } from "next/server";
import { connectToDatabase } from "@/config/DbConnect";
import Lease from "@/models/lease";
import "@/models/user";
import "@/models/listing";
import SmartLock from "@/models/smartlock";
import AccessLog from "@/models/accesslog";
import { sendEmail } from "@/lib/resend";
import React from "react";
import SubscriptionReminderEmail from "@/components/email/subscription-reminder-mail";
import { deleteTemporaryPin } from "@/lib/tuya";
// Import your email template (adjust path as needed)

export const dynamic = "force-dynamic"; // Ensure Next.js doesn't statically cache this route

export async function GET(request: Request) {
  try {
    // 1. Zero-Trust Authorization: Ensure ONLY your cron service can trigger this
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET_KEY}`) {
      console.warn("[SECURITY] Unauthorized cron execution attempt.");
      return new NextResponse("Unauthorized", { status: 401 });
    }

    await connectToDatabase();
    const now = new Date();

    let totalProcessed = 0;

    // ============================================================================
    // HELPER FUNCTION: Process specific milestones to keep code DRY
    // ============================================================================
    async function processMilestone(
      milestoneKey: "milestone1" | "milestone2" | "milestone3" | "expired",
      emailSubjectPrefix: string
    ) {
      // Find all active leases where this milestone's date has passed and the email hasn't been sent
      const query: any = { status: "Active" };
      query[`reminders.${milestoneKey}.triggerDate`] = { $lte: now };
      query[`reminders.${milestoneKey}.sent`] = false;

      // Only fetch exactly what we need to save memory
      const leases = await Lease.find(query)
        .populate("userId", "email name")
        .populate("listingId", "title propertyId");

      for (const lease of leases) {
        if (!lease.userId?.email) continue;

        // Calculate exact days remaining for the email copy
        const daysLeft = Math.max(0, Math.ceil((lease.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        const subject = daysLeft === 0 
          ? `Action Required: Your lease for ${lease.listingId.title} has expired`
          : `${emailSubjectPrefix}: ${daysLeft} days left on your lease`;

        try {
          // 1. Data Enrichment: Check if this lease/property has a Smart Lock (listingId first)
          let hasSmartLock = false;
          let lock = null;
          try {
            lock =
              (await SmartLock.findOne({ listingId: lease.listingId._id })) ||
              (lease.listingId.propertyId
                ? await SmartLock.findOne({ propertyId: lease.listingId.propertyId, listingId: null })
                : null);
            if (lock && lock.tuyaDeviceId) {
              hasSmartLock = true;
            }
          } catch (lockError) {
            console.error(`[CRON WARNING] Failed to query SmartLock for Lease ${lease._id}:`, lockError);
          }

          // 2. Fire the email conditionally customized by hasSmartLock
          await sendEmail({
            to: lease.userId.email,
            subject: subject,
            react: React.createElement(SubscriptionReminderEmail, {
              userName: lease.userId.name,
              propertyTitle: lease.listingId.title,
              daysRemaining: daysLeft,
              endDate: lease.endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
              hasSmartLock: hasSmartLock
            })
          });

          // 3. Mark as sent (Idempotency)
          // Note: When milestoneKey === "expired", the tenant enters a 7-day grace period.
          // Hard lockout & status = "Expired" happen in processGracePeriodLockout() after 7 days.
          lease.reminders[milestoneKey].sent = true;

          await lease.save();
          totalProcessed++;

        } catch (emailError) {
          console.error(`[NON-FATAL] Failed to send ${milestoneKey} email to ${lease.userId.email}:`, emailError);
          // We do NOT set sent: true here, so the cron will try again tomorrow
        }
      }
    }

    // ============================================================================
    // EXECUTE THE MILESTONES
    // ============================================================================
    await processMilestone("milestone1", "Mid-Lease Check-in");     // 50%
    await processMilestone("milestone2", "Upcoming Lease Expiry");  // 75%
    await processMilestone("milestone3", "Urgent: Lease Renewals"); // 90%
    await processMilestone("expired", "Lease Expired");             // 100% (starts 7-day grace period)

    // ============================================================================
    // GRACE PERIOD LOCKOUT (7 days after lease endDate)
    // ============================================================================
    const Listing = (await import("@/models/listing")).default;
    const Transaction = (await import("@/models/transaction")).default;
    const graceCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const expiredGraceLeases = await Lease.find({
      status: "Active",
      endDate: { $lte: graceCutoff },
    })
      .select("+smartLockPin +smartLockPinId")
      .populate("userId", "email name")
      .populate("listingId", "title propertyId");

    let lockedOutCount = 0;
    for (const lease of expiredGraceLeases) {
      lease.status = "Expired";
      const lock =
        (await SmartLock.findOne({ listingId: lease.listingId?._id })) ||
        (lease.listingId?.propertyId
          ? await SmartLock.findOne({ propertyId: lease.listingId.propertyId, listingId: null })
          : null);

      if (lock && lock.tuyaDeviceId) {
        try {
          // 1. Revoke the tenant's main smart lock PIN from Tuya hardware
          if (lease.smartLockPinId) {
            try {
              await deleteTemporaryPin(lock.tuyaDeviceId, lease.smartLockPinId);
            } catch (tenantPinError) {
              console.error(`[CRON WARNING] Failed to delete tenant PIN ${lease.smartLockPinId} from Tuya:`, tenantPinError);
            }
          }

          // 2. Revoke any temporary guest/vendor PINs on this lock
          if (lock.activeTempPins && lock.activeTempPins.length > 0) {
            for (const pin of lock.activeTempPins) {
              try {
                await deleteTemporaryPin(lock.tuyaDeviceId, pin.pinId);
              } catch (tuyaError) {
                console.error(`[CRON WARNING] Failed to delete PIN ${pin.pinId} from Tuya:`, tuyaError);
              }
            }
          }
          lock.activeTempPins = [];
          await lock.save();

          await AccessLog.create({
            lockId: lock._id,
            propertyId: lock.propertyId,
            action: "SYSTEM_LOCKOUT",
            actorId: lease.userId?._id,
            actorType: "System",
            performedBy: "System Cron",
            metadata: {
              targetName: lease.userId?.name || "Tenant",
              leaseId: lease._id,
            },
          });
        } catch (lockError) {
          console.error(`[CRON ERROR] Smart Lock Revocation Failed for Lease ${lease._id}:`, lockError);
        }
      }

      lease.smartLockPin = undefined;
      lease.smartLockPinId = undefined;
      await lease.save();

      if (lease.listingId?._id) {
        await Listing.findByIdAndUpdate(lease.listingId._id, { status: "Available" });
      }

      if (lease.userId?.email && lease.listingId?.title) {
        await sendEmail({
          to: lease.userId.email,
          subject: `Access Revoked: ${lease.listingId.title}`,
          react: React.createElement(SubscriptionReminderEmail, {
            userName: lease.userId.name,
            propertyTitle: lease.listingId.title,
            daysRemaining: 0,
            endDate: lease.endDate.toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            }),
            hasSmartLock: Boolean(lock?.tuyaDeviceId),
          }),
        }).catch((err) => console.error(`[CRON WARNING] Failed to send lockout email to ${lease.userId.email}:`, err));
      }

      lockedOutCount++;
    }

    // ============================================================================
    // EXPIRE ABANDONED UNPAID RESERVATIONS (older than 48 hours)
    // ============================================================================
    const holdCutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000);

    const abandonedLeases = await Lease.find({
      status: "Pending_Verification",
      createdAt: { $lte: holdCutoff },
    });

    let releasedHolds = 0;
    for (const abandoned of abandonedLeases) {
      const hasSuccessTx = await Transaction.exists({ leaseId: abandoned._id, status: "Success" });
      if (hasSuccessTx) continue;

      abandoned.status = "Cancelled";
      abandoned.rejectionReason = "Reservation expired — payment not received within 48 hours";
      await abandoned.save();

      await Transaction.updateMany(
        { leaseId: abandoned._id, status: "Pending" },
        { status: "Abandoned" }
      );
      await Listing.findByIdAndUpdate(abandoned.listingId, { status: "Available" });
      releasedHolds++;
    }

    return NextResponse.json({
      success: true,
      message: `Cron executed successfully. Processed ${totalProcessed} reminders, ${lockedOutCount} post-grace lockouts, and ${releasedHolds} expired unpaid holds.`,
    });

  } catch (error: any) {
    console.error("[CRON FATAL ERROR]:", error.message);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
