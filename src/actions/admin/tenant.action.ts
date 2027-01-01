"use server";

import { getSession } from "@/lib/session";
import { connectToDatabase } from "@/config/DbConnect";
import User from "@/models/user";
import { revalidatePath } from "next/cache";
import { sendEmail } from "@/lib/resend";
import TeamUpdateEmail from "@/components/email/team-update-mail";
import React from "react";
import { z } from "zod";

// ============================================================================
// 1. STRICT INPUT VALIDATION SCHEMA (ZOD)
// ============================================================================
const toggleStatusSchema = z.object({
  userId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid User ID format"),
  currentStatus: z.enum(["Active", "Suspended"]),
});

// ============================================================================
// 2. SERVER ACTION
// ============================================================================
export async function toggleAccountStatus(rawUserId: string, rawCurrentStatus: string) {
  let session;
  try {
    session = await getSession();
    
    // 1. Base RBAC Check
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      throw new Error("Unauthorized access attempt.");
    }

    // 2. Input Scrubbing
    const { userId, currentStatus } = toggleStatusSchema.parse({
      userId: rawUserId,
      currentStatus: rawCurrentStatus,
    });

    // 3. Prevent Self-Lockout
    if (session.userId === userId) {
      return { success: false, error: "You cannot suspend your own account." };
    }

    await connectToDatabase();

    // 4. Fetch the target user FIRST to check their role
    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return { success: false, error: "Tenant not found." };
    }

    // 5. PRIVILEGE ESCALATION PREVENTION
    // Managers can ONLY suspend standard 'User' accounts (Tenants).
    if (session.role === "Manager" && targetUser.role !== "User") {
      throw new Error("Privilege Escalation Attempt: Manager tried to modify a higher or equal tier account.");
    }

    // 6. Perform the update
    const newStatus = currentStatus === "Active" ? "Suspended" : "Active";
    targetUser.accountStatus = newStatus;
    await targetUser.save();

    const isSuspended = newStatus === "Suspended";
      
    // 7. Dispatch Email Safely
    if (targetUser.email) {
      await sendEmail({
        to: targetUser.email,
        subject: `Account Access Update: ${newStatus}`,
        react: React.createElement(TeamUpdateEmail, {
          userName: targetUser.name,
          title: isSuspended ? "Account Access Restricted" : "Account Access Restored",
          message: isSuspended 
            ? "Your account access has been restricted. Please contact property management for further information regarding your account status."
            : "Your account access has been restored. You may now log in to the portal normally."
        })
      });
    }

    // 8. Revalidate cache
    revalidatePath("/admin/tenants");

    return { success: true, message: `Account successfully ${newStatus.toLowerCase()}.` };

  } catch (error: any) {
    // 9. Fail securely
    console.error(`[SECURITY LOG] Toggle Account Status Failed (Actor: ${session?.userId || 'Unknown'}):`, error.message);
    // Check if it's our specific escalation error so we can give a clean UI message
    if (error.message.includes("Privilege Escalation")) {
       return { success: false, error: "You do not have permission to modify this staff account." };
    }

    return { success: false, error: "An internal error occurred." };
  }
}

