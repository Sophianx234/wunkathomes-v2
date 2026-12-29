import { connectToDatabase } from "@/config/DbConnect";
import CleaningSchedule from "@/models/cleaning";
import User from "@/models/user";
import Listing from "@/models/listing";
import Property from "@/models/property";
import { format } from "date-fns";
import CleaningDirectoryClient, { CleaningRecord } from "@/components/cleaning-directory-client";

export const dynamic = "force-dynamic";

export default async function AdminCleaningPage() {
  await connectToDatabase();

  const schedules = await CleaningSchedule.find({ status: "active" })
    .populate({
      path: "userId",
      model: User,
      select: "name email phone profilePicture",
    })
    .populate({
      path: "listingId",
      model: Listing,
      select: "title slug images",
      populate: { path: "propertyId", model: Property, select: "location propertyType" },
    })
    .sort({ createdAt: -1 })
    .lean();

  const today = new Date();
  const dayOfWeek = today.getDay(); // 0-6
  const todayStr = format(today, "yyyy-MM-dd");

  const records: CleaningRecord[] = schedules.map((schedule: any) => {
    let isDispatchToday = false;
    if (schedule.scheduleType === "daily") {
      isDispatchToday = true;
    } else if (schedule.scheduleType === "weekly") {
      if (schedule.weeklyDays?.includes(dayOfWeek)) {
        isDispatchToday = true;
      }
    } else if (schedule.scheduleType === "custom") {
      isDispatchToday = schedule.customDates?.some(
        (d: Date) => format(new Date(d), "yyyy-MM-dd") === todayStr
      );
    }

    const loc = schedule.listingId?.propertyId?.location;
    const locationString = loc
      ? typeof loc === "string"
        ? loc
        : `${loc.area || ""}, ${loc.city || loc.region || ""}`
      : "Unknown Location";

    return {
      id: schedule._id.toString(),
      tenantName: schedule.userId?.name || "Unknown",
      tenantEmail: schedule.userId?.email || "",
      tenantImage: schedule.userId?.profilePicture || "",
      propertyTitle: schedule.listingId?.title || "Unknown Property",
      propertyLocation: locationString,
      propertyImage: schedule.listingId?.images?.[0] || "",
      propertyType: schedule.listingId?.propertyId?.propertyType || "Unknown",
      propertySlug: schedule.listingId?.slug || "",
      scheduleType: schedule.scheduleType,
      weeklyDays: schedule.weeklyDays || [],
      customDates: schedule.customDates ? schedule.customDates.map((d: Date) => d.toISOString()) : [],
      isDispatchToday,
    };
  });

  const availableProperties = Array.from(
    new Set(records.map((r) => r.propertyTitle))
  ).sort();

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto space-y-5">
        <div className="pt-2">
          <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
            Cleaning Schedules
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Track recurring and custom room cleaning schedules and today&apos;s crew dispatches.
          </p>
        </div>

        <CleaningDirectoryClient
          data={records}
          availableProperties={availableProperties}
        />
      </div>
    </div>
  );
}
