"use client";

import { useMemo, useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Alert01Icon,
  CheckmarkCircle01Icon,
  FilterIcon,
  Key01Icon,
  Search01Icon,
  Loading03Icon,
  Cancel01Icon,
  FileDownloadIcon,
  Clock01Icon,
  MoreHorizontalIcon,
  Shield02Icon,
  Building03Icon,
  CheckmarkBadge01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { formatCurrency } from "./transactions-client";
import { DocumentViewer } from "./ui/document-viewer";
import { TenancyDocumentPDFViewer } from "./tenancy-document-pdf-viewer";

import {
  toggleAccountStatus,
  verifyAndOnboardTenantAction,
  processMoveOutAction,
  rejectTenantOnboardingAction,
} from "@/actions/admin/tenant.action";
import {
  activateLeaseAndGeneratePin,
  approveTenantPaperwork,
  rejectTenantPaperwork,
} from "@/actions/admin/onboarding.action";
import {
  remoteUnlockAction,
  generateVendorPinAction,
  resetTenantPinAction,
  revokeTemporaryPinAction,
} from "@/actions/admin/smartlock.action";

// --- TYPES ---
type TabStage = "all" | "pending" | "active" | "moving_out" | "past";
type ActionType =
  | "approve"
  | "reject"
  | "pin"
  | "suspend"
  | "restore"
  | "remoteUnlock"
  | "vendorPin"
  | "resetPin"
  | "revokePin"
  | "verifyAndOnboard"
  | "rejectOnboarding"
  | "processMoveOut";

export interface TenantRecord {
  id: string;
  pipelineStage: "pending" | "active";
  status: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    profilePicture: string;
    kycStatus: string;
    ghanaCardNumber: string;
    ghanaCardUrl: string;
    securityPhotoUrl: string;
    accountStatus: string;
  };
  lease: {
    id: string;
    propertyName: string;
    propertyLocation: string;
    location: string;
    region: string;
    unitNumber: string;
    propertyImage: string | null;
    startDate: string;
    endDate: string;
    documentUrl?: string;
    totalRentAmount: number;
    smartLockCode: string;
    intentToVacate?: boolean;
    moveOutDate?: string;
    vacateReason?: string;
    rejectionReason?: string | null;
    signatureAudit?: {
      isSigned: boolean;
      signedAt: string;
      ipAddress: string;
      typedName: string;
      documentHash: string;
    };
  };
  checklist: {
    depositPaid: boolean;
    ghanaCardVerified: "Pending" | "Verified" | "Not_Uploaded" | "Rejected";
    leaseSigned: "Pending" | "Signed";
  };
  pendingPayment?: {
    id: string;
    reference: string;
    amount: number;
    channel: string;
    status: string;
    purpose?: string;
    date: string;
  } | null;
  transactions: Array<{
    id: string;
    date: string;
    purpose: string;
    amount: number;
    status: string;
  }>;
  smartLock?: {
    tuyaDeviceId: string;
    status: string;
    batteryLevel: string;
    online: boolean;
    activeTempPins?: Array<{
      pinId: string;
      name: string;
      pinMasked: string;
      expiresAt: string;
    }>;
  };
  smartLockPin?: string;
}

interface TenantDirectoryClientProps {
  data: TenantRecord[];
  availableProperties: string[];
  initialTab?: TabStage;
}