// ============================================================================
// 3. ONBOARDING (OFFLINE KYC -> SMART LOCK PIN)
// ============================================================================
export async function verifyAndOnboardTenantAction(formData: FormData) {
  let session;
  try {
    session = await getSession();
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      throw new Error("Unauthorized access attempt.");
    }

    const rawLeaseId = formData.get("leaseId") as string;
    const rawName = formData.get("name") as string;
    const rawPhone = formData.get("phone") as string;
    const rawUserId = formData.get("userId") as string;
    const rawGhanaCardNumber = formData.get("ghanaCardNumber") as string;
    const rawAmountPaid = formData.get("amountPaid") as string;
    const facePhotoFile = formData.get("facePhoto") as File | null;
    const removeFacePhoto = formData.get("removeFacePhoto") === "true" || formData.get("removeFace") === "true";

    if (!rawLeaseId || !rawUserId || !rawGhanaCardNumber || typeof rawGhanaCardNumber !== 'string') {
      throw new Error("Missing required fields or invalid Ghana Card Number.");
    }

    // Process files if present (Face photo only; no Ghana Card image scans to comply with NIA sanctions)
    const { uploadToCloudinary } = await import("@/lib/cloudinary");
    let facePhotoUrl = undefined;

    if (facePhotoFile && facePhotoFile.size > 0) {
      facePhotoUrl = await uploadToCloudinary(facePhotoFile, `wunkathomes/kyc/faces`);
    }

    await connectToDatabase();
    const Lease = (await import("@/models/lease")).default;
    const Listing = (await import("@/models/listing")).default;
    const SmartLock = (await import("@/models/smartlock")).default;
    const Transaction = (await import("@/models/transaction")).default;

    const updatePayload: any = {
      kycStatus: 'Verified',
      idDocumentNumber: rawGhanaCardNumber.trim()
    };
    if (rawName) updatePayload.name = rawName.trim();
    if (rawPhone) updatePayload.phone = rawPhone.trim();
    if (facePhotoUrl) updatePayload.idVerificationPhotoUrl = facePhotoUrl;
    else if (removeFacePhoto) updatePayload.idVerificationPhotoUrl = "";

    // 1. Mark User as Verified and Save the ID Number & Face Photo
    const user = await User.findByIdAndUpdate(
      rawUserId, 
      updatePayload, 
      { new: true }
    );
    if (!user) throw new Error("User not found.");

    // 2. Fetch Lease and Property
    const lease = await Lease.findById(rawLeaseId).populate("listingId");
    if (!lease || !lease.listingId) throw new Error("Lease or Listing not found.");

    if (lease.status === "Active") {
      return { success: false, error: "This lease is already active." };
    }
    if (lease.status === "Cancelled" || lease.status === "Expired") {
      return { success: false, error: `Cannot onboard a ${lease.status.toLowerCase()} lease.` };
    }

    // 3. Process & Verify Payment (Manual Bank/MoMo Amount Confirmation)
    const confirmedAmount = rawAmountPaid ? parseFloat(rawAmountPaid) : undefined;
    const pendingTx = await Transaction.findOne({
      leaseId: rawLeaseId,
      status: "Pending",
    });

    const finalPaidAmount = (confirmedAmount !== undefined && !isNaN(confirmedAmount) && confirmedAmount > 0)
      ? confirmedAmount
      : (pendingTx?.amount || lease.totalRentAmount || 0);

    if (pendingTx) {
      pendingTx.status = "Success";
      pendingTx.amount = finalPaidAmount;
      pendingTx.paidAt = new Date();
      if (pendingTx.channel === "pending") pendingTx.channel = "bank";
      await pendingTx.save();
    } else {
      await Transaction.create({
        userId: rawUserId,
        listingId: lease.listingId._id,
        leaseId: lease._id,
        amount: finalPaidAmount,
        currency: "GHS",
        paymentPurpose: "Upfront_Rent",
        reference: `ADM-${Date.now().toString().slice(-6)}`,
        channel: "bank",
        status: "Success",
        paidAt: new Date(),
      });
    }

    // 4. Activate Lease
    lease.status = "Active";
    lease.totalRentAmount = finalPaidAmount;
    await lease.save();
    await Listing.findByIdAndUpdate(lease.listingId._id, { status: "Rented" });

    // 5. Tuya Smart Lock Provisioning (match specific listing first, fall back to property-level lock only if unassigned to a specific listing)
    let pinStr = "";
    let pinSyncFailed = false;
    const expectsSmartLock = Boolean(lease.listingId?.smartLock?.hasSmartLock);
    const lock =
      (await SmartLock.findOne({ listingId: lease.listingId._id })) ||
      (lease.listingId.propertyId
        ? await SmartLock.findOne({ propertyId: lease.listingId.propertyId, listingId: null })
        : null);

    if (lock && lock.tuyaDeviceId) {
      const { resetTenantPinAction } = await import("./smartlock.action");
      const res = await resetTenantPinAction(lock.tuyaDeviceId, rawLeaseId, false);
      if (res.success && res.pin) {
        pinStr = res.pin;
      } else {
        pinSyncFailed = true;
      }
    } else if (expectsSmartLock) {
      pinSyncFailed = true;
    }

    // 6. Send Email
    if (user.email) {
      const LeaseActivationEmail = (await import("@/components/email/lease-activation-mail")).default;
      await sendEmail({
        to: user.email,
        subject: `Your Room Is Ready: ${lease.listingId.title}`,
        react: React.createElement(LeaseActivationEmail, {
          pin: pinStr || (expectsSmartLock ? "Pending Setup — Support will send your PIN shortly" : "N/A (No Smart Lock Assigned)"),
          propertyTitle: lease.listingId.title,
          userName: user.name,
        })
      }).catch(err => console.error("Failed to send activation email", err));
    }

    revalidatePath("/admin/manage/tenants", "layout");
    revalidatePath("/admin/overview");
    revalidatePath("/admin/manage/transactions");
    revalidatePath("/admin/manage/access-control");
    revalidatePath("/admin/smartlocks");
    revalidatePath("/user/dashboard");
    revalidatePath("/explore");

    if (pinSyncFailed) {
      return {
        success: true,
        pinSyncFailed: true,
        message: "Tenant verified and stay activated, but the door PIN failed to sync (lock may be offline or unassigned). Please retry PIN setup from Manage Tenants or Smart Locks.",
      };
    }

    return { success: true, message: "Tenant verified, stay activated, and door PIN sent." };

  } catch (error: any) {
    console.error(`[SECURITY LOG] Onboarding Failed (Actor: ${session?.userId || 'Unknown'}):`, error.message);
    return { success: false, error: error.message || "An internal error occurred." };
  }
}

