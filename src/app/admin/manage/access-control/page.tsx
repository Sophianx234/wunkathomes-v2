import { connectToDatabase } from "@/config/DbConnect";
import SmartLock from "@/models/smartlock";
import Lease from "@/models/lease";
import Listing from "@/models/listing";
import Property from "@/models/property";
import User from "@/models/user";
import AccessControlDashboard, {
  TenantAccessRecord,
  UnitAccessRecord,
} from "@/components/access-control-client";

export const dynamic = "force-dynamic";

export default async function AccessControlPage() {
  await connectToDatabase();

  const [rawLocks, rawLeases] = await Promise.all([
    SmartLock.find()
      .populate({
        path: "listingId",
        model: Listing,
        populate: { path: "propertyId", model: Property },
      })
      .sort({ updatedAt: -1 })
      .lean(),
    Lease.find({
      status: { $in: ["Active", "Expired"] },
    })
      .select("+smartLockPin")
      .populate({ path: "userId", model: User })
      .populate({
        path: "listingId",
        model: Listing,
        populate: { path: "propertyId", model: Property },
      })
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  // Map listingId -> SmartLock (and propertyId fallback)
  const lockByListing = new Map<string, any>();
  const lockByProperty = new Map<string, any>();
  for (const l of rawLocks as any[]) {
    if (l.listingId?._id) {
      lockByListing.set(l.listingId._id.toString(), l);
    } else if (l.propertyId) {
      lockByProperty.set(l.propertyId.toString(), l);
    }
  }

  // Map listingId -> Active Lease for Unit view
  const activeLeaseByListing = new Map<string, any>();
  for (const lease of rawLeases as any[]) {
    if (lease.status === "Active" && lease.listingId?._id) {
      activeLeaseByListing.set(lease.listingId._id.toString(), lease);
    }
  }

  const unitRecords: UnitAccessRecord[] = (rawLocks as any[]).map((lock) => {
    const listing = lock.listingId;
    const prop = listing?.propertyId;
    const activeLease = listing?._id
      ? activeLeaseByListing.get(listing._id.toString())
      : null;

    const locationStr = prop?.location
      ? `${prop.location.area || ""}, ${prop.location.city || prop.location.region || ""}`.replace(
          /^,\s*|,\s*$/g,
          ""
        )
      : "Accra, Ghana";

    return {
      id: lock._id.toString(),
      tuyaDeviceId: lock.tuyaDeviceId,
      lockName: lock.name || "Smart Lock",
      propertyName: listing?.title || lock.name || "Unassigned Lock",
      listingSlug: listing?.slug || "",
      location: locationStr || "Accra, Ghana",
      connection: lock.status === "online" ? "Online" : "Offline",
      lockStatus: lock.status || "unassigned",
      batteryLevel:
        lock.batteryPercentage != null
          ? lock.batteryPercentage
          : lock.batteryLevel === "low"
            ? 15
            : 85,
      occupancy: activeLease ? "Occupied" : "Vacant",
      tenantName: activeLease?.userId?.name || undefined,
      activeLeaseId: activeLease?._id?.toString() || null,
      assignedPin: activeLease?.smartLockPin || "",
      activeTempPins: (lock.activeTempPins || []).map((p: any) => ({
        pinId: p.pinId,
        name: p.name,
        pinMasked: p.pinMasked,
        expiresAt: p.expiresAt ? new Date(p.expiresAt).toISOString() : "",
      })),
      listingDetails: {
        id: listing?._id?.toString() || "",
        title: listing?.title || lock.name,
        image: listing?.images?.[0] || "",
        features: {
          bedrooms: listing?.features?.bedrooms || 0,
          bathrooms: listing?.features?.bathrooms || 0,
          sizeSqm: listing?.features?.sizeSqm || 0,
        },
      },
    };
  });

  const tenantRecords: TenantAccessRecord[] = (rawLeases as any[])
    .filter((l) => l.userId && l.listingId)
    .map((lease) => {
      const listing = lease.listingId;
      const prop = listing?.propertyId;
      const lock =
        lockByListing.get(listing._id.toString()) ||
        (prop?._id ? lockByProperty.get(prop._id.toString()) : null);

      const locationStr = prop?.location
        ? `${prop.location.area || ""}, ${prop.location.city || prop.location.region || ""}`.replace(
            /^,\s*|,\s*$/g,
            ""
          )
        : "Accra, Ghana";

      const isExpired = lease.endDate ? new Date(lease.endDate) < new Date() : false;
      const accessRights: TenantAccessRecord["accessRights"] =
        lease.userId.accountStatus === "Suspended" || lease.status === "Expired"
          ? "Manually_Revoked"
          : isExpired
            ? "Grace_Period_Override"
            : "Access_Granted";

      return {
        id: lease._id.toString(),
        userId: lease.userId._id.toString(),
        user: {
          name: lease.userId.name || "Tenant",
          phone: lease.userId.phone || "",
          email: lease.userId.email || "",
          profilePicture: lease.userId.profilePicture || "",
          accountStatus: lease.userId.accountStatus || "Active",
        },
        unit: {
          propertyName: listing.title || "Property",
          listingSlug: listing.slug || "",
          location: locationStr || "Accra, Ghana",
          listingDetails: {
            id: listing._id.toString(),
            title: listing.title || "Property",
            image: listing.images?.[0] || "",
            features: {
              bedrooms: listing.features?.bedrooms || 0,
              bathrooms: listing.features?.bathrooms || 0,
              sizeSqm: listing.features?.sizeSqm || 0,
            },
          },
        },
        tuyaDeviceId: lock?.tuyaDeviceId || null,
        lockOnline: lock?.status === "online",
        batteryLevel:
          lock?.batteryPercentage != null
            ? lock.batteryPercentage
            : lock?.batteryLevel === "low"
              ? 15
              : 85,
        accessRights,
        assignedPin: lease.smartLockPin || "",
        leaseStatus: lease.status,
        endDate: lease.endDate ? new Date(lease.endDate).toISOString() : "",
      };
    });

  return (
    <AccessControlDashboard
      initialUnits={unitRecords}
      initialTenants={tenantRecords}
    />
  );
}
