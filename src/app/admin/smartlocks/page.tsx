import { connectToDatabase } from '@/config/DbConnect';
import SmartLock from '@/models/smartlock';
import SmartLockManager from '@/components/admin/smartlock-manager';
import Listing from '@/models/listing'; // Ensure Listing model is loaded for populate

export const dynamic = 'force-dynamic';

export default async function SmartLocksAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  await connectToDatabase();
  const resolvedParams = await searchParams;

  const query: any = {};
  
  if (resolvedParams.status && resolvedParams.status !== 'all') {
    query.status = resolvedParams.status === 'assigned' ? 'online' : resolvedParams.status;
  }
  
  if (resolvedParams.q) {
    query.$or = [
      { name: { $regex: resolvedParams.q, $options: 'i' } },
      { tuyaDeviceId: { $regex: resolvedParams.q, $options: 'i' } }
    ];
  }

  // Fetch locks and populate the listing to get the slug and title
  const allLocks = await SmartLock.find(query)
    .populate({ path: 'listingId', select: 'title slug' })
    .lean();
  
  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto space-y-5">
        <div className="pt-2">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Smart Locks</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Sync door locks from Tuya Cloud, manage room PINs, and monitor lock status in real time.
          </p>
        </div>

        <SmartLockManager
          allLocks={JSON.parse(JSON.stringify(allLocks))}
          initialSearch={resolvedParams.q || ''}
          initialStatus={resolvedParams.status || 'all'}
        />
      </div>
    </div>
  );
}