const formatDate = (dateString: string) => {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getLeaseBadgeStyle = (status: string) => {
  const styles: Record<string, string> = {
    Active: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
    Pending_Verification: "bg-amber-50 text-amber-700 border border-amber-200/70",
    Awaiting_Admin_Approval: "bg-blue-50 text-blue-700 border border-blue-200/70",
    Pending_Balance: "bg-amber-50 text-amber-700 border border-amber-200/70",
    Pending_Deposit: "bg-amber-50 text-amber-700 border border-amber-200/70",
    Expired: "bg-rose-50 text-rose-700 border border-rose-200/70",
    Cancelled: "bg-zinc-100 text-zinc-600 border border-zinc-200/80",
  };
  return styles[status] || "bg-zinc-100 text-zinc-600 border border-zinc-200/80";
};

export default function TenantDirectoryClient({
  data,
  availableProperties,
  initialTab = "active",
}: TenantDirectoryClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabStage>(initialTab);
  const [searchQuery, setSearchQuery] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"overview" | "documents" | "access" | "payments">("overview");
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [isViewingDocument, setIsViewingDocument] = useState<boolean>(false);

  const [confirmAction, setConfirmAction] = useState<ActionType | null>(null);
  const [vendorPinName, setVendorPinName] = useState("");
  const [vendorPinHours, setVendorPinHours] = useState(2);
  const [pinToRevoke, setPinToRevoke] = useState<{ pinId: string; name: string } | null>(null);
  const [newPinResult, setNewPinResult] = useState<{ pin: string; name: string } | null>(null);

  const [isPending, startTransition] = useTransition();
  const [unlockCountdown, setUnlockCountdown] = useState<number | null>(null);
  const [confirmedAmountPaid, setConfirmedAmountPaid] = useState<number | "">("");

  const selectedTenant = useMemo(() => {
    return data.find((r) => r.id === selectedTenantId) || null;
  }, [data, selectedTenantId]);

  useEffect(() => {
    if (selectedTenant) {
      setConfirmedAmountPaid(
        selectedTenant.pendingPayment?.amount || selectedTenant.lease.totalRentAmount || 0
      );
      setDrawerTab("overview");
    }
  }, [selectedTenantId]);

  useEffect(() => {
    if (unlockCountdown !== null && unlockCountdown > 0) {
      const timer = setTimeout(() => setUnlockCountdown((c) => (c ? c - 1 : null)), 1000);
      return () => clearTimeout(timer);
    } else if (unlockCountdown === 0) {
      setUnlockCountdown(null);
    }
  }, [unlockCountdown]);

  const counts = useMemo(() => {
    return {
      all: data.length,
      pending: data.filter((r) => r.pipelineStage === "pending").length,
      active: data.filter((r) => r.status === "Active" && !r.lease.intentToVacate).length,
      moving_out: data.filter((r) => Boolean(r.lease.intentToVacate) && r.status === "Active").length,
      past: data.filter((r) => ["Expired", "Cancelled"].includes(r.status)).length,
    };
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter((record) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "pending"
            ? record.pipelineStage === "pending"
            : activeTab === "active"
              ? record.status === "Active" && !record.lease.intentToVacate
              : activeTab === "moving_out"
                ? Boolean(record.lease.intentToVacate) && record.status === "Active"
                : ["Expired", "Cancelled"].includes(record.status);

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        record.user.name.toLowerCase().includes(q) ||
        record.lease.propertyName.toLowerCase().includes(q) ||
        record.user.email.toLowerCase().includes(q) ||
        record.user.phone.toLowerCase().includes(q);

      const matchesProperty =
        propertyFilter === "all" || record.lease.propertyName === propertyFilter;
      const matchesStatus = statusFilter === "all" || record.status === statusFilter;

      return matchesTab && matchesSearch && matchesProperty && matchesStatus;
    });
  }, [data, activeTab, searchQuery, propertyFilter, statusFilter]);

  const handleInlineRemoteUnlock = async (deviceId: string) => {
    startTransition(async () => {
      const result = await remoteUnlockAction(deviceId);
      if (result.success) {
        toast.success("Door unlocked.");
        setUnlockCountdown(5);
      } else {
        toast.error(result.error || "Failed to unlock door.");
      }
    });
  };

  const executeConfirmedAction = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!selectedTenant || !confirmAction) return;

    startTransition(async () => {
      let result: any;
      if (confirmAction === "verifyAndOnboard") {
        const formData = new FormData();
        formData.append("leaseId", selectedTenant.id);
        formData.append("userId", selectedTenant.user.id);
        formData.append("ghanaCardNumber", selectedTenant.user.ghanaCardNumber || "");
        const finalAmount =
          confirmedAmountPaid !== "" && Number(confirmedAmountPaid) > 0
            ? Number(confirmedAmountPaid)
            : selectedTenant.pendingPayment?.amount || selectedTenant.lease.totalRentAmount || 0;
        formData.append("amountPaid", String(finalAmount));
        result = await verifyAndOnboardTenantAction(formData);
        if (result?.success) {
          router.refresh();
        }
      } else if (confirmAction === "rejectOnboarding") {
        const formData = new FormData();
        formData.append("leaseId", selectedTenant.id);
        formData.append("userId", selectedTenant.user.id);
        formData.append("reason", "Payment or Identity verification unconfirmed");
        result = await rejectTenantOnboardingAction(formData);
        if (result?.success) {
          setSelectedTenantId(null);
          router.refresh();
        }
      } else if (confirmAction === "approve") {
        result = await approveTenantPaperwork(selectedTenant.id, selectedTenant.user.id);
      } else if (confirmAction === "reject") {
        result = await rejectTenantPaperwork(selectedTenant.id, selectedTenant.user.id);
      } else if (confirmAction === "pin") {
        result = await activateLeaseAndGeneratePin(selectedTenant.id);
      } else if (confirmAction === "suspend") {
        result = await toggleAccountStatus(selectedTenant.user.id, "Active");
      } else if (confirmAction === "restore") {
        result = await toggleAccountStatus(selectedTenant.user.id, "Suspended");
      } else if (confirmAction === "remoteUnlock") {
        if (!selectedTenant.smartLock?.tuyaDeviceId) {
          toast.error("No smart lock device found for this property.");
          setConfirmAction(null);
          return;
        }
        result = await remoteUnlockAction(selectedTenant.smartLock.tuyaDeviceId);
      } else if (confirmAction === "vendorPin") {
        if (!selectedTenant.smartLock?.tuyaDeviceId) return;
        if (!vendorPinName.trim()) {
          toast.error("Please enter a name for this temporary PIN.");
          return;
        }
        result = await generateVendorPinAction(
          selectedTenant.smartLock.tuyaDeviceId,
          vendorPinHours,
          vendorPinName.trim()
        );
        if (result?.success && result.pin) {
          setNewPinResult({ pin: result.pin, name: vendorPinName.trim() });
          setVendorPinName("");
          setVendorPinHours(2);
          setConfirmAction(null);
          return;
        }
      } else if (confirmAction === "resetPin") {
        if (!selectedTenant.smartLock?.tuyaDeviceId) return;
        result = await resetTenantPinAction(selectedTenant.smartLock.tuyaDeviceId, selectedTenant.id);
      } else if (confirmAction === "revokePin" && pinToRevoke) {
        if (!selectedTenant.smartLock?.tuyaDeviceId) return;
        result = await revokeTemporaryPinAction(selectedTenant.smartLock.tuyaDeviceId, pinToRevoke.pinId);
      } else if (confirmAction === "processMoveOut") {
        result = await processMoveOutAction(selectedTenant.id);
        if (result?.success) {
          setSelectedTenantId(null);
          router.refresh();
        }
      }

      if (result?.success) {
        toast.success(result.message || "Action completed successfully.");
      } else {
        toast.error(result?.error || "Failed to execute action.");
      }
      setConfirmAction(null);
    });
  };

  const requestAction = (type: ActionType, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setConfirmAction(type);
  };

  const dialogContent: Record<
    ActionType,
    { title: string; description: string; confirmText: string; confirmClass: string }
  > = {
    approve: {
      title: "Approve Verification Documents?",
      description:
        "Confirm that the tenant's face photo and ID match. This marks their identity as verified.",
      confirmText: "Yes, Verify Identity",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    reject: {
      title: "Reject Documents?",
      description:
        "Are you sure you want to reject these documents? The tenant will be notified to resubmit.",
      confirmText: "Yes, Reject",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    verifyAndOnboard: {
      title: "Verify Payment & Activate Stay",
      description:
        "Confirm the received bank/MoMo payment and in-person Ghana Card check. This will activate the lease, record the transaction, and create their room door PIN.",
      confirmText: "Verify & Grant Access",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    rejectOnboarding: {
      title: "Reject Onboarding & Cancel Lease",
      description:
        "This will cancel the pending lease, mark pending transactions as failed, release the room back to Available, and notify the applicant.",
      confirmText: "Reject & Cancel Lease",
      confirmClass: "bg-rose-600 text-white hover:bg-rose-700",
    },
    pin: {
      title: "Activate Lease & Generate PIN",
      description: "This will set up the room door PIN, mark the lease Active, and send the PIN to the tenant.",
      confirmText: "Activate & Grant Access",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    suspend: {
      title: "Suspend Account?",
      description:
        "This will immediately restrict the tenant's access to their account portal. Their room door PIN remains active unless manually revoked.",
      confirmText: "Suspend Account",
      confirmClass: "bg-rose-600 text-white hover:bg-rose-700",
    },
    restore: {
      title: "Restore Account?",
      description: "This will restore the tenant's access to their account portal.",
      confirmText: "Restore Account",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    remoteUnlock: {
      title: "Remote Unlock",
      description: "Are you sure you want to remotely unlock this door?",
      confirmText: "Unlock Door",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    vendorPin: {
      title: "Generate Temporary PIN",
      description: "Create a time-limited PIN for cleaners, vendors, or maintenance.",
      confirmText: "Generate PIN",
      confirmClass: "bg-zinc-900 text-white hover:bg-zinc-800",
    },
    resetPin: {
      title: "Reset Door PIN?",
      description: "Generate a new permanent door PIN for the tenant and update the lock.",
      confirmText: "Reset PIN",
      confirmClass: "bg-rose-600 text-white hover:bg-rose-700",
    },
    revokePin: {
      title: "Revoke Temporary PIN?",
      description: `Revoke the temporary PIN for ${pinToRevoke?.name || "this visitor"}? It will stop working immediately.`,
      confirmText: "Revoke Access",
      confirmClass: "bg-rose-600 text-white hover:bg-rose-700",
    },
    processMoveOut: {
      title: "Process Final Move-Out?",
      description:
        "This expires the lease, revokes room door access, releases the unit back to Available, and marks the tenant as moved out.",
      confirmText: "Confirm Move-Out",
      confirmClass: "bg-rose-600 text-white hover:bg-rose-700",
    },
  };

  if (isViewingDocument && selectedTenant) {
    return (
      <TenancyDocumentPDFViewer
        selectedActivation={selectedTenant}
        onBack={() => setIsViewingDocument(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
              Tenants &amp; Leases
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Review onboarding applications, manage active residencies, and process move-outs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {counts.pending > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("pending")}
                className="h-8 text-xs font-medium border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70"
              >
                {counts.pending} Awaiting Onboarding
              </Button>
            )}
          </div>
        </div>

        {/* COMPACT KPI STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Active Tenants</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">{counts.active}</p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Pending Onboarding</p>
            <p className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">{counts.pending}</p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Scheduled Move-Outs</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">{counts.moving_out}</p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Past / Cancelled</p>
            <p className="text-xl font-semibold text-zinc-500 tabular-nums mt-0.5">{counts.past}</p>
          </div>
        </div>

        {/* LIFECYCLE TABS + SEARCH BAR */}
        <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
          <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabStage)} className="w-full 2xl:w-auto min-w-0">
              <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md max-w-full overflow-x-auto overflow-y-hidden hide-scrollbar justify-start">
                <TabsTrigger value="active" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Active ({counts.active})
                </TabsTrigger>
                <TabsTrigger value="pending" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Onboarding ({counts.pending})
                </TabsTrigger>
                <TabsTrigger value="moving_out" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Moving Out ({counts.moving_out})
                </TabsTrigger>
                <TabsTrigger value="past" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Past ({counts.past})
                </TabsTrigger>
                <TabsTrigger value="all" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  All ({counts.all})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2 w-full 2xl:w-auto min-w-0">
              <div className="relative flex-1 min-w-[200px] sm:flex-initial sm:w-60">
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <Input
                  placeholder="Search name, email, phone, property..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
                />
              </div>

              <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                <SelectTrigger className="w-[calc(50%-4px)] sm:w-[155px] h-8 text-xs bg-white border-zinc-200/80">
                  <SelectValue placeholder="All Properties" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Properties</SelectItem>
                  {availableProperties.map((prop) => (
                    <SelectItem key={prop} value={prop}>
                      {prop}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[calc(50%-4px)] sm:w-[135px] h-8 text-xs bg-white border-zinc-200/80">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Pending_Verification">Pending Verification</SelectItem>
                  <SelectItem value="Awaiting_Admin_Approval">Awaiting Approval</SelectItem>
                  <SelectItem value="Expired">Expired</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              {(searchQuery || propertyFilter !== "all" || statusFilter !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setPropertyFilter("all");
                    setStatusFilter("all");
                  }}
                  className="h-8 px-2 text-xs text-zinc-500 hover:text-zinc-900"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* TABLE */}
          <Table>
            <TableHeader className="bg-zinc-50/60">
              <TableRow className="border-zinc-200/70 hover:bg-transparent">
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Tenant</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Property / Unit</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Lease Term &amp; Rent</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Verification</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((tenant) => (
                <TableRow
                  key={tenant.id}
                  className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
                  onClick={() => setSelectedTenantId(tenant.id)}
                >
                  <TableCell className="py-3 align-middle">
                    <div className="flex items-center gap-3">
                      <Avatar
                        className={`h-8 w-8 border border-zinc-200/70 ${
                          tenant.user.accountStatus !== "Active" ? "opacity-50 grayscale" : ""
                        }`}
                      >
                        <AvatarImage src={tenant.user.profilePicture} />
                        <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                          {tenant.user.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-semibold truncate ${
                              tenant.user.accountStatus === "Suspended"
                                ? "text-zinc-400 line-through"
                                : "text-zinc-900"
                            }`}
                          >
                            {tenant.user.name}
                          </span>
                          {tenant.user.accountStatus === "Suspended" && (
                            <span className="text-[10px] font-medium text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                              Suspended
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {tenant.user.phone || tenant.user.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <p className="text-xs font-medium text-zinc-900 leading-tight">
                      {tenant.lease.propertyName}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{tenant.lease.unitNumber}</p>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <p className="text-xs font-semibold text-zinc-900 tabular-nums">
                      {formatCurrency(tenant.lease.totalRentAmount)}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {formatDate(tenant.lease.startDate)} – {formatDate(tenant.lease.endDate)}
                    </p>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          tenant.checklist.depositPaid ? "text-emerald-700 font-medium" : "text-zinc-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            tenant.checklist.depositPaid ? "bg-emerald-500" : "bg-zinc-300"
                          }`}
                        />
                        Paid
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          tenant.checklist.ghanaCardVerified === "Verified"
                            ? "text-emerald-700 font-medium"
                            : "text-zinc-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            tenant.checklist.ghanaCardVerified === "Verified"
                              ? "bg-emerald-500"
                              : "bg-zinc-300"
                          }`}
                        />
                        ID
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          tenant.checklist.leaseSigned === "Signed"
                            ? "text-emerald-700 font-medium"
                            : "text-zinc-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            tenant.checklist.leaseSigned === "Signed" ? "bg-emerald-500" : "bg-zinc-300"
                          }`}
                        />
                        Lease
                      </span>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getLeaseBadgeStyle(
                          tenant.status
                        )}`}
                      >
                        {tenant.status.replace(/_/g, " ")}
                      </Badge>
                      {tenant.lease.intentToVacate && (
                        <Badge
                          variant="outline"
                          className="px-2 py-0 rounded text-[10px] font-medium h-5 bg-amber-50 text-amber-700 border-amber-200/70"
                        >
                          Moving Out
                        </Badge>
                      )}
                    </div>
                    {tenant.status === "Cancelled" && tenant.lease.rejectionReason && (
                      <p
                        className="text-[11px] text-zinc-500 mt-1 truncate max-w-[190px]"
                        title={tenant.lease.rejectionReason}
                      >
                        {tenant.lease.rejectionReason}
                      </p>
                    )}
                  </TableCell>

                  <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      {tenant.pipelineStage === "pending" ? (
                        <Button
                          size="sm"
                          onClick={() => router.push(`/admin/manage/tenants/${tenant.id}/onboarding`)}
                          className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md"
                        >
                          Onboard
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedTenantId(tenant.id)}
                          className="h-7 px-2.5 text-[11px] font-medium border-zinc-200/80 text-zinc-700 hover:bg-zinc-50 rounded-md"
                        >
                          Inspect
                        </Button>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-zinc-400 hover:text-zinc-900 rounded-md"
                          >
                            <HugeiconsIcon icon={MoreHorizontalIcon} size={15} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44 text-xs">
                          <DropdownMenuItem
                            onClick={() => setSelectedTenantId(tenant.id)}
                            className="cursor-pointer"
                          >
                            Quick Inspector
                          </DropdownMenuItem>
                          {tenant.pipelineStage === "pending" ? (
                            <DropdownMenuItem
                              onClick={() => router.push(`/admin/manage/tenants/${tenant.id}/onboarding`)}
                              className="cursor-pointer"
                            >
                              Open Onboarding Review
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() => router.push(`/admin/manage/tenants/${tenant.id}/edit`)}
                              className="cursor-pointer"
                            >
                              Edit Tenant Details
                            </DropdownMenuItem>
                          )}
                          {tenant.pipelineStage === "active" && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={(e) => {
                                  setSelectedTenantId(tenant.id);
                                  requestAction(
                                    tenant.user.accountStatus === "Active" ? "suspend" : "restore",
                                    e as any
                                  );
                                }}
                                className={`cursor-pointer ${
                                  tenant.user.accountStatus === "Active"
                                    ? "text-rose-600 focus:text-rose-700"
                                    : "text-zinc-900"
                                }`}
                              >
                                {tenant.user.accountStatus === "Active"
                                  ? "Suspend Account"
                                  : "Restore Account"}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}

              {filteredData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-zinc-500 text-xs">
                    No tenants match the current filter.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* RIGHT-HAND INSPECTOR DRAWER */}
      <Sheet open={!!selectedTenant} onOpenChange={(open) => !open && setSelectedTenantId(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedTenant && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-3">
                <div className="flex items-start justify-between gap-3 pr-6">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-10 w-10 border border-zinc-200 shrink-0">
                      <AvatarImage src={selectedTenant.user.profilePicture} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                        {selectedTenant.user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <SheetTitle className="text-base font-semibold text-zinc-900 truncate">
                          {selectedTenant.user.name}
                        </SheetTitle>
                        <Badge
                          variant="outline"
                          className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getLeaseBadgeStyle(
                            selectedTenant.status
                          )}`}
                        >
                          {selectedTenant.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <SheetDescription className="text-xs text-zinc-500 truncate mt-0.5">
                        {selectedTenant.user.email} · {selectedTenant.user.phone}
                      </SheetDescription>
                    </div>
                  </div>
                </div>

                {selectedTenant.pipelineStage === "pending" && (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-amber-50/80 border border-amber-200/80">
                    <p className="text-xs text-amber-900">
                      Pending verification &amp; onboarding approval.
                    </p>
                    <Button
                      size="sm"
                      onClick={() => router.push(`/admin/manage/tenants/${selectedTenant.id}/onboarding`)}
                      className="h-7 px-3 text-xs bg-zinc-900 hover:bg-zinc-800 text-white shrink-0"
                    >
                      Open Onboarding
                    </Button>
                  </div>
                )}

                {selectedTenant.user.accountStatus !== "Active" && (
                  <div className="p-2.5 rounded-md flex items-center gap-2 text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200/70">
                    <HugeiconsIcon icon={Cancel01Icon} size={14} />
                    Account suspended. Account access has been restricted.
                  </div>
                )}

                {selectedTenant.status === "Cancelled" && selectedTenant.lease.rejectionReason && (
                  <div className="p-2.5 rounded-md bg-zinc-100 border border-zinc-200/80 text-xs text-zinc-700">
                    <span className="font-semibold text-zinc-900">Rejection / Cancellation Reason: </span>
                    {selectedTenant.lease.rejectionReason}
                  </div>
                )}
              </SheetHeader>

              <Tabs
                value={drawerTab}
                onValueChange={(v) => setDrawerTab(v as any)}
                className="flex-1 flex flex-col min-h-0"
              >
                <div className="px-6 pt-3 border-b border-zinc-200/70 bg-white">
                  <TabsList className="h-8 bg-zinc-100/70 p-0.5 rounded-md w-full grid grid-cols-4">
                    <TabsTrigger value="overview" className="text-xs h-7 rounded-sm">
                      Overview
                    </TabsTrigger>
                    <TabsTrigger value="documents" className="text-xs h-7 rounded-sm">
                      Documents
                    </TabsTrigger>
                    <TabsTrigger value="access" className="text-xs h-7 rounded-sm">
                      Door Access
                    </TabsTrigger>
                    <TabsTrigger value="payments" className="text-xs h-7 rounded-sm">
                      Payments
                    </TabsTrigger>
                  </TabsList>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  {/* OVERVIEW TAB */}
                  <TabsContent value="overview" className="mt-0 space-y-5">
                    {selectedTenant.lease.intentToVacate && selectedTenant.status === "Active" && (
                      <div className="p-4 rounded-lg border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                            <HugeiconsIcon icon={Alert01Icon} size={15} />
                            Move-Out Scheduled
                          </p>
                          <p className="text-xs text-amber-800 mt-0.5">
                            Requested date:{" "}
                            <strong>
                              {selectedTenant.lease.moveOutDate
                                ? formatDate(selectedTenant.lease.moveOutDate)
                                : "N/A"}
                            </strong>
                          </p>
                          {selectedTenant.lease.vacateReason && (
                            <p className="text-[11px] text-amber-700 mt-0.5 italic">
                              {selectedTenant.lease.vacateReason}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          onClick={() => requestAction("processMoveOut")}
                          className="h-8 px-3 text-xs bg-rose-600 hover:bg-rose-700 text-white shrink-0"
                        >
                          Process Move-Out
                        </Button>
                      </div>
                    )}

                    {selectedTenant.lease.intentToVacate && selectedTenant.status === "Expired" && (
                      <div className="p-3.5 rounded-lg border border-zinc-200/80 bg-zinc-50 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">
                            Move-Out Completed
                          </p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            This stay has ended and room access has been revoked.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="rounded-lg border border-zinc-200/80 overflow-hidden bg-white">
                      <div className="p-4 bg-zinc-50/60 flex items-center gap-3 border-b border-zinc-200/70">
                        <div className="h-11 w-11 shrink-0 bg-white rounded-md overflow-hidden border border-zinc-200/80 flex items-center justify-center">
                          {selectedTenant.lease.propertyImage ? (
                            <img
                              src={selectedTenant.lease.propertyImage}
                              alt="Property"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <HugeiconsIcon icon={Building03Icon} size={16} className="text-zinc-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-zinc-900 truncate">
                            {selectedTenant.lease.propertyName}
                          </h4>
                          <p className="text-xs text-zinc-500 truncate">
                            {selectedTenant.lease.location} · {selectedTenant.lease.unitNumber}
                          </p>
                        </div>
                      </div>

                      <dl className="grid grid-cols-2 gap-4 p-4 text-xs">
                        <div>
                          <dt className="text-zinc-500">Lease Start</dt>
                          <dd className="font-medium text-zinc-900 mt-0.5">
                            {formatDate(selectedTenant.lease.startDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-zinc-500">Lease End</dt>
                          <dd className="font-medium text-zinc-900 mt-0.5">
                            {formatDate(selectedTenant.lease.endDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-zinc-500">Total Rent</dt>
                          <dd className="font-semibold text-zinc-900 tabular-nums mt-0.5">
                            {formatCurrency(selectedTenant.lease.totalRentAmount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-zinc-500">Door PIN</dt>
                          <dd className="font-mono font-semibold tracking-widest text-zinc-900 mt-0.5">
                            {selectedTenant.smartLockPin || "N/A"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-200/70">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          router.push(
                            `/admin/manage/tenants/${selectedTenant.id}/${
                              selectedTenant.pipelineStage === "pending" ? "onboarding" : "edit"
                            }`
                          )
                        }
                        className="h-8 text-xs"
                      >
                        {selectedTenant.pipelineStage === "pending"
                          ? "Open Onboarding Review"
                          : "Edit Details"}
                      </Button>

                      {selectedTenant.pipelineStage === "active" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) =>
                            requestAction(
                              selectedTenant.user.accountStatus === "Active" ? "suspend" : "restore",
                              e
                            )
                          }
                          className={`h-8 text-xs ${
                            selectedTenant.user.accountStatus === "Active"
                              ? "text-rose-600 border-rose-200 hover:bg-rose-50"
                              : "text-zinc-900"
                          }`}
                        >
                          {selectedTenant.user.accountStatus === "Active"
                            ? "Suspend Account"
                            : "Restore Account"}
                        </Button>
                      )}
                    </div>
                  </TabsContent>

                  {/* DOCUMENTS TAB */}
                  <TabsContent value="documents" className="mt-0 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-lg border border-zinc-200/80 bg-white">
                        <p className="text-[11px] font-medium text-zinc-500 mb-2">Security Photo</p>
                        {selectedTenant.user.securityPhotoUrl ? (
                          <div
                            className="h-40 w-full bg-zinc-50 rounded-md border border-zinc-200/70 overflow-hidden cursor-pointer hover:opacity-90"
                            onClick={() => setExpandedImage(selectedTenant.user.securityPhotoUrl)}
                          >
                            <img
                              src={selectedTenant.user.securityPhotoUrl}
                              alt="Security Portrait"
                              className="w-full h-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="h-40 w-full flex flex-col items-center justify-center bg-zinc-50 rounded-md border border-dashed border-zinc-200">
                            <HugeiconsIcon icon={Alert01Icon} size={18} className="text-zinc-400 mb-1.5" />
                            <p className="text-[11px] text-zinc-500">Not Uploaded</p>
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 rounded-lg border border-zinc-200/80 bg-white flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-[11px] font-medium text-zinc-500">National ID (Ghana Card)</p>
                            <Badge
                              variant="outline"
                              className={`text-[10px] px-1.5 py-0 ${
                                selectedTenant.user.ghanaCardNumber &&
                                selectedTenant.user.ghanaCardNumber !== "Not Provided"
                                  ? "text-emerald-700 bg-emerald-50 border-emerald-200/70"
                                  : "text-amber-700 bg-amber-50 border-amber-200/70"
                              }`}
                            >
                              {selectedTenant.user.ghanaCardNumber &&
                              selectedTenant.user.ghanaCardNumber !== "Not Provided"
                                ? "Inspected"
                                : "Missing"}
                            </Badge>
                          </div>
                          <div className="p-3 bg-zinc-50 rounded-md border border-zinc-200/70">
                            <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">
                              ID Number
                            </span>
                            <p className="font-mono text-sm font-semibold text-zinc-900 mt-0.5">
                              {selectedTenant.user.ghanaCardNumber || "Not Provided"}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs mt-3"
                          onClick={() =>
                            router.push(
                              `/admin/manage/tenants/${selectedTenant.id}/${
                                selectedTenant.pipelineStage === "pending" ? "onboarding" : "edit"
                              }`
                            )
                          }
                        >
                          Update Identity Details
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-lg border border-zinc-200/80 bg-white">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-zinc-50 rounded-md border border-zinc-200/80 flex items-center justify-center">
                          <HugeiconsIcon icon={FileDownloadIcon} size={16} className="text-zinc-500" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">Tenancy Agreement</p>
                          <p className="text-[11px] text-zinc-500">
                            {selectedTenant.checklist.leaseSigned === "Signed"
                              ? "Signed electronically by tenant"
                              : "Awaiting tenant signature"}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsViewingDocument(true)}
                        disabled={selectedTenant.checklist.leaseSigned !== "Signed"}
                        className="h-8 text-xs"
                      >
                        View Agreement
                      </Button>
                    </div>
                  </TabsContent>

                  {/* DOOR ACCESS TAB */}
                  <TabsContent value="access" className="mt-0 space-y-4">
                    {selectedTenant.smartLock ? (
                      <>
                        <div className="p-4 rounded-lg border border-zinc-200/80 bg-white space-y-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-[11px] font-medium text-zinc-500">Lock Status</p>
                              <div className="flex items-center gap-2 text-xs font-medium text-zinc-800 mt-1">
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    selectedTenant.smartLock.online ? "bg-emerald-500" : "bg-rose-500"
                                  }`}
                                />
                                <span>{selectedTenant.smartLock.online ? "Online" : "Offline"}</span>
                                <span className="text-zinc-300">·</span>
                                <span
                                  className={`capitalize ${
                                    selectedTenant.smartLock.batteryLevel === "low"
                                      ? "text-rose-600 font-semibold"
                                      : ""
                                  }`}
                                >
                                  {selectedTenant.smartLock.batteryLevel} Battery
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] font-medium text-zinc-500">Door PIN</p>
                              <p className="font-mono text-base font-semibold tracking-widest text-zinc-900 mt-0.5">
                                {selectedTenant.smartLockPin || "N/A"}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-100">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleInlineRemoteUnlock(selectedTenant.smartLock!.tuyaDeviceId)
                              }
                              disabled={
                                !selectedTenant.smartLock.online ||
                                isPending ||
                                unlockCountdown !== null
                              }
                              className="h-8 text-xs"
                            >
                              <HugeiconsIcon icon={Key01Icon} size={13} className="mr-1.5" />
                              {unlockCountdown !== null
                                ? `Unlocked (${unlockCountdown}s)`
                                : "Unlock Door"}
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => requestAction("vendorPin")}
                              disabled={!selectedTenant.smartLock.online}
                              className="h-8 text-xs"
                            >
                              <HugeiconsIcon icon={Clock01Icon} size={13} className="mr-1.5" />
                              Temp PIN
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => requestAction("resetPin")}
                              disabled={!selectedTenant.smartLock.online}
                              className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                            >
                              <HugeiconsIcon icon={Shield02Icon} size={13} className="mr-1.5" />
                              Reset PIN
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="text-[11px] font-medium text-zinc-500">
                            Active Temporary PINs
                          </p>
                          {selectedTenant.smartLock.activeTempPins &&
                          selectedTenant.smartLock.activeTempPins.length > 0 ? (
                            selectedTenant.smartLock.activeTempPins.map((pin, i) => (
                              <div
                                key={i}
                                className="flex justify-between items-center p-3 bg-white border border-zinc-200/80 rounded-lg"
                              >
                                <div>
                                  <p className="text-xs font-medium text-zinc-900">{pin.name}</p>
                                  <p className="text-[11px] text-zinc-500">
                                    Expires {new Date(pin.expiresAt).toLocaleString()}
                                  </p>
                                </div>
                                <div className="flex gap-3 items-center">
                                  <code className="text-xs bg-zinc-100 font-mono px-2 py-0.5 rounded text-zinc-700">
                                    {pin.pinMasked}
                                  </code>
                                  <button
                                    className="text-xs font-medium text-rose-600 hover:underline"
                                    onClick={() => {
                                      setPinToRevoke({ pinId: pin.pinId, name: pin.name });
                                      setConfirmAction("revokePin");
                                    }}
                                  >
                                    Revoke
                                  </button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-zinc-500 py-6 text-center border border-dashed border-zinc-200 rounded-lg">
                              No active temporary PINs.
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="py-10 text-center border border-dashed border-zinc-200 rounded-lg">
                        <p className="text-xs text-zinc-500">
                          No electronic door lock is assigned to this unit.
                        </p>
                      </div>
                    )}
                  </TabsContent>

                  {/* PAYMENTS TAB */}
                  <TabsContent value="payments" className="mt-0 space-y-2">
                    {selectedTenant.transactions.length > 0 ? (
                      selectedTenant.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between p-3 rounded-lg border border-zinc-200/80 bg-white"
                        >
                          <div>
                            <p className="text-xs font-medium text-zinc-900 capitalize">
                              {tx.purpose.replace(/_/g, " ")}
                            </p>
                            <p className="text-[11px] text-zinc-500">{tx.date}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-semibold text-zinc-900 tabular-nums">
                              {formatCurrency(tx.amount)}
                            </p>
                            <span
                              className={`text-[10px] font-medium ${
                                tx.status === "Success"
                                  ? "text-emerald-600"
                                  : tx.status === "Failed"
                                    ? "text-rose-600"
                                    : "text-amber-600"
                              }`}
                            >
                              {tx.status.replace(/_/g, " ")}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-zinc-200 rounded-lg">
                        No transactions recorded yet.
                      </p>
                    )}
                  </TabsContent>
                </div>
              </Tabs>
            </>
          )}
        </SheetContent>
      </Sheet>

      <DocumentViewer imageUrl={expandedImage} onClose={() => setExpandedImage(null)} />

      {/* ACTION CONFIRMATION DIALOG */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmAction(null);
            setVendorPinName("");
            setVendorPinHours(2);
          }
        }}
      >
        <AlertDialogContent>
          {confirmAction && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="text-base font-semibold text-zinc-900">
                  {dialogContent[confirmAction].title}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-xs text-zinc-500 leading-relaxed">
                  {dialogContent[confirmAction].description}
                </AlertDialogDescription>
              </AlertDialogHeader>

              {confirmAction === "vendorPin" && (
                <div className="mt-3 space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="vendorPinName" className="text-xs font-medium text-zinc-700">
                      Name / Purpose <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      id="vendorPinName"
                      value={vendorPinName}
                      onChange={(e) => setVendorPinName(e.target.value)}
                      placeholder="e.g. Cleaner, Plumber"
                      className="h-9 text-xs"
                      autoFocus
                      disabled={isPending}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && vendorPinName.trim() && !isPending) {
                          executeConfirmedAction(e as any);
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="vendorPinHours" className="text-xs font-medium text-zinc-700">
                      Duration Valid
                    </Label>
                    <Select
                      value={vendorPinHours.toString()}
                      onValueChange={(v) => setVendorPinHours(Number(v))}
                      disabled={isPending}
                    >
                      <SelectTrigger id="vendorPinHours" className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Hour</SelectItem>
                        <SelectItem value="2">2 Hours (Default)</SelectItem>
                        <SelectItem value="4">4 Hours</SelectItem>
                        <SelectItem value="8">8 Hours</SelectItem>
                        <SelectItem value="12">12 Hours</SelectItem>
                        <SelectItem value="24">24 Hours (1 Day)</SelectItem>
                        <SelectItem value="48">48 Hours (2 Days)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {confirmAction === "verifyAndOnboard" && (
                <div className="mt-3 space-y-3">
                  <div className="p-3 rounded-lg border border-zinc-200/80 bg-zinc-50/70 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Booking Reference</span>
                      <span className="font-mono font-medium text-zinc-900">
                        {selectedTenant?.pendingPayment?.reference || "Pending"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-500">Expected Total Rent</span>
                      <span className="font-semibold text-zinc-900 tabular-nums">
                        {formatCurrency(selectedTenant?.lease.totalRentAmount || 0)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="dialogConfirmedAmount" className="text-xs font-medium text-zinc-700">
                      Confirmed Amount Received (GHS)
                    </Label>
                    <Input
                      id="dialogConfirmedAmount"
                      type="number"
                      step="0.01"
                      min="1"
                      value={confirmedAmountPaid}
                      onChange={(e) =>
                        setConfirmedAmountPaid(e.target.value === "" ? "" : Number(e.target.value))
                      }
                      className="h-9 text-xs font-mono"
                      disabled={isPending}
                    />
                  </div>
                </div>
              )}

              {confirmAction === "verifyAndOnboard" && selectedTenant?.user.kycStatus === "Verified" && (
                <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200/70 rounded-lg flex items-start gap-2.5">
                  <HugeiconsIcon icon={CheckmarkBadge01Icon} className="text-emerald-600 shrink-0" size={18} />
                  <p className="text-xs text-emerald-800">
                    Verified repeat tenant — Ghana Card already on file.
                  </p>
                </div>
              )}

              <AlertDialogFooter className="mt-4 gap-2 sm:gap-0">
                <AlertDialogCancel disabled={isPending} className="h-8 text-xs">
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  onClick={executeConfirmedAction}
                  disabled={isPending || (confirmAction === "vendorPin" && !vendorPinName.trim())}
                  className={`h-8 text-xs ${dialogContent[confirmAction].confirmClass}`}
                >
                  {isPending ? (
                    <>
                      <HugeiconsIcon icon={Loading03Icon} className="animate-spin mr-1.5" size={13} />
                      Processing...
                    </>
                  ) : (
                    dialogContent[confirmAction].confirmText
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!newPinResult} onOpenChange={(open) => !open && setNewPinResult(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-zinc-900">
              Temporary PIN Generated
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-zinc-500">
              Access code for <strong className="text-zinc-900">{newPinResult?.name}</strong>:
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-5 my-3 text-center">
            <p className="font-mono text-3xl font-bold tracking-[0.2em] text-zinc-900">
              {newPinResult?.pin}
            </p>
          </div>
          <p className="text-xs text-rose-600 text-center">
            Copy this code now — for security, the full PIN will not be shown again.
          </p>
          <AlertDialogFooter>
            <AlertDialogAction
              onClick={() => setNewPinResult(null)}
              className="w-full h-9 text-xs bg-zinc-900 text-white hover:bg-zinc-800"
            >
              Done
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
