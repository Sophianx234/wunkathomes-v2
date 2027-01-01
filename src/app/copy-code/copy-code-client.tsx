"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Copy, ShieldCheck } from "lucide-react";

export function CopyCodeClient() {
  const searchParams = useSearchParams();
  const code = (searchParams.get("code") || "").replace(/\D/g, "").slice(0, 6);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  useEffect(() => {
    if (!code) return;
    handleCopy();
  }, [code]);

  if (!code) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
        <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-medium text-zinc-900">No verification code found.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Please return to your email and copy the 6-digit code manually.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-7 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-900">
          <ShieldCheck className="h-5 w-5" />
        </div>

        <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
          Verification Code
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {copied
            ? "Copied to your clipboard. You can close this tab and return to login."
            : "Click the button below to copy your 6-digit verification code."}
        </p>

        <div className="my-5 rounded-lg border border-zinc-200 bg-zinc-50 py-3 font-mono text-2xl font-bold tracking-[0.3em] text-zinc-900">
          {code}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              Copy Code
            </>
          )}
        </button>
      </div>
    </div>
  );
}
