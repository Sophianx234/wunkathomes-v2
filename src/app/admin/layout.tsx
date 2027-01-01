import type { Metadata } from "next";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { connectToDatabase } from "@/config/DbConnect";
import { getSession, SessionPayload } from "@/lib/session";
import { cn } from "@/lib/utils";
import User from "@/models/user";
import Lease from "@/models/lease";
import Tour from "@/models/tour";
import Inquiry from "@/models/inquiry";
import Transaction from "@/models/transaction";
import SmartLock from "@/models/smartlock";
import Maintenance from "@/models/maintenance";
import { redirect } from "next/navigation";
import { Figtree, Geist, Geist_Mono } from "next/font/google";
import '../globals.css';
import { Toaster } from "@/components/ui/sonner";
import { SessionTimeoutModal } from "@/components/admin/SessionTimeoutModal";
const figtree = Figtree({subsets:['latin'],variable:'--font-sans'});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin Portal | WunkatHomes",
    template: "%s | WunkatHomes",
  },
  description: "WunkatHomes administration, tenant onboarding, and smart lock operations portal.",
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});



export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession() as SessionPayload | null;
  if (!session?.userId) {
    redirect("/login");
  }

  await connectToDatabase();
  const dbUser = await User.findById(session.userId).lean();
  if (dbUser?.accountStatus === "Suspended") {
    redirect("/api/auth/logout?reason=suspended");
  }
  if (!dbUser || !['Admin', 'Manager'].includes(dbUser.role)) {
    redirect("/login");
  }

  

  // 3. Map it to the exact shape the Sidebar expects
  const freshUser = {
    name: dbUser.name,
    email: dbUser.email,
    avatar: dbUser.profilePicture || "/default-avatar.png", // Fallback if they haven't uploaded one
  };

  const [tenants, tours, inquiries, transactions, smartlocks, maintenance] =
    await Promise.all([
      Lease.countDocuments({
        $or: [
          { status: { $in: ["Pending_Verification", "Awaiting_Admin_Approval"] } },
          { status: "Active", intentToVacate: true },
        ],
      }),
      Tour.countDocuments({ status: "Pending_Time" }),
      Inquiry.countDocuments({ status: "Open" }),
      Transaction.countDocuments({ status: { $in: ["Pending", "Refund_Pending"] } }),
      SmartLock.countDocuments({ status: "offline" }),
      Maintenance.countDocuments({ status: { $in: ["Pending", "In_Progress"] } }),
    ]);

  const badgeCounts = {
    tenants,
    tours,
    inquiries,
    transactions,
    smartlocks,
    maintenance,
  };

  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", figtree.variable)}
    >
      <body className="admin-portal">
      <TooltipProvider>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        <AppSidebar user={freshUser} badgeCounts={badgeCounts} variant="inset" />
        <SidebarInset>
          <SiteHeader />
          <div className="flex flex-1 flex-col">
            <div className="@container/main flex flex-1 flex-col gap-2">
              <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
                {children}
              </div>
              <Toaster position="top-right"/>
            </div>
          </div>
        </SidebarInset>
      </SidebarProvider>
      <SessionTimeoutModal />
    </TooltipProvider>
      </body>
    </html>
  )
}
