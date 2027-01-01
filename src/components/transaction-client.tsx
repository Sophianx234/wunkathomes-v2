"use client";

import React, { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { confirmManualRenewalAction } from "@/actions/admin/tenant.action";
import {
  MoreHorizontalIcon,
  Search01Icon,
  ArrowUpRight01Icon,
  UniversityIcon,
  SmartPhone01Icon,
  LinkSquare01Icon,
  BedSingle01Icon,
  Bathtub01Icon,
  Maximize01Icon,
  CreditCardIcon,
  Clock01Icon,
  Building03Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import TransactionReceipt from "./transaction-reciept";
import { formatCurrency } from "./transactions-client";

export interface TransactionRecord {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  paymentPurpose: string;
  channel: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
  user: {
    name: string;
    email: string;
    profilePicture: string;
  };
  leaseId: string | null;
  listing: {
    id: string;
    slug: string;
    title: string;
    price: number;
    image: string;
    features: { bedrooms: number; bathrooms: number; sizeSqm: number };
    property: { propertyType: string; location: string; propertyName?: string };
  };
}

type TxTab = "all" | "success" | "pending" | "refunds" | "failed";

const formatDate = (dateString: string) => {
  const d = new Date(dateString);
  return `${d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}, ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
};

const getPurposeBadge = (purpose: string) => {
  const styles: Record<string, string> = {
    Booking_Deposit: "text-zinc-700 bg-zinc-100 border border-zinc-200/80",
    Upfront_Rent: "text-zinc-900 bg-zinc-100 border border-zinc-300/80",
    Rent_Balance: "text-zinc-700 bg-zinc-100 border border-zinc-200/80",
    Lease_Renewal: "text-blue-700 bg-blue-50 border border-blue-200/70",
    Monthly_Renewal: "text-blue-700 bg-blue-50 border border-blue-200/70",
    Purchase: "text-zinc-900 bg-zinc-100 border border-zinc-300/80",
  };
  return styles[purpose] || "text-zinc-600 bg-zinc-50 border border-zinc-200/70";
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "Success":
      return "text-emerald-700 border border-emerald-200/70 bg-emerald-50";
    case "Pending":
      return "text-amber-700 border border-amber-200/70 bg-amber-50";
    case "Refund_Pending":
      return "text-orange-700 border border-orange-200/70 bg-orange-50";
    case "Refunded":
      return "text-zinc-700 border border-zinc-200/80 bg-zinc-100";
    case "Failed":
    case "Abandoned":
      return "text-rose-700 border border-rose-200/70 bg-rose-50";
    default:
      return "text-zinc-600 border border-zinc-200/70 bg-zinc-50";
  }
};

const getChannelIcon = (channel: string) => {
  switch (channel) {
    case "card":
      return <HugeiconsIcon icon={CreditCardIcon} size={13} className="text-zinc-400" />;
    case "mobile_money":
      return <HugeiconsIcon icon={SmartPhone01Icon} size={13} className="text-zinc-400" />;
    case "bank":
      return <HugeiconsIcon icon={UniversityIcon} size={13} className="text-zinc-400" />;
    default:
      return <HugeiconsIcon icon={Clock01Icon} size={13} className="text-zinc-400" />;
  }
};

export default function TransactionsClient({
  initialTransactions,
}: {
  initialTransactions: TransactionRecord[];
}) {
  const router = useRouter();
  const [isConfirmingRenewal, startRenewalTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<TxTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [purposeFilter, setPurposeFilter] = useState("all");

  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [renewalAmountInput, setRenewalAmountInput] = useState("");
  const [isViewingReceipt, setIsViewingReceipt] = useState(false);

  const openTxInspector = (tx: TransactionRecord) => {
    setSelectedTx(tx);
    setRenewalAmountInput(tx.amount ? tx.amount.toString() : "");
  };

  const stats = useMemo(() => {
    const clearedVolume = initialTransactions
      .filter((t) => t.status === "Success")
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const pendingCount = initialTransactions.filter((t) => t.status === "Pending").length;
    const refundPendingCount = initialTransactions.filter(
      (t) => t.status === "Refund_Pending" || t.status === "Refunded"
    ).length;
    const failedCount = initialTransactions.filter(
      (t) => t.status === "Failed" || t.status === "Abandoned"
    ).length;
    const successCount = initialTransactions.filter((t) => t.status === "Success").length;

    return {
      clearedVolume,
      pendingCount,
      refundPendingCount,
      failedCount,
      successCount,
      allCount: initialTransactions.length,
    };
  }, [initialTransactions]);

  const filteredData = useMemo(() => {
    return initialTransactions.filter((tx) => {
      if (activeTab === "success" && tx.status !== "Success") return false;
      if (activeTab === "pending" && tx.status !== "Pending") return false;
      if (
        activeTab === "refunds" &&
        !["Refund_Pending", "Refunded"].includes(tx.status)
      )
        return false;
      if (activeTab === "failed" && !["Failed", "Abandoned"].includes(tx.status))
        return false;

      if (channelFilter !== "all" && tx.channel !== channelFilter) return false;
      if (purposeFilter !== "all" && tx.paymentPurpose !== purposeFilter) return false;

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          tx.reference.toLowerCase().includes(query) ||
          tx.user.name.toLowerCase().includes(query) ||
          tx.user.email.toLowerCase().includes(query) ||
          tx.listing.title.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [initialTransactions, activeTab, searchQuery, channelFilter, purposeFilter]);

  const uniqueChannels = Array.from(new Set(initialTransactions.map((t) => t.channel)));
  const uniquePurposes = Array.from(new Set(initialTransactions.map((t) => t.paymentPurpose)));

  if (isViewingReceipt && selectedTx) {
    return (
      <TransactionReceipt
        transaction={selectedTx}
        onBack={() => setIsViewingReceipt(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
              Transactions
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Track rent payments, confirm manual renewals, and monitor pending refunds.
            </p>
          </div>
          {stats.pendingCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab("pending")}
              className="h-8 text-xs font-medium border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 self-start sm:self-auto"
            >
              {stats.pendingCount} Pending Review
            </Button>
          )}
        </div>

        {/* KPI STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Cleared Volume</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
              {formatCurrency(stats.clearedVolume, "GHS")}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Pending Review</p>
            <p className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">
              {stats.pendingCount}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Refunds</p>
            <p className="text-xl font-semibold text-orange-700 tabular-nums mt-0.5">
              {stats.refundPendingCount}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Total Records</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
              {stats.allCount}
            </p>
          </div>
        </div>

        {/* TABS + FILTERS + TABLE */}
        <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
          <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TxTab)} className="w-full 2xl:w-auto min-w-0">
              <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md max-w-full overflow-x-auto overflow-y-hidden hide-scrollbar justify-start">
                <TabsTrigger value="all" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  All ({stats.allCount})
                </TabsTrigger>
                <TabsTrigger value="success" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Cleared ({stats.successCount})
                </TabsTrigger>
                <TabsTrigger value="pending" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Pending ({stats.pendingCount})
                </TabsTrigger>
                <TabsTrigger value="refunds" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Refunds ({stats.refundPendingCount})
                </TabsTrigger>
                <TabsTrigger value="failed" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm shrink-0">
                  Failed ({stats.failedCount})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full 2xl:w-auto min-w-0">
              <div className="relative w-full sm:flex-1 sm:min-w-[200px] 2xl:flex-initial 2xl:w-56">
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <Input
                  placeholder="Search reference, tenant, property..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
                />
              </div>

              <Select value={channelFilter} onValueChange={setChannelFilter}>
                <SelectTrigger className="flex-1 sm:flex-none sm:w-[135px] h-8 text-xs bg-white border-zinc-200/80 capitalize shrink-0">
                  <SelectValue placeholder="All Channels" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Channels</SelectItem>
                  {uniqueChannels.map((ch) => (
                    <SelectItem key={ch} value={ch} className="capitalize">
                      {ch.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={purposeFilter} onValueChange={setPurposeFilter}>
                <SelectTrigger className="flex-1 sm:flex-none sm:w-[145px] h-8 text-xs bg-white border-zinc-200/80 shrink-0">
                  <SelectValue placeholder="All Purposes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Purposes</SelectItem>
                  {uniquePurposes.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {(searchQuery || channelFilter !== "all" || purposeFilter !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setChannelFilter("all");
                    setPurposeFilter("all");
                  }}
                  className="h-8 px-2 text-xs text-zinc-500 hover:text-zinc-900 shrink-0"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          <Table>
            <TableHeader className="bg-zinc-50/60">
              <TableRow className="border-zinc-200/70 hover:bg-transparent">
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Reference</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Client</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Purpose</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9 hidden xl:table-cell">Channel</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Amount</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
                <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((tx) => (
                <TableRow
                  key={tx.id}
                  className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
                  onClick={() => openTxInspector(tx)}
                >
                  <TableCell className="py-3 align-middle">
                    <p className="text-xs font-mono font-medium text-zinc-900 truncate max-w-[140px]">{tx.reference}</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5 whitespace-nowrap">{formatDate(tx.createdAt)}</p>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar className="h-7 w-7 border border-zinc-200/70 shrink-0">
                        <AvatarImage src={tx.user.profilePicture} />
                        <AvatarFallback className="bg-zinc-100 text-zinc-700 text-[10px] font-medium">
                          {tx.user.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-900 truncate max-w-[145px]">
                          {tx.user.name}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate max-w-[145px]">
                          {tx.listing.title}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${getPurposeBadge(
                        tx.paymentPurpose
                      )}`}
                    >
                      {tx.paymentPurpose.replace(/_/g, " ")}
                    </span>
                    <div className="xl:hidden flex items-center gap-1 text-[11px] text-zinc-500 capitalize mt-1">
                      {getChannelIcon(tx.channel)}
                      <span>{tx.channel.replace(/_/g, " ")}</span>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 align-middle hidden xl:table-cell">
                    <div className="inline-flex items-center gap-1.5 text-xs text-zinc-600 capitalize">
                      {getChannelIcon(tx.channel)}
                      <span>{tx.channel.replace(/_/g, " ")}</span>
                    </div>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <span className="text-xs font-semibold text-zinc-900 tabular-nums">
                      {formatCurrency(tx.amount, tx.currency)}
                    </span>
                  </TableCell>

                  <TableCell className="py-3 align-middle">
                    <Badge
                      variant="outline"
                      className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                        tx.status
                      )}`}
                    >
                      {tx.status.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>

                  <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      {tx.status === "Pending" && tx.paymentPurpose === "Lease_Renewal" ? (
                        <Button
                          size="sm"
                          disabled={isConfirmingRenewal}
                          onClick={() => openTxInspector(tx)}
                          className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md"
                        >
                          Verify &amp; Renew
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openTxInspector(tx)}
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
                          <DropdownMenuItem onClick={() => openTxInspector(tx)} className="cursor-pointer">
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedTx(tx);
                              setIsViewingReceipt(true);
                            }}
                            className="cursor-pointer"
                          >
                            View Official Receipt
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))}

              {filteredData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-zinc-500 text-xs">
                    No transactions match your current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* RIGHT-HAND TRANSACTION INSPECTOR DRAWER */}
      <Sheet open={!!selectedTx && !isViewingReceipt} onOpenChange={(open) => !open && setSelectedTx(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedTx && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between gap-2 pr-6">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                        selectedTx.status
                      )}`}
                    >
                      {selectedTx.status.replace(/_/g, " ")}
                    </Badge>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${getPurposeBadge(
                        selectedTx.paymentPurpose
                      )}`}
                    >
                      {selectedTx.paymentPurpose.replace(/_/g, " ")}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">{selectedTx.reference}</span>
                </div>
                <SheetTitle className="text-2xl font-semibold text-zinc-900 tabular-nums">
                  {formatCurrency(selectedTx.amount, selectedTx.currency)}
                </SheetTitle>
                <SheetDescription className="text-xs text-zinc-500">
                  Paid by {selectedTx.user.name} ({selectedTx.user.email})
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* ASSOCIATED PROPERTY */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900">Associated Property</h3>
                    {selectedTx.listing.slug && (
                      <Link
                        href={`/admin/properties/${selectedTx.listing.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        View Asset <HugeiconsIcon icon={LinkSquare01Icon} size={12} />
                      </Link>
                    )}
                  </div>

                  <div className="rounded-lg border border-zinc-200/80 overflow-hidden bg-white">
                    <div className="p-3.5 bg-zinc-50/60 flex items-center gap-3 border-b border-zinc-200/70">
                      <div className="h-11 w-11 shrink-0 bg-white rounded-md overflow-hidden border border-zinc-200/80 flex items-center justify-center">
                        {selectedTx.listing.image ? (
                          <img
                            src={selectedTx.listing.image}
                            alt="Property"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <HugeiconsIcon icon={Building03Icon} size={16} className="text-zinc-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-zinc-900 truncate">
                          {selectedTx.listing.title}
                        </h4>
                        <p className="text-xs text-zinc-500 truncate">
                          {selectedTx.listing.property.propertyName ||
                            selectedTx.listing.property.location}
                        </p>
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-4 p-4 text-xs">
                      <div>
                        <dt className="text-zinc-500">Unit Rate</dt>
                        <dd className="font-semibold text-zinc-900 tabular-nums mt-0.5">
                          {formatCurrency(selectedTx.listing.price, selectedTx.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-zinc-500">Asset Type</dt>
                        <dd className="font-medium text-zinc-900 capitalize mt-0.5">
                          {selectedTx.listing.property.propertyType.replace("_", " ")}
                        </dd>
                      </div>
                      <div className="col-span-2 flex items-center gap-4 text-zinc-600 pt-1 border-t border-zinc-100">
                        <span className="inline-flex items-center gap-1.5">
                          <HugeiconsIcon icon={BedSingle01Icon} size={14} className="text-zinc-400" />
                          {selectedTx.listing.features.bedrooms} Bed
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <HugeiconsIcon icon={Bathtub01Icon} size={14} className="text-zinc-400" />
                          {selectedTx.listing.features.bathrooms} Bath
                        </span>
                        {selectedTx.listing.features.sizeSqm > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <HugeiconsIcon icon={Maximize01Icon} size={14} className="text-zinc-400" />
                            {selectedTx.listing.features.sizeSqm} sqm
                          </span>
                        )}
                      </div>
                    </dl>
                  </div>
                </div>

                {/* AUDIT LOG */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-zinc-900">Audit Details</h3>
                  <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
                    <dl className="divide-y divide-zinc-100 text-xs">
                      <div className="flex justify-between items-center py-2.5 px-4">
                        <dt className="text-zinc-500">Reference ID</dt>
                        <dd className="text-zinc-900 font-mono font-medium">{selectedTx.reference}</dd>
                      </div>
                      <div className="flex justify-between items-center py-2.5 px-4">
                        <dt className="text-zinc-500">Created At</dt>
                        <dd className="text-zinc-900 tabular-nums">{formatDate(selectedTx.createdAt)}</dd>
                      </div>
                      {selectedTx.paidAt && (
                        <div className="flex justify-between items-center py-2.5 px-4">
                          <dt className="text-zinc-500">Cleared At</dt>
                          <dd className="text-emerald-700 font-medium tabular-nums">
                            {formatDate(selectedTx.paidAt)}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-2.5 px-4">
                        <dt className="text-zinc-500">Payment Channel</dt>
                        <dd className="text-zinc-900 capitalize inline-flex items-center gap-1.5 font-medium">
                          {getChannelIcon(selectedTx.channel)}
                          {selectedTx.channel.replace(/_/g, " ")}
                        </dd>
                      </div>
                      {selectedTx.leaseId && (
                        <div className="flex justify-between items-center py-2.5 px-4 bg-zinc-50/50">
                          <dt className="text-zinc-500">Lease Reference</dt>
                          <dd className="font-mono text-zinc-900 uppercase">
                            {selectedTx.leaseId.slice(-8)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-zinc-200/80 bg-zinc-50/50 space-y-3">
                {selectedTx.status === "Pending" && selectedTx.paymentPurpose === "Lease_Renewal" && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600 block">
                      Confirmed Amount Paid (GHS)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      step="0.01"
                      value={renewalAmountInput}
                      onChange={(e) => setRenewalAmountInput(e.target.value)}
                      placeholder="Enter amount received"
                      className="h-8 text-xs bg-white border-zinc-200/80 shadow-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsViewingReceipt(true)}
                    className="h-8 text-xs flex-1"
                  >
                    View Official Receipt
                    <HugeiconsIcon icon={ArrowUpRight01Icon} size={13} className="ml-1.5 text-zinc-400" />
                  </Button>

                  {selectedTx.status === "Pending" && selectedTx.paymentPurpose === "Lease_Renewal" && (
                    <Button
                      size="sm"
                      disabled={isConfirmingRenewal}
                      onClick={() => {
                        const parsedAmount = parseFloat(renewalAmountInput);
                        if (isNaN(parsedAmount) || parsedAmount <= 0) {
                          toast.error("Please enter a valid payment amount.");
                          return;
                        }
                        startRenewalTransition(async () => {
                          const res = await confirmManualRenewalAction(selectedTx.id, parsedAmount);
                          if (res.success) {
                            toast.success(res.message || "Lease renewal confirmed.");
                            setSelectedTx(null);
                            router.refresh();
                          } else {
                            toast.error(res.error || "Failed to confirm renewal.");
                          }
                        });
                      }}
                      className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white flex-1"
                    >
                      {isConfirmingRenewal ? "Confirming..." : "Confirm & Restore Access"}
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
