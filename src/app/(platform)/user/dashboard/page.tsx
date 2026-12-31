import { redirect } from "next/navigation";
import { getSession, SessionPayload } from "@/lib/session";
import User from "@/models/user";
import Lease from "@/models/lease";
import "@/models/listing";
import "@/models/property"; 

import { UserDashboard } from "@/components/user-dashboard";
import { connectToDatabase } from "@/config/DbConnect";
import Link from "next/link";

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
        <div className="min-h-screen flex items-center justify-center bg-zinc-50/50 p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200/80 rounded-2xl p-6 md:p-8 shadow-xs space-y-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200/60 text-rose-600 flex items-center justify-center mx-auto font-bold text-lg">
              !
            </div>
            <h1 className="text-lg font-semibold text-zinc-900">
              {dbUser.kycStatus === "Rejected" ? "Verification Declined" : "Booking Application Cancelled"}
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {dbUser.kycStatus === "Rejected"
                ? "Your onboarding verification was declined by our team. Please contact support for assistance."
                : `Your booking for ${propertyTitle} was cancelled${
                    (cancelledLease as any)?.rejectionReason
                      ? ` (${(cancelledLease as any).rejectionReason})`
                      : ""
                  }. The room reservation has been released.`}
            </p>
            {refundPending && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
                Your payment has been marked as <strong>Refund Pending</strong>. Our accounts team will process your refund shortly.
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href="/explore"
                className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                Explore Properties
              </Link>
              <Link
                href="/user/support"
                className="flex-1 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                Contact Support
              </Link>
            </div>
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
      const propertyTitle = (expiredLease.listingId as any)?.title || "your previous stay";
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-50/50 p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200/80 rounded-2xl p-6 md:p-8 shadow-xs space-y-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-zinc-100 border border-zinc-200/80 text-zinc-700 flex items-center justify-center mx-auto font-semibold text-sm">
              Ended
            </div>
            <h1 className="text-lg font-semibold text-zinc-900">
              Stay Completed
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Your tenancy at <span className="font-medium text-zinc-900">{propertyTitle}</span> has ended and room access has been closed. You can review past receipts and lease records in your history.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href={`/checkout/renew?leaseId=${expiredLease._id.toString()}`}
                className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                Renew Stay
              </Link>
              <Link
                href="/user/history"
                className="flex-1 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                Stay History
              </Link>
              <Link
                href="/explore"
                className="flex-1 bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                Explore
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50/50 text-zinc-500 font-bold uppercase tracking-widest text-sm">
        <div className="text-center space-y-4">
          <p>No active leases found. Please explore properties.</p>
          <Link href="/" className="bg-black hover:bg-zinc-900 text-white font-bold py-3 px-4 rounded">
            Explore Properties
          </Link>
        </div>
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
    .select("leaseId reference")
    .lean();

  const txnMap = new Map<string, string>();
  txns.forEach((t: any) => {
    if (t.leaseId && t.reference) {
      txnMap.set(t.leaseId.toString(), t.reference);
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
