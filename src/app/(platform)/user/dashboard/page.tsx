import { redirect } from "next/navigation";
import { getSession, SessionPayload } from "@/lib/session";
import User from "@/models/user";
import Lease from "@/models/lease";
import "@/models/listing";
import "@/models/property"; 

import { UserDashboard } from "@/components/user-dashboard";
import { connectToDatabase } from "@/config/DbConnect";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert01Icon,
  ArrowRight01Icon,
  CheckmarkBadge01Icon,
  Home09Icon,
} from "@hugeicons/core-free-icons";

export default async function DashboardPage() {
  const session = (await getSession()) as SessionPayload;
  if (!session?.userId) redirect("/login");

  await connectToDatabase();

  const dbUser = await User.findById(session.userId).lean();
  if (!dbUser) redirect("/login");

  const dbLeases = await Lease.find({
    userId: session.userId,
    status: { $in: ["Pending_Verification", "Awaiting_Admin_Approval", "Active"] },
  })
    .select("+smartLockPin")
    .populate({
      path: "listingId",
      populate: { path: "propertyId" }, 
    })
    .sort({ createdAt: -1 }) 
    .lean();

  if (!dbLeases || dbLeases.length === 0) {
    const cancelledLease = await Lease.findOne({
      userId: session.userId,
      status: "Cancelled",
    })
      .populate({ path: "listingId", select: "title slug" })
      .sort({ updatedAt: -1 })
      .lean();

    let refundPending = false;
    if (cancelledLease) {
      const { default: Transaction } = await import("@/models/transaction");
      refundPending = Boolean(
        await Transaction.exists({
          leaseId: cancelledLease._id,
          status: "Refund_Pending",
        })
      );
    }

    if (cancelledLease || dbUser.kycStatus === "Rejected") {
      const propertyTitle = (cancelledLease?.listingId as any)?.title || "your selected property";
      return (
        <div className="min-h-[75vh] bg-white flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="h-20 w-20 bg-zinc-50/50 rounded-full flex items-center justify-center mb-6 border border-zinc-200/60">
            <HugeiconsIcon icon={Alert01Icon} size={32} className="text-zinc-400" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            {dbUser.kycStatus === "Rejected" ? "Verification Declined" : "Booking Application Cancelled"}
          </h2>
          <p className="text-zinc-500 max-w-md mb-4 leading-relaxed">
            {dbUser.kycStatus === "Rejected"
              ? "Your onboarding verification was declined by our team. Please contact support for assistance."
              : `Your booking for ${propertyTitle} was cancelled${
                  (cancelledLease as any)?.rejectionReason
                    ? ` (${(cancelledLease as any).rejectionReason})`
                    : ""
                }. The room reservation has been released.`}
          </p>
          {refundPending && (
            <p className="text-xs text-amber-700 font-medium max-w-md mb-6">
              Your payment is marked as Refund Pending. Our accounts team will process your refund shortly.
            </p>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-4">
            <Link
              href="/explore"
              className="bg-zinc-950 hover:bg-zinc-800 text-white px-8 py-3.5 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              Explore Properties
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
            </Link>
            <Link
              href="/user/support"
              className="bg-white border border-zinc-200/80 hover:bg-zinc-50 text-zinc-700 px-6 py-3.5 rounded-lg font-medium transition-colors"
            >
              Contact Support
            </Link>
          </div>
        </div>
      );
    }

    const expiredLease = await Lease.findOne({
      userId: session.userId,
      status: "Expired",
    })
      .populate({ path: "listingId", select: "title slug" })
      .sort({ updatedAt: -1 })
      .lean();

    if (expiredLease) {
      const { default: Transaction } = await import("@/models/transaction");
      const pendingExpiredRenewal = (await Transaction.findOne({
        leaseId: expiredLease._id,
        paymentPurpose: "Lease_Renewal",
        status: "Pending",
      })
        .select("reference amount")
        .lean()) as { reference?: string; amount?: number } | null;

      const propertyTitle = (expiredLease.listingId as any)?.title || "your previous stay";
      return (
        <div className="min-h-[75vh] bg-white flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="h-20 w-20 bg-zinc-50/50 rounded-full flex items-center justify-center mb-6 border border-zinc-200/60">
            <HugeiconsIcon icon={CheckmarkBadge01Icon} size={32} className="text-zinc-400" />
          </div>
          <h2 className="text-xl font-bold text-zinc-900 mb-2">
            {pendingExpiredRenewal ? "Renewal Payment Under Review" : "Stay Completed"}
          </h2>
          <p className="text-zinc-500 max-w-md mb-8 leading-relaxed">
            {pendingExpiredRenewal ? (
              <>
                We have received your renewal request for{" "}
                <span className="font-medium text-zinc-900">{propertyTitle}</span>
                {pendingExpiredRenewal.reference ? ` (Ref: ${pendingExpiredRenewal.reference})` : ""}
                {pendingExpiredRenewal.amount
                  ? ` for GHS ${pendingExpiredRenewal.amount.toLocaleString()}`
                  : ""}
                . Our team is verifying your transfer and will restore your room access once confirmed.
              </>
            ) : (
              <>
                Your tenancy at <span className="font-medium text-zinc-900">{propertyTitle}</span> has ended and room access has been closed. You can renew your stay or review past receipts in your history.
              </>
            )}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href={`/checkout/renew?leaseId=${expiredLease._id.toString()}`}
              className="bg-zinc-950 hover:bg-zinc-800 text-white px-8 py-3.5 rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              {pendingExpiredRenewal ? "View Payment Instructions" : "Renew Stay"}
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
            </Link>
            <Link
              href="/user/history"
              className="bg-white border border-zinc-200/80 hover:bg-zinc-50 text-zinc-700 px-6 py-3.5 rounded-lg font-medium transition-colors"
            >
              Stay History
            </Link>
            <Link
              href="/explore"
              className="bg-white border border-zinc-200/80 hover:bg-zinc-50 text-zinc-700 px-6 py-3.5 rounded-lg font-medium transition-colors"
            >
              Explore
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-[75vh] bg-white flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="h-20 w-20 bg-zinc-50/50 rounded-full flex items-center justify-center mb-6 border border-zinc-200/60">
          <HugeiconsIcon icon={Home09Icon} size={32} className="text-zinc-300" />
        </div>
        <h2 className="text-xl font-bold text-zinc-900 mb-2">No active stays yet</h2>
        <p className="text-zinc-500 max-w-md mb-8 leading-relaxed">
          You don&apos;t have an active booking or lease right now. Start exploring to find your next home or office space.
        </p>
        <Link
          href="/explore"
          className="bg-zinc-950 hover:bg-zinc-800 text-white px-8 py-3.5 rounded-lg font-medium transition-colors flex items-center gap-2"
        >
          Explore Properties
          <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
        </Link>
      </div>
    );
  }

  const serializedUser = {
    name: dbUser.name,
    kycStatus: dbUser.kycStatus || "Unverified",
  };

  const leaseIds = dbLeases.map((l: any) => l._id);
  const { default: Transaction } = await import("@/models/transaction");
  const txns = await Transaction.find({
    leaseId: { $in: leaseIds },
  })
    .select("leaseId reference paymentPurpose status amount")
    .lean();

  const txnMap = new Map<string, string>();
  const pendingRenewalMap = new Map<string, { reference: string; amount: number }>();
  txns.forEach((t: any) => {
    if (t.leaseId && t.reference) {
      const idStr = t.leaseId.toString();
      txnMap.set(idStr, t.reference);
      if (t.paymentPurpose === "Lease_Renewal" && t.status === "Pending") {
        pendingRenewalMap.set(idStr, {
          reference: t.reference,
          amount: t.amount || 0,
        });
      }
    }
  });

  const serializedActiveLeases = await Promise.all(dbLeases.map(async (dbLease: any) => {
    let endDate = dbLease.endDate;
    if (!endDate && dbLease.startDate) {
      const end = new Date(dbLease.startDate);
      end.setFullYear(end.getFullYear() + 1); 
      endDate = end;
    }

    const listingDoc = dbLease.listingId as any;
    const propertyDoc = listingDoc?.propertyId;
    const loc = propertyDoc?.location || listingDoc?.location;
    const locationString = loc
      ? typeof loc === "string" ? loc : `${loc.area}, ${loc.city || loc.region}`
      : "Accra, Ghana";

    // Fetch Smart Lock for this listing first, falling back to property-level lock only if unassigned
    let lockData = null;
    if (listingDoc) {
      const { default: SmartLock } = await import("@/models/smartlock");
      const lock =
        (await SmartLock.findOne({ listingId: listingDoc._id }).lean()) ||
        (propertyDoc?._id
          ? await SmartLock.findOne({ propertyId: propertyDoc._id, listingId: null }).lean()
          : null);
      
      if (lock) {
        lockData = {
          activeTempPins: (lock.activeTempPins || []).map((pin: any) => ({
            pinId: pin.pinId,
            name: pin.name,
            pinMasked: pin.pinMasked,
            validFrom: pin.validFrom ? pin.validFrom.toISOString() : null,
            expiresAt: pin.expiresAt ? pin.expiresAt.toISOString() : null,
          })),
        };
      }
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const moveInDate = dbLease.startDate ? new Date(dbLease.startDate) : null;
    if (moveInDate) moveInDate.setHours(0, 0, 0, 0);
    const isMoveInReached = !moveInDate || today >= moveInDate;

    return {
      lease: {
        id: dbLease._id.toString(),
        status: dbLease.status,
        reference: txnMap.get(dbLease._id.toString()) || "",
        totalRentAmount: dbLease.totalRentAmount,
        startDate: dbLease.startDate ? new Date(dbLease.startDate).toISOString() : new Date().toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
        smartLockPin: (isMoveInReached && dbLease.status === "Active") ? dbLease.smartLockPin : undefined,
        intentToVacate: dbLease.intentToVacate || false,
        pendingRenewal: pendingRenewalMap.get(dbLease._id.toString()) || null,
        signatureAudit: {
          isSigned: dbLease.signatureAudit?.isSigned || false,
        },
      },
      listing: {
        title: listingDoc?.title || "WunkatHomes Property",
        images: listingDoc?.images || [],
        location: locationString,
        propertyType: propertyDoc?.propertyType?.replace("_", " ") || "Property",
        bedrooms: listingDoc?.features?.bedrooms || 0,
        bathrooms: listingDoc?.features?.bathrooms || 0,
        sizeSqm: listingDoc?.features?.sizeSqm || 0,
        amenities: propertyDoc?.generalAmenities || [],
      },
      lock: lockData,
    };
  }));

  const { getCleaningSchedule } = await import("@/actions/user/cleaning.action");
  const scheduleRes = await getCleaningSchedule();
  const initialSchedule = scheduleRes.success ? scheduleRes.data : null;

  return (
    <UserDashboard
      user={serializedUser}
      activeLeases={serializedActiveLeases}
      initialSchedule={initialSchedule}
    />
  );
}