export async function updateTenantDetailsAction(formData: FormData) {
  try {
    const { getSession } = await import("@/lib/session");
    const session = await getSession();
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      return { success: false, error: "Unauthorized access attempt." };
    }

    const userId = formData.get("userId") as string;
    const name = formData.get("name") as string;
    const phone = formData.get("phone") as string;
    const ghanaCardNumber = formData.get("ghanaCardNumber") as string;
    const facePhotoFile = formData.get("facePhoto") as File | null;
    const removeFacePhoto = formData.get("removeFace") === "true" || formData.get("removeFacePhoto") === "true";

    if (!userId) return { success: false, error: "User ID is required." };

    const { connectToDatabase } = await import("@/config/DbConnect");
    await connectToDatabase();
    
    const User = (await import("@/models/user")).default;
    const user = await User.findById(userId);
    if (!user) return { success: false, error: "User not found." };

    if (name) user.name = name.trim();
    if (phone) user.phone = phone.trim();
    if (ghanaCardNumber) user.idDocumentNumber = ghanaCardNumber.trim();

    const { uploadToCloudinary } = await import("@/lib/cloudinary");

    if (facePhotoFile && facePhotoFile.size > 0) {
      const facePhotoUrl = await uploadToCloudinary(facePhotoFile, "wunkathomes/kyc/faces");
      user.idVerificationPhotoUrl = facePhotoUrl;
    } else if (removeFacePhoto) {
      user.idVerificationPhotoUrl = "";
    }

    await user.save();
    
    const { revalidatePath } = await import("next/cache");
    revalidatePath("/admin/tenants");
    revalidatePath("/admin/manage/tenants", "layout");

    return { success: true, message: "Tenant details successfully updated." };
  } catch (error: any) {
    console.error("[UPDATE_TENANT_DETAILS]", error);
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}

