import { redirect } from "next/navigation";
import { getSession, SessionPayload } from "@/lib/session";
import { connectToDatabase } from "@/config/DbConnect";
import User from "@/models/user";

export const dynamic = "force-dynamic";

export default async function UserPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = (await getSession()) as SessionPayload | null;
  if (!session?.userId) {
    redirect("/login");
  }

  await connectToDatabase();
  const dbUser = await User.findById(session.userId)
    .select("accountStatus name")
    .lean();

  if (!dbUser) {
    redirect("/login");
  }

  if (dbUser.accountStatus === "Suspended") {
    return (
      <div className="min-h-[70vh] flex items-center justify-center bg-zinc-50/50 p-6">
        <div className="max-w-md w-full bg-white border border-zinc-200/80 rounded-2xl p-6 md:p-8 shadow-xs space-y-4 text-center">
          <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200/60 text-rose-600 flex items-center justify-center mx-auto font-bold text-lg">
            !
          </div>
          <h1 className="text-lg font-semibold text-zinc-900">
            Account Suspended
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Your account access has been suspended by property management. Portal features and smart lock controls are currently disabled. Please contact support for assistance.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <a
              href="/api/auth/logout"
              className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium py-2.5 px-4 rounded-lg transition-colors"
            >
              Sign Out
            </a>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
