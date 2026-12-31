import { connectToDatabase } from "@/config/DbConnect";
import Lease from "@/models/lease";
import User from "@/models/user";
import Listing from "@/models/listing";
import Property from "@/models/property";
import Transaction from "@/models/transaction";
import SmartLock from "@/models/smartlock";

export async function getTenantsData() {
  await connectToDatabase();

  // 1. Fetch all leases with populated relations
  const rawLeases = await Lease.find()
    .populate({ 
      path: 'userId', 
      model: User,
      select: '+idDocumentNumber +idVerificationPhotoUrl +idDocumentUrl' 
    })
    .populate({
      path: 'listingId',
      model: Listing,
      populate: { path: 'propertyId', model: Property }
    })
    .select('+smartLockPin')
    .sort({ createdAt: -1 })
    .lean();

  // Include all leases with a valid user (even if a prior KYC was Rejected,
  // unless the account is Suspended, non-suspended users can re-book and re-onboard).
  const validLeases = rawLeases.filter((lease: any) => Boolean(lease.userId));
  
  // 2. Solve the N+1 Query Problem for Transactions
  const leaseIds = validLeases.map((l: any) => l._id);
  const allTransactions = await Transaction.find({ leaseId: { $in: leaseIds } })
    .sort({ createdAt: -1 })
    .lean();

  // Group transactions by leaseId in memory
  const transactionsByLease: Record<string, any[]> = {};
  for (const tx of allTransactions) {
    const lId = tx.leaseId.toString();
    if (!transactionsByLease[lId]) {
      transactionsByLease[lId] = [];
    }
    transactionsByLease[lId].push(tx);
  }

  // 2b. Fetch SmartLocks matching listingId first, falling back to unassigned property-level locks
  const listingIds = validLeases.map((l: any) => l.listingId?._id).filter(Boolean);
  const propertyIds = validLeases.map((l: any) => l.listingId?.propertyId?._id).filter(Boolean);
  const smartLocks = await SmartLock.find({
    $or: [
      { listingId: { $in: listingIds } },
      { propertyId: { $in: propertyIds }, listingId: null },
    ],
  }).lean();

  const smartLockByListingId: Record<string, any> = {};
  const smartLockByPropertyId: Record<string, any> = {};
  for (const lock of smartLocks) {
    if (lock.listingId) {
      smartLockByListingId[lock.listingId.toString()] = lock;
    } else if (lock.propertyId) {
      smartLockByPropertyId[lock.propertyId.toString()] = lock;
    }
  }

  // 3. Map into a unified payload
  const unifiedData = validLeases.map((lease: any) => {
    const lId = lease._id.toString();
    const txs = transactionsByLease[lId] || [];
    
    // Get recent 5 transactions for the ledger
    const recentTxs = txs.slice(0, 5);
    
    // Calculate Checklist for Onboarding
    const successTxs = txs.filter((tx: any) => tx.status === 'Success');
    const depositPaid = successTxs.some((tx: any) => ['Upfront_Rent', 'Booking_Deposit', 'Lease_Renewal'].includes(tx.paymentPurpose));

    // Find latest pending transaction for manual transfer verification
    const pendingTx = txs.find((tx: any) => tx.status === 'Pending') || null;
    const pendingPayment = pendingTx ? {
      id: pendingTx._id.toString(),
      reference: pendingTx.reference || "N/A",
      amount: pendingTx.amount || lease.totalRentAmount || 0,
      channel: pendingTx.channel || "bank",
      status: pendingTx.status || "Pending",
      purpose: pendingTx.paymentPurpose || "Upfront_Rent",
      date: new Date(pendingTx.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    } : null;
    
    const ghanaCardVerified = lease.userId.kycStatus === 'Verified' 
      ? "Verified" 
      : lease.userId.kycStatus === 'Unverified' ? "Not_Uploaded" : "Pending";
      
    const leaseSigned = lease.signatureAudit?.isSigned ? "Signed" : "Pending";
    
    // Determine pipeline stage (pending vs active)
    const pipelineStage = ['Awaiting_Payment', 'Pending_Verification', 'Awaiting_Admin_Approval'].includes(lease.status) 
      ? "pending" 
      : "active";

    const signedAtFormatted = lease.signatureAudit?.signedAt 
      ? new Date(lease.signatureAudit.signedAt).toLocaleString('en-GB', { 
          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' 
        })
      : "Pending Signature";

    const locationData = lease.listingId?.propertyId?.location;
    const regionName = locationData?.region || "Unknown Region";
    const locationStr = locationData ? `${locationData.area}, ${regionName}` : "Accra, Ghana";

    const listingIdStr = lease.listingId?._id?.toString();
    const propId = lease.listingId?.propertyId?._id?.toString();
    const lock =
      (listingIdStr ? smartLockByListingId[listingIdStr] : null) ||
      (propId ? smartLockByPropertyId[propId] : null);

    return {
      id: lId,
      pipelineStage,
      status: lease.status || "Pending",
      user: {
        id: lease.userId._id.toString(),
        name: lease.userId.name || "Unknown Tenant",
        email: lease.userId.email || "",
        phone: lease.userId.phone || "N/A",
        profilePicture: lease.userId.profilePicture || "", 
        kycStatus: lease.userId.kycStatus || "Unverified",
        ghanaCardNumber: lease.userId.idDocumentNumber || "Not Provided",
        ghanaCardUrl: lease.userId.idDocumentUrl || "", 
        securityPhotoUrl: lease.userId.idVerificationPhotoUrl || "",
        accountStatus: lease.userId.accountStatus || "Active",
      },
      lease: {
        id: lId,
        propertyName: lease.listingId?.title || "Unknown Property",
        propertyLocation: locationData?.area || "", 
        location: locationStr,
        region: regionName,
        unitNumber: lease.listingId?.features?.sizeSqm ? `${lease.listingId.features.sizeSqm} sqm` : "N/A",
        propertyImage: lease.listingId?.images?.[0] || null,
        startDate: lease.startDate ? new Date(lease.startDate).toISOString() : new Date().toISOString(),
        endDate: lease.endDate ? new Date(lease.endDate).toISOString() : new Date().toISOString(),
        documentUrl: lease.documentUrl || undefined,
        totalRentAmount: lease.totalRentAmount || 0,
        smartLockCode: lease.smartLockPin || "",
        intentToVacate: lease.intentToVacate || false,
        moveOutDate: lease.moveOutDate ? new Date(lease.moveOutDate).toISOString() : null,
        vacateReason: lease.vacateReason || "",
        rejectionReason: lease.rejectionReason || null,
        signatureAudit: {
          isSigned: lease.signatureAudit?.isSigned || false,
          signedAt: signedAtFormatted,
          ipAddress: lease.signatureAudit?.ipAddress || "N/A",
          typedName: lease.signatureAudit?.typedName || lease.userId.name || "Pending",
          documentHash: lease.signatureAudit?.documentHash || "Pending Generation",
        }
      },
      checklist: {
        depositPaid,
        ghanaCardVerified,
        leaseSigned,
      },
      pendingPayment,
      transactions: recentTxs.map((tx: any) => ({
        id: tx._id.toString(),
        date: new Date(tx.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        purpose: tx.paymentPurpose || "Payment",
        amount: tx.amount || 0,
        status: tx.status || "Pending",
      })),
      smartLock: lock ? {
        tuyaDeviceId: lock.tuyaDeviceId,
        status: lock.status,
        batteryLevel: lock.batteryLevel,
        online: lock.status === 'online',
        activeTempPins: (lock.activeTempPins || []).map((pin: any) => ({
          pinId: pin.pinId,
          name: pin.name,
          pinMasked: pin.pinMasked,
          expiresAt: pin.expiresAt ? new Date(pin.expiresAt).toISOString() : null
        })).filter((pin: any) => pin.expiresAt && new Date(pin.expiresAt) > new Date())
      } : undefined,
      smartLockPin: lease.smartLockPin || undefined,
    };
  });

  return unifiedData;
}