export async function rejectTenantOnboardingAction(formData: FormData) {
  try {
    const { getSession } = await import("@/lib/session");
    const session = await getSession();
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      return { success: false, error: "Unauthorized access attempt." };
    }

    const leaseId = formData.get("leaseId") as string;
    const userId = formData.get("userId") as string;
    const reason = formData.get("reason") as string;
    const suspendUser = formData.get("suspendUser") === "true";
    const refundRequired = formData.get("refundRequired") === "true";

    if (!leaseId || !userId || !reason) {
      return { success: false, error: "Missing required fields." };
    }

    const { connectToDatabase } = await import("@/config/DbConnect");
    await connectToDatabase();
    
    const Lease = (await import("@/models/lease")).default;
    const Listing = (await import("@/models/listing")).default;
    const User = (await import("@/models/user")).default;

    const lease = await Lease.findById(leaseId).populate("listingId");
    if (!lease) return { success: false, error: "Lease not found." };
    
    const user = await User.findById(userId);
    if (!user) return { success: false, error: "User not found." };

    // Cancel Lease and record reason
    lease.status = "Cancelled";
    lease.rejectionReason = reason;
    await lease.save();

    // Handle transactions: queue refund if payment was already received, otherwise mark Pending as Failed
    const Transaction = (await import("@/models/transaction")).default;
    const hasSuccessfulPayment = await Transaction.exists({ leaseId, status: "Success" });
    if (hasSuccessfulPayment || refundRequired) {
      await Transaction.updateMany(
        { leaseId, status: { $in: ["Pending", "Success"] } },
        { status: "Refund_Pending" }
      );
    } else {
      await Transaction.updateMany(
        { leaseId, status: "Pending" },
        { status: "Failed" }
      );
    }

    // Free up listing
    if (lease.listingId) {
      await Listing.findByIdAndUpdate(lease.listingId._id, { status: "Available" });
    }

    // Update User if fraud
    if (reason === "Fraudulent Documents" || reason === "Suspicious Activity") {
      user.kycStatus = "Rejected";
    }
    
    if (suspendUser) {
      user.accountStatus = "Suspended";
    }
    await user.save();

    // Send Rejection Email
    if (user.email) {
      const { sendEmail } = await import("@/lib/resend");
      const TeamUpdateEmail = (await import("@/components/email/team-update-mail")).default;
      
      let message = "Your booking application has been cancelled and the room has been released.";
      if (reason === "Fraudulent Documents" || reason === "Suspicious Activity") {
        message = "Your booking application could not be approved due to verification issues with your documents.";
      } else if (reason === "Tenant Withdrew") {
        message = "Your booking application has been cancelled as requested.";
      } else if (reason) {
        message = `Your booking application was not approved (${reason}), and the room reservation has been released.`;
      }

      if (hasSuccessfulPayment || refundRequired) {
        message += " Any verified payment on this booking has been queued for refund — our accounts team will contact you shortly.";
      } else {
        message += " If you already sent a transfer, please reply with your receipt and booking reference so our team can assist.";
      }
      
      const React = await import("react");
      await sendEmail({
        to: user.email,
        subject: `Application Update: ${lease.listingId?.title || "Property"}`,
        react: React.createElement(TeamUpdateEmail, {
          userName: user.name,
          title: "Application Cancelled",
          message: message
        })
      }).catch(err => console.error("Failed to send rejection email", err));
    }

    const { revalidatePath } = await import("next/cache");
    revalidatePath("/admin/manage/tenants", "layout");
    revalidatePath("/admin/overview");
    revalidatePath("/admin/manage/transactions");
    revalidatePath("/admin/manage/access-control");
    revalidatePath("/admin/smartlocks");
    revalidatePath("/user/dashboard");
    revalidatePath("/explore");
    return {
      success: true,
      message: hasSuccessfulPayment || refundRequired
        ? "Onboarding rejected, listing released, and payment marked as Refund Pending."
        : "Onboarding rejected, listing released, and applicant notified.",
    };

  } catch (error: any) {
    console.error("[REJECT_ONBOARDING]", error);
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}

/**
 * Confirms a manual bank/MoMo Lease_Renewal transaction with the admin-verified amount paid,
 * calculates the extended lease endDate, restores listing occupancy, refreshes/re-issues
 * the Tuya smart lock PIN, and emails confirmation to the tenant.
 */
