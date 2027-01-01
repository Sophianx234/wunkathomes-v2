import type { Metadata } from "next";
import { Geist, Geist_Mono, Figtree } from "next/font/google";
import "../globals.css";
import { cn } from "@/lib/utils";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import SupportWidget from "@/components/support-widget";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { StoreInitializer } from "@/lib/session-initializer";
import { Toaster } from "@/components/ui/sonner";
import { connectToDatabase } from "@/config/DbConnect";
import User from "@/models/user";

const figtree = Figtree({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "WunkatHomes | Ghana's Premier Real Estate Marketplace",
    template: "%s | WunkatHomes",
  },
  description:
    "Discover, rent, and manage smart-enabled apartments and homes in Ghana with WunkatHomes.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let sessionUser = await getSession();
  if (sessionUser?.userId) {
    await connectToDatabase();
    const dbUser = await User.findById(sessionUser.userId)
      .select("accountStatus")
      .lean();
    if (dbUser?.accountStatus === "Suspended") {
      redirect("/api/auth/logout?reason=suspended");
    }
    if (!dbUser) {
      sessionUser = null;
    }
  }
  return (
    <html
      lang="en"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", figtree.variable)}
    >
      <body className="min-h-full flex flex-col">
        <StoreInitializer user={sessionUser} />
        <Navbar />

        {children}
        
      <div className="print:hidden">
        <SupportWidget/>
        <Footer/>
      </div>
        <Toaster position="top-right"/>
        </body>
    </html>
  );
}
