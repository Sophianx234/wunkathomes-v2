"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Loading03Icon,
  ArrowLeft02Icon,
  CheckmarkCircle01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { formatCurrency } from "./transactions-client";
import { DocumentViewer } from "@/components/ui/document-viewer";
import { TenancyDocumentPDFViewer } from "./tenancy-document-pdf-viewer";
import {
  verifyAndOnboardTenantAction,
  updateTenantDetailsAction,
  rejectTenantOnboardingAction,
} from "@/actions/admin/tenant.action";
import type { TenantRecord } from "@/components/tenant-directory-client";

export default function TenantOnboardClient({ tenant }: { tenant: TenantRecord }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<"verifyAndOnboard" | "rejectOnboarding" | null>(
    null
  );

  // Rejection state
  const [rejectReason, setRejectReason] = useState("Fraudulent Documents");
  const [suspendUser, setSuspendUser] = useState(false);

  // Document & Image viewers
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [isViewingDocument, setIsViewingDocument] = useState(false);

  // Payment confirmation state
  const [amountPaid, setAmountPaid] = useState<number | "">(
    tenant.pendingPayment?.amount || tenant.lease.totalRentAmount || 0
  );

  // Identity Form State
  const [editName, setEditName] = useState(tenant.user.name || "");
  const [editPhone, setEditPhone] = useState(tenant.user.phone || "");
  const [editGhanaCard, setEditGhanaCard] = useState(
    tenant.user.ghanaCardNumber === "Not Provided" ? "" : tenant.user.ghanaCardNumber || ""
  );
  const [editFacePhoto, setEditFacePhoto] = useState<File | null>(null);
  const [removeExistingFace, setRemoveExistingFace] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Physical Card In-Person Verification Check (NIA L.I. 2523)
  const [isGhanaCardChecked, setIsGhanaCardChecked] = useState(
    tenant.user.kycStatus === "Verified" || tenant.checklist.ghanaCardVerified === "Verified"
  );

  const executeConfirmedAction = () => {
    if (confirmAction === "verifyAndOnboard") {
      startTransition(async () => {
        try {
          const formData = new FormData();
          formData.append("leaseId", tenant.lease.id);
          formData.append("userId", tenant.user.id);
          formData.append("name", editName);
          formData.append("phone", editPhone);
          if (editFacePhoto) formData.append("facePhoto", editFacePhoto);
          formData.append("removeFace", String(removeExistingFace));
          formData.append("ghanaCardNumber", editGhanaCard || tenant.user.ghanaCardNumber || "");
          formData.append("isGhanaCardChecked", String(isGhanaCardChecked));

          const finalAmount =
            amountPaid !== "" && Number(amountPaid) > 0
              ? Number(amountPaid)
              : tenant.pendingPayment?.amount || tenant.lease.totalRentAmount || 0;
          formData.append("amountPaid", String(finalAmount));

          const res = await verifyAndOnboardTenantAction(formData);
          if (res.success) {
            toast.success(res.message);
            router.push("/admin/manage/tenants");
            router.refresh();
          } else {
            toast.error(res.error || "Failed to complete onboarding.");
          }
        } catch {
          toast.error("An unexpected error occurred.");
        } finally {
          setConfirmAction(null);
        }
      });
    } else if (confirmAction === "rejectOnboarding") {
      startTransition(async () => {
        try {
          const formData = new FormData();
          formData.append("leaseId", tenant.lease.id);
          formData.append("userId", tenant.user.id);
          formData.append("reason", rejectReason);
          formData.append("suspendUser", String(suspendUser));

          const res = await rejectTenantOnboardingAction(formData);
          if (res.success) {
            toast.success(res.message);
            router.push("/admin/manage/tenants");
            router.refresh();
          } else {
            toast.error(res.error || "Failed to reject onboarding.");
          }
        } catch {
          toast.error("An unexpected error occurred.");
        } finally {
          setConfirmAction(null);
        }
      });
    }
  };

  const saveEditedDetails = async () => {
    setIsSavingEdit(true);
    try {
      const formData = new FormData();
      formData.append("userId", tenant.user.id);
      formData.append("name", editName);
      formData.append("phone", editPhone);
      formData.append("ghanaCardNumber", editGhanaCard);
      if (editFacePhoto) formData.append("facePhoto", editFacePhoto);
      formData.append("removeFace", String(removeExistingFace));

      const res = await updateTenantDetailsAction(formData);
      if (res.success) {
        toast.success("Identity details saved.");
        setEditFacePhoto(null);
        setRemoveExistingFace(false);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update details.");
      }
    } catch {
      toast.error("Failed to update details.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const hasFacePhoto = (tenant.user.securityPhotoUrl && !removeExistingFace) || !!editFacePhoto;
  const hasGhanaCardNumber = Boolean(
    (editGhanaCard || tenant.user.ghanaCardNumber) &&
      (editGhanaCard || tenant.user.ghanaCardNumber) !== "Not Provided" &&
      (editGhanaCard || tenant.user.ghanaCardNumber).trim().length >= 5
  );
  const isLeaseSigned = tenant.checklist.leaseSigned === "Signed";
  const isPaymentValid = Number(amountPaid) > 0;
  const isIdentityReady = hasFacePhoto && hasGhanaCardNumber && isGhanaCardChecked;
  const canSubmit = isIdentityReady && isLeaseSigned && isPaymentValid;

  if (isViewingDocument) {
    return (
      <TenancyDocumentPDFViewer
        selectedActivation={tenant}
        onBack={() => setIsViewingDocument(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-16 font-sans">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* TOP HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 pb-3 border-b border-zinc-200/80">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/admin/manage/tenants")}
              className="h-8 px-2.5 text-xs border-zinc-200/80 bg-white"
            >
              <HugeiconsIcon icon={ArrowLeft02Icon} size={14} className="mr-1" />
              Back
            </Button>
            <div>
              <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
                Onboarding Review
              </h1>
              <p className="text-xs text-zinc-500">
                {tenant.lease.propertyName} · {tenant.lease.unitNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-zinc-500 bg-white border border-zinc-200/80 px-2.5 py-1 rounded-md">
              Ref: {tenant.pendingPayment?.reference || "Pending"}
            </span>
            <Badge
              variant="outline"
              className="bg-amber-50 text-amber-800 border-amber-200/80 text-xs font-medium"
            >
              {tenant.status.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>

        {/* TWO-COLUMN CONSOLE WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT WORKSPACE (8 COLS) */}
          <div className="lg:col-span-8 space-y-5">
            {/* STEP 1: IDENTITY & IN-PERSON VERIFICATION */}
            <section className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200/70 bg-zinc-50/50 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-900">
                    1. Identity &amp; Ghana Card Verification
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Confirm the applicant&apos;s legal details and inspect their physical Ghana Card in person.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={saveEditedDetails}
                  disabled={isSavingEdit}
                  className="h-8 text-xs"
                >
                  {isSavingEdit ? "Saving..." : "Save Changes"}
                </Button>
              </div>

              <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-7 space-y-3.5">
                  <div className="space-y-1">
                    <label htmlFor="legalName" className="text-xs font-medium text-zinc-700">
                      Full Legal Name
                    </label>
                    <Input
                      id="legalName"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="h-9 text-xs bg-white border-zinc-200"
                      placeholder="Full legal name"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="phoneNumber" className="text-xs font-medium text-zinc-700">
                      Phone Number
                    </label>
                    <Input
                      id="phoneNumber"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="h-9 text-xs bg-white border-zinc-200"
                      placeholder="+233..."
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="ghanaCard" className="text-xs font-medium text-zinc-700">
                      Ghana Card Number
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-400 select-none pointer-events-none font-medium">
                        GHA-
                      </span>
                      <Input
                        id="ghanaCard"
                        value={editGhanaCard ? editGhanaCard.replace(/^GHA-?/i, "") : ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 10);
                          const formatted =
                            raw.length > 9 ? `${raw.slice(0, 9)}-${raw.slice(9)}` : raw;
                          setEditGhanaCard(formatted ? `GHA-${formatted}` : "");
                        }}
                        className="h-9 pl-12 text-xs font-mono bg-white border-zinc-200"
                        placeholder="123456789-0"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-zinc-200 bg-zinc-50/60 hover:bg-zinc-50 cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={isGhanaCardChecked}
                      onChange={(e) => setIsGhanaCardChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 accent-zinc-900 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-medium text-zinc-900 block">
                        Original Ghana Card verified in person
                      </span>
                      <span className="text-[11px] text-zinc-500 block mt-0.5">
                        Physical card inspected in office (no card scans stored).
                      </span>
                    </div>
                  </label>
                </div>

                {/* SECURITY PORTRAIT */}
                <div className="md:col-span-5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-700">Security Photo</label>
                    {(tenant.user.securityPhotoUrl || editFacePhoto) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditFacePhoto(null);
                          if (tenant.user.securityPhotoUrl) setRemoveExistingFace(true);
                        }}
                        className="text-xs text-zinc-400 hover:text-rose-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {!editFacePhoto && (!tenant.user.securityPhotoUrl || removeExistingFace) ? (
                    <label className="h-48 w-full flex flex-col items-center justify-center border border-dashed border-zinc-300 rounded-lg bg-zinc-50/60 hover:bg-zinc-50 cursor-pointer transition-colors">
                      <span className="text-xs font-medium text-zinc-700">Capture / Upload Photo</span>
                      <span className="text-[11px] text-zinc-400 mt-0.5">Front camera portrait</span>
                      <Input
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setEditFacePhoto(file);
                          if (file) setRemoveExistingFace(false);
                        }}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <div
                      onClick={() =>
                        setExpandedImage(
                          editFacePhoto
                            ? URL.createObjectURL(editFacePhoto)
                            : tenant.user.securityPhotoUrl!
                        )
                      }
                      className="h-48 w-full bg-zinc-50 rounded-lg border border-zinc-200 overflow-hidden cursor-pointer hover:opacity-95"
                    >
                      <img
                        src={
                          editFacePhoto
                            ? URL.createObjectURL(editFacePhoto)
                            : tenant.user.securityPhotoUrl
                        }
                        alt="Security Portrait"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* STEP 2: PAYMENT & TENANCY AGREEMENT */}
            <section className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-200/70 bg-zinc-50/50">
                <h2 className="text-sm font-semibold text-zinc-900">
                  2. Payment Confirmation &amp; Tenancy Agreement
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Confirm funds received and review the signed agreement before activating room access.
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-lg bg-zinc-50/70 border border-zinc-200/70 text-xs">
                  <div>
                    <span className="text-zinc-500 block">Booking Reference</span>
                    <span className="font-mono font-medium text-zinc-900 mt-0.5 block">
                      {tenant.pendingPayment?.reference || "Pending"}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Payment Channel</span>
                    <span className="font-medium text-zinc-900 capitalize mt-0.5 block">
                      {tenant.pendingPayment?.channel === "mobile_money"
                        ? "Mobile Money"
                        : "Bank Transfer"}
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Expected Amount</span>
                    <span className="font-semibold text-zinc-900 tabular-nums mt-0.5 block">
                      {formatCurrency(tenant.lease.totalRentAmount)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="space-y-1">
                    <label htmlFor="confirmedAmount" className="text-xs font-medium text-zinc-700">
                      Confirmed Amount Received (GH₵)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-400">
                        GH₵
                      </span>
                      <Input
                        id="confirmedAmount"
                        type="number"
                        step="0.01"
                        min="1"
                        value={amountPaid}
                        onChange={(e) =>
                          setAmountPaid(e.target.value === "" ? "" : Number(e.target.value))
                        }
                        className="pl-11 h-9 text-xs font-mono tabular-nums bg-white border-zinc-200"
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg border border-zinc-200/80 bg-zinc-50/40">
                    <div>
                      <p className="text-xs font-medium text-zinc-900">Tenancy Agreement</p>
                      <p className="text-[11px] text-zinc-500">
                        {isLeaseSigned ? "Signed electronically" : "Awaiting signature"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsViewingDocument(true)}
                      disabled={!isLeaseSigned}
                      className="h-8 text-xs"
                    >
                      View PDF
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT STICKY DECISION RAIL (4 COLS) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
            <div className="bg-white border border-zinc-200/80 rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-3 pb-4 border-b border-zinc-100">
                <Avatar className="h-10 w-10 border border-zinc-200">
                  <AvatarImage src={tenant.user.profilePicture} />
                  <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                    {tenant.user.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 truncate">{tenant.user.name}</p>
                  <p className="text-xs text-zinc-500 truncate">{tenant.user.email}</p>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Property</span>
                  <span className="font-medium text-zinc-900 text-right">{tenant.lease.propertyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Unit</span>
                  <span className="font-medium text-zinc-900">{tenant.lease.unitNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Confirmed Payment</span>
                  <span className="font-semibold text-zinc-900 tabular-nums">
                    {formatCurrency(Number(amountPaid || 0))}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Activation Checklist
                </p>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle01Icon}
                      size={15}
                      className={isIdentityReady ? "text-emerald-600" : "text-zinc-300"}
                    />
                    <span className={isIdentityReady ? "text-zinc-900" : "text-zinc-500"}>
                      Ghana Card &amp; Security Photo
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle01Icon}
                      size={15}
                      className={isPaymentValid ? "text-emerald-600" : "text-zinc-300"}
                    />
                    <span className={isPaymentValid ? "text-zinc-900" : "text-zinc-500"}>
                      Payment Amount Confirmed
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={CheckmarkCircle01Icon}
                      size={15}
                      className={isLeaseSigned ? "text-emerald-600" : "text-zinc-300"}
                    />
                    <span className={isLeaseSigned ? "text-zinc-900" : "text-zinc-500"}>
                      Tenancy Agreement Signed
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 space-y-2">
                <Button
                  type="button"
                  disabled={!canSubmit || isPending}
                  onClick={() => setConfirmAction("verifyAndOnboard")}
                  className="w-full h-9 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white"
                >
                  {isPending ? (
                    <>
                      <HugeiconsIcon icon={Loading03Icon} className="animate-spin mr-1.5" size={14} />
                      Processing...
                    </>
                  ) : (
                    "Verify & Activate Stay"
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => setConfirmAction("rejectOnboarding")}
                  className="w-full h-9 text-xs font-medium border-zinc-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                >
                  Reject Application
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <DocumentViewer imageUrl={expandedImage} onClose={() => setExpandedImage(null)} />

      {/* CONFIRMATION & REJECTION DIALOG */}
      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-zinc-900">
              {confirmAction === "verifyAndOnboard" ? "Confirm Onboarding" : "Reject Application"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-zinc-500 leading-relaxed">
              {confirmAction === "verifyAndOnboard"
                ? `Activate stay for ${tenant.lease.propertyName} (${tenant.lease.unitNumber}) and record payment of ${formatCurrency(Number(amountPaid || tenant.lease.totalRentAmount))}.`
                : "Cancel the booking and release the unit back to Available."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {confirmAction === "rejectOnboarding" && (
            <div className="mt-3 space-y-3">
              <div className="space-y-1">
                <label htmlFor="rejectReason" className="text-xs font-medium text-zinc-700">
                  Reason
                </label>
                <select
                  id="rejectReason"
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-zinc-200 bg-white text-zinc-900 outline-none focus:border-zinc-400"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                >
                  <option value="Fraudulent Documents">Fraudulent Documents</option>
                  <option value="Payment Failed">Payment Failed</option>
                  <option value="Suspicious Activity">Suspicious Activity</option>
                  <option value="Tenant Withdrew">Tenant Withdrew</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={suspendUser}
                  onChange={(e) => setSuspendUser(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-zinc-900 accent-zinc-900"
                />
                <span className="text-xs text-zinc-600">Suspend user account</span>
              </label>
            </div>
          )}

          <AlertDialogFooter className="mt-4 gap-2 sm:gap-0">
            <AlertDialogCancel disabled={isPending} className="h-8 text-xs">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={executeConfirmedAction}
              disabled={isPending}
              className={`h-8 text-xs ${
                confirmAction === "rejectOnboarding"
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-zinc-900 hover:bg-zinc-800 text-white"
              }`}
            >
              {isPending ? (
                <>
                  <HugeiconsIcon icon={Loading03Icon} className="animate-spin mr-1.5" size={14} />
                  Processing...
                </>
              ) : confirmAction === "rejectOnboarding" ? (
                "Confirm Rejection"
              ) : (
                "Confirm & Activate"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