export async function confirmManualRenewalAction(
  transactionId: string,
  confirmedAmountPaid?: number,
  monthsToExtend = 12
) {
  try {
    const session = await getSession();
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      return { success: false, error: "Unauthorized access attempt." };
    }

    await connectToDatabase();
    const Transaction = (await import("@/models/transaction")).default;
    const Lease = (await import("@/models/lease")).default;
    const Listing = (await import("@/models/listing")).default;
    const { calculateMilestones } = await import("@/lib/lease-utils");
    const { sendEmail } = await import("@/lib/resend");
    const RenewalConfirmationEmail = (await import("@/components/email/renewal-confirmation-mail")).default;
    const LeaseActivationEmail = (await import("@/components/email/lease-activation-mail")).default;
    const React = await import("react");

    const tx = await Transaction.findById(transactionId);
    if (!tx) return { success: false, error: "Transaction not found." };
    if (tx.status === "Success") return { success: false, error: "Transaction is already confirmed." };
    if (tx.paymentPurpose !== "Lease_Renewal" || !tx.leaseId) {
      return { success: false, error: "Transaction is not a lease renewal." };
    }

    const lease = await Lease.findById(tx.leaseId)
      .select("+smartLockPin +smartLockPinId")
      .populate("listingId");
    if (!lease) return { success: false, error: "Associated lease not found." };

    const finalPaidAmount =
      confirmedAmountPaid !== undefined && !isNaN(confirmedAmountPaid) && confirmedAmountPaid > 0
        ? confirmedAmountPaid
        : tx.amount || 0;

    if (finalPaidAmount <= 0) {
      return { success: false, error: "Please enter a valid payment amount greater than 0." };
    }

    const listingDoc = lease.listingId as any;
    const unitPrice = listingDoc?.price || 0;
    const roomType = listingDoc?.roomType || "Empty";
    const computedUnits =
      unitPrice > 0 ? Math.max(1, Math.round(finalPaidAmount / unitPrice)) : monthsToExtend;

    const baseDate =
      lease.endDate && new Date(lease.endDate) > new Date()
        ? new Date(lease.endDate)
        : new Date();
    const newEndDate = new Date(baseDate);

    if (roomType === "Furnished" && unitPrice > 0) {
      newEndDate.setDate(newEndDate.getDate() + computedUnits);
    } else {
      newEndDate.setMonth(newEndDate.getMonth() + computedUnits);
    }

    const newReminders = calculateMilestones(lease.startDate || new Date(), newEndDate);

    tx.status = "Success";
    tx.amount = finalPaidAmount;
    tx.paidAt = new Date();
    if (tx.channel === "pending") tx.channel = "bank";
    await tx.save();

    lease.status = "Active";
    lease.endDate = newEndDate;
    lease.totalRentAmount = (lease.totalRentAmount || 0) + finalPaidAmount;
    lease.reminders = newReminders as any;
    await lease.save();

    // Ensure listing is marked Rented again if the lease had expired prior to renewal
    if (listingDoc?._id) {
      await Listing.findByIdAndUpdate(listingDoc._id, { status: "Rented" });
    }

    // Restore or extend Tuya smart lock PIN validity to match the renewed endDate
    let restoredNewPin: string | null = null;
    try {
      const SmartLock = (await import("@/models/smartlock")).default;
      const AccessLog = (await import("@/models/accesslog")).default;
      const { createTemporaryPin, deleteTemporaryPin } = await import("@/lib/tuya");
      const lock =
        (await SmartLock.findOne({ listingId: listingDoc?._id })) ||
        (listingDoc?.propertyId
          ? await SmartLock.findOne({ propertyId: listingDoc.propertyId, listingId: null })
          : null);

      if (lock?.tuyaDeviceId) {
        if (lease.smartLockPinId) {
          try {
            await deleteTemporaryPin(lock.tuyaDeviceId, lease.smartLockPinId);
          } catch {}
        }

        const pinToSync =
          lease.smartLockPin ||
          Array.from(crypto.getRandomValues(new Uint8Array(7)))
            .map((n) => (n % 10).toString())
            .join("");

        const isNewlyIssued = !lease.smartLockPin;
        const pinResult = await createTemporaryPin({
          deviceId: lock.tuyaDeviceId,
          pin: pinToSync,
          name: `Tenant_${lease._id.toString().slice(-4)}`,
          effectiveTime: Date.now(),
          invalidTime: newEndDate.getTime(),
        });

        await Lease.findByIdAndUpdate(lease._id, {
          smartLockPin: pinToSync,
          smartLockPinId: pinResult?.id?.toString() || undefined,
        });

        await AccessLog.create({
          lockId: lock._id,
          propertyId: lock.propertyId,
          action: "PIN_RESET",
          actorId: session.userId,
          actorType: "Admin",
          performedBy: "Admin",
          metadata: { leaseId: lease._id },
        });

        if (isNewlyIssued) {
          restoredNewPin = pinToSync;
        }
      }
    } catch (pinRefreshErr) {
      console.error("[NON-FATAL] Failed to sync Tuya PIN on manual renewal:", pinRefreshErr);
    }

    const user = await User.findById(lease.userId).select("email name").lean();
    if (user?.email) {
      const formattedEndDate = newEndDate.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

      await sendEmail({
        to: user.email,
        subject: `Lease Renewal Confirmed: ${listingDoc?.title || "Property"}`,
        react: React.createElement(RenewalConfirmationEmail, {
          propertyTitle: listingDoc?.title || "Property",
          newEndDate: formattedEndDate,
          userName: user.name,
        }),
      }).catch((err) => console.error("Failed to send renewal confirmation email:", err));

      if (restoredNewPin) {
        await sendEmail({
          to: user.email,
          subject: `Room Access Restored: ${listingDoc?.title || "Property"}`,
          react: React.createElement(LeaseActivationEmail, {
            pin: restoredNewPin,
            propertyTitle: listingDoc?.title || "Property",
            userName: user.name,
          }),
        }).catch((err) => console.error("Failed to send restored PIN email:", err));
      }
    }

    revalidatePath("/admin/manage/transactions");
    revalidatePath("/admin/manage/tenants");
    revalidatePath("/admin/manage/access-control");
    revalidatePath("/admin/smartlocks");
    revalidatePath("/admin/overview");
    revalidatePath("/user/dashboard");
    revalidatePath("/explore");

    return {
      success: true,
      message: restoredNewPin
        ? "Lease renewal confirmed and room access PIN restored."
        : "Lease renewal confirmed and stay extended.",
    };
  } catch (error: any) {
    console.error("[CONFIRM_MANUAL_RENEWAL]", error);
    return { success: false, error: error.message || "Failed to confirm lease renewal." };
  }
}

