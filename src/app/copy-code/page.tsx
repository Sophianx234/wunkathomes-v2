import type { Metadata } from "next";
import { Suspense } from "react";
import { CopyCodeClient } from "./copy-code-client";

export const metadata: Metadata = {
  title: "Copy Verification Code | WunkatHomes",
  robots: { index: false, follow: false },
};

export default function CopyCodePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading verification code...
        </div>
      }
    >
      <CopyCodeClient />
    </Suspense>
  );
}
