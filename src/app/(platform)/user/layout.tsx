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
    redirect("/api/auth/logout?reason=suspended");
  }

  return <>{children}</>;
}