export async function processMoveOutAction(leaseId: string) {
  try {
    const { getSession } = await import("@/lib/session");
    const session = await getSession();
    if (!session?.userId || !['Admin', 'Manager'].includes(session.role)) {
      return { success: false, error: "Unauthorized access attempt." };
    }

    if (!leaseId) {
      return { success: false, error: "Lease ID is required." };
    }

    const { connectToDatabase } = await import("@/config/DbConnect");
    await connectToDatabase();
    
    const Lease = (await import("@/models/lease")).default;
    const Listing = (await import("@/models/listing")).default;
    const SmartLock = (await import("@/models/smartlock")).default;

    const lease = await Lease.findById(leaseId).populate("listingId");
    if (!lease) return { success: false, error: "Lease not found." };
    if (lease.status === "Expired" || lease.status === "Cancelled") {
      return { success: false, error: `This lease is already ${lease.status.toLowerCase()}.` };
    }
    
    // Process Smart Lock if exists (match listing-specific lock first, then property-level unassigned lock)
    let lockProcessed = false;
    if (lease.listingId) {
      const lock =
        (await SmartLock.findOne({ listingId: lease.listingId._id })) ||
        (lease.listingId.propertyId
          ? await SmartLock.findOne({ propertyId: lease.listingId.propertyId, listingId: null })
          : null);
      if (lock && lock.tuyaDeviceId) {
        const { revokeTenantPinAction } = await import("./smartlock.action");
        const revokeRes = await revokeTenantPinAction(lock.tuyaDeviceId, leaseId);
        lockProcessed = Boolean(revokeRes.success);
      }
    }

    // Terminate Lease
    lease.status = "Expired";
    await lease.save();

    // Ensure listing is available
    if (lease.listingId) {
      await Listing.findByIdAndUpdate(lease.listingId._id, { status: "Available" });
    }

    // Notify tenant of completed move-out
    const tenantUser = await User.findById(lease.userId).select("email name").lean();
    if (tenantUser?.email) {
      const React = await import("react");
      await sendEmail({
        to: tenantUser.email,
        subject: `Move-Out Completed: ${lease.listingId?.title || "Your Room"}`,
        react: React.createElement(TeamUpdateEmail, {
          userName: tenantUser.name,
          title: "Move-Out Completed",
          message: `Your stay at ${lease.listingId?.title || "our property"} has been closed out${lockProcessed ? " and your door access code has been revoked" : ""}. Thank you for staying with WunkatHomes.`,
        }),
      }).catch((err) => console.error("Failed to send move-out email:", err));
    }

    const { revalidatePath } = await import("next/cache");
    revalidatePath("/admin/manage/tenants", "layout");
    revalidatePath("/admin/overview");
    revalidatePath("/admin/smartlocks");
    revalidatePath("/admin/manage/access-control");
    revalidatePath("/admin/manage/access-logs");
    revalidatePath("/user/dashboard");
    revalidatePath("/explore");

    return { 
      success: true, 
      message: `Move-out processed successfully. ${lockProcessed ? "Smart lock PIN has been revoked." : "Please collect physical keys."}` 
    };

  } catch (error: any) {
    console.error("[PROCESS_MOVE_OUT]", error);
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}
