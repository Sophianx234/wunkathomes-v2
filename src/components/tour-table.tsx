"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import Link from "next/link";
import {
  MoreHorizontalIcon,
  Calendar01Icon,
  Clock01Icon,
  BedSingle01Icon,
  Bathtub01Icon,
  Maximize01Icon,
  Search01Icon,
  Loading03Icon,
  Building03Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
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
import { toast } from "sonner";
import { updateTourAction } from "@/actions/user/tour.action";
import { formatCurrency } from "./transactions-client";

type TourStatus =
  | "Pending_Time"
  | "Confirmed"
  | "Completed"
  | "No_Show"
  | "Converted";

type TourTab = "active" | "pending" | "confirmed" | "history" | "all";

export interface TourRecord {
  id: string;
  phoneNumber: string;
  scheduledDate: string;
  confirmedTime?: string;
  status: TourStatus;
  notes: string;
  listing: {
    id: string;
    slug: string;
    title: string;
    price: number;
    property: { propertyType: string; location: string; propertyName?: string };
    features: { bedrooms: number; bathrooms: number; sizeSqm: number };
    image: string;
  };
}

const formatRelativeDate = (dateString: string) => {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const formattedDate = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  if (date.toDateString() === today.toDateString()) return `Today, ${formattedDate}`;
  if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow, ${formattedDate}`;
  return formattedDate;
};

const formatTime = (dateString: string) => {
  return new Date(dateString).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const getStatusBadge = (status: TourStatus) => {
  const styles: Record<TourStatus, string> = {
    Pending_Time: "bg-amber-50 text-amber-700 border border-amber-200/70",
    Confirmed: "bg-blue-50 text-blue-700 border border-blue-200/70",
    Completed: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
    No_Show: "bg-rose-50 text-rose-700 border border-rose-200/70",
    Converted: "bg-zinc-900 text-white border border-zinc-900",
  };
  return styles[status] || "bg-zinc-100 text-zinc-600 border-zinc-200";
};

const getStatusLabel = (status: TourStatus) => {
  if (status === "Pending_Time") return "Pending";
  return status.replace("_", " ");
};

function AdminNotesEditor({
  initialNotes,
  onSave,
  isPending,
}: {
  initialNotes: string;
  onSave: (notes: string) => void;
  isPending: boolean;
}) {
  const [notes, setNotes] = useState(initialNotes);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  return (
    <div className="space-y-2.5">
      <label className="text-xs font-medium text-zinc-700 block">Admin Notes</label>
      <Textarea
        placeholder="Log feedback, negotiation details, or client requests..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="text-xs min-h-[110px] resize-none bg-white border-zinc-200"
      />
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={isPending}
          onClick={() => onSave(notes)}
          className="h-8 text-xs bg-zinc-900 text-white hover:bg-zinc-800"
        >
          {isPending ? "Saving..." : "Save Notes"}
        </Button>
      </div>
    </div>
  );
}

export default function TourTable({ initialTours }: { initialTours: TourRecord[] }) {
  const [tours, setTours] = useState<TourRecord[]>(initialTours);

  useEffect(() => {
    setTours(initialTours);
  }, [initialTours]);

  const [activeTab, setActiveTab] = useState<TourTab>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | TourStatus>("all");

  const [selectedTour, setSelectedTour] = useState<TourRecord | null>(null);
  const [sheetStatus, setSheetStatus] = useState<TourStatus>("Pending_Time");
  const [isPending, startTransition] = useTransition();
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    tour: TourRecord;
    status: TourStatus;
  } | null>(null);

  useEffect(() => {
    setStatusFilter("all");
  }, [activeTab]);

  const handleOpenSheet = (tour: TourRecord) => {
    setSelectedTour(tour);
    setSheetStatus(tour.status);
  };

  const requestStatusChange = (tour: TourRecord, newStatus: TourStatus) => {
    if (newStatus === tour.status) return;
    setPendingStatusChange({ tour, status: newStatus });
  };

  const confirmStatusChange = () => {
    if (!pendingStatusChange) return;
    const { tour, status: newStatus } = pendingStatusChange;

    startTransition(async () => {
      const res = await updateTourAction(tour.id, { status: newStatus });
      if (res.success) {
        toast.success("Tour status updated.");
        setTours((prev) =>
          prev.map((t) => (t.id === tour.id ? { ...t, status: newStatus } : t))
        );
        if (selectedTour?.id === tour.id) {
          setSelectedTour({ ...tour, status: newStatus });
          setSheetStatus(newStatus);
        }
      } else {
        toast.error("Failed to update status.");
        if (selectedTour?.id === tour.id) {
          setSheetStatus(tour.status);
        }
      }
      setPendingStatusChange(null);
    });
  };

  const handleSaveNotes = (newNotes: string) => {
    if (!selectedTour) return;
    startTransition(async () => {
      const res = await updateTourAction(selectedTour.id, { notes: newNotes });
      if (res.success) {
        toast.success("Notes saved.");
        setTours((prev) =>
          prev.map((t) => (t.id === selectedTour.id ? { ...t, notes: newNotes } : t))
        );
        setSelectedTour({ ...selectedTour, notes: newNotes });
      } else {
        toast.error("Failed to save notes.");
      }
    });
  };

  const counts = useMemo(() => {
    return {
      active: tours.filter((t) => ["Pending_Time", "Confirmed"].includes(t.status)).length,
      pending: tours.filter((t) => t.status === "Pending_Time").length,
      confirmed: tours.filter((t) => t.status === "Confirmed").length,
      history: tours.filter((t) => ["Completed", "No_Show", "Converted"].includes(t.status))
        .length,
      converted: tours.filter((t) => t.status === "Converted").length,
      all: tours.length,
    };
  }, [tours]);

  const filteredData = useMemo(() => {
    return tours.filter((tour) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "active"
            ? ["Pending_Time", "Confirmed"].includes(tour.status)
            : activeTab === "pending"
              ? tour.status === "Pending_Time"
              : activeTab === "confirmed"
                ? tour.status === "Confirmed"
                : ["Completed", "No_Show", "Converted"].includes(tour.status);

      const matchesStatus = statusFilter === "all" || tour.status === statusFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        tour.phoneNumber.toLowerCase().includes(q) ||
        tour.listing.property.location.toLowerCase().includes(q) ||
        tour.listing.title.toLowerCase().includes(q);

      return matchesTab && matchesStatus && matchesSearch;
    });
  }, [tours, activeTab, searchQuery, statusFilter]);

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
            Property Tours
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Confirm viewing requests, track attendance, and convert leads into tenants.
          </p>
        </div>
        {counts.pending > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab("pending")}
            className="h-8 text-xs font-medium border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 self-start sm:self-auto"
          >
            {counts.pending} Pending Confirmation
          </Button>
        )}
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Upcoming Tours</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">{counts.active}</p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Pending Confirmation</p>
          <p className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">{counts.pending}</p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Confirmed</p>
          <p className="text-xl font-semibold text-blue-700 tabular-nums mt-0.5">{counts.confirmed}</p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Converted</p>
          <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">{counts.converted}</p>
        </div>
      </div>

      {/* TABS + SEARCH + TABLE */}
      <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TourTab)}>
            <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md">
              <TabsTrigger value="active" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Upcoming ({counts.active})
              </TabsTrigger>
              <TabsTrigger value="pending" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Pending ({counts.pending})
              </TabsTrigger>
              <TabsTrigger value="confirmed" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Confirmed ({counts.confirmed})
              </TabsTrigger>
              <TabsTrigger value="history" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                History ({counts.history})
              </TabsTrigger>
              <TabsTrigger value="all" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                All ({counts.all})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <HugeiconsIcon
                icon={Search01Icon}
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <Input
                placeholder="Search phone, property, or area..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(val) => setStatusFilter(val as "all" | TourStatus)}
            >
              <SelectTrigger className="w-full sm:w-[140px] h-8 text-xs bg-white border-zinc-200/80">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Pending_Time">Pending</SelectItem>
                <SelectItem value="Confirmed">Confirmed</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
                <SelectItem value="No_Show">No Show</SelectItem>
                <SelectItem value="Converted">Converted</SelectItem>
              </SelectContent>
            </Select>

            {(searchQuery || statusFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                }}
                className="h-8 px-2 text-xs text-zinc-500 hover:text-zinc-900"
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        <Table>
          <TableHeader className="bg-zinc-50/60">
            <TableRow className="border-zinc-200/70 hover:bg-transparent">
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Prospect</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Property</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Schedule</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.map((tour) => (
              <TableRow
                key={tour.id}
                className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
                onClick={() => handleOpenSheet(tour)}
              >
                <TableCell className="py-3 align-middle">
                  <p className="text-xs font-semibold font-mono text-zinc-900">
                    {tour.phoneNumber}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5 truncate max-w-[180px]">
                    {tour.notes ? tour.notes : "No notes added"}
                  </p>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-md overflow-hidden border border-zinc-200/70 bg-zinc-50 shrink-0 flex items-center justify-center">
                      {tour.listing.image ? (
                        <img
                          src={tour.listing.image}
                          alt={tour.listing.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon icon={Building03Icon} size={14} className="text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 truncate max-w-[220px]">
                        {tour.listing.title}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate max-w-[220px]">
                        {tour.listing.property.location}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <p className="text-xs font-medium text-zinc-900">
                    {formatRelativeDate(tour.scheduledDate)}
                  </p>
                  <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
                    {tour.confirmedTime || formatTime(tour.scheduledDate)}
                  </p>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                      tour.status
                    )}`}
                  >
                    {getStatusLabel(tour.status)}
                  </Badge>
                </TableCell>

                <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1.5 justify-end">
                    {tour.status === "Pending_Time" ? (
                      <Button
                        size="sm"
                        onClick={() => requestStatusChange(tour, "Confirmed")}
                        className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md"
                      >
                        Confirm
                      </Button>
                    ) : tour.status === "Confirmed" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => requestStatusChange(tour, "Completed")}
                        className="h-7 px-2.5 text-[11px] font-medium border-zinc-200/80 text-zinc-700 hover:bg-zinc-50 rounded-md"
                      >
                        Complete
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenSheet(tour)}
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
                      <DropdownMenuContent align="end" className="w-40 text-xs">
                        <DropdownMenuItem onClick={() => handleOpenSheet(tour)} className="cursor-pointer">
                          View Details &amp; Notes
                        </DropdownMenuItem>
                        {tour.listing.slug && (
                          <DropdownMenuItem asChild className="cursor-pointer">
                            <Link href={`/admin/properties/${tour.listing.slug}`}>
                              View Property
                            </Link>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}

            {filteredData.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-zinc-500 text-xs">
                  No tours match the current filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* RIGHT-HAND INSPECTOR DRAWER */}
      <Sheet open={!!selectedTour} onOpenChange={(open) => !open && setSelectedTour(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedTour && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between gap-2 pr-6">
                  <SheetTitle className="text-base font-semibold font-mono text-zinc-900">
                    {selectedTour.phoneNumber}
                  </SheetTitle>
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                      selectedTour.status
                    )}`}
                  >
                    {getStatusLabel(selectedTour.status)}
                  </Badge>
                </div>
                <SheetDescription className="flex items-center gap-2 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <HugeiconsIcon icon={Calendar01Icon} size={13} />
                    {formatRelativeDate(selectedTour.scheduledDate)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <HugeiconsIcon icon={Clock01Icon} size={13} />
                    {selectedTour.confirmedTime || formatTime(selectedTour.scheduledDate)}
                  </span>
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* PROPERTY CARD */}
                <div className="rounded-lg border border-zinc-200/80 overflow-hidden bg-white">
                  <div className="p-4 bg-zinc-50/60 flex items-center gap-3 border-b border-zinc-200/70">
                    <div className="h-11 w-11 shrink-0 bg-white rounded-md overflow-hidden border border-zinc-200/80 flex items-center justify-center">
                      {selectedTour.listing.image ? (
                        <img
                          src={selectedTour.listing.image}
                          alt="Property"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon icon={Building03Icon} size={16} className="text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-zinc-900 truncate">
                        {selectedTour.listing.title}
                      </h4>
                      <p className="text-xs text-zinc-500 truncate">
                        {selectedTour.listing.property.propertyName ||
                          selectedTour.listing.property.location}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-4 p-4 text-xs">
                    <div>
                      <dt className="text-zinc-500">Pricing</dt>
                      <dd className="font-semibold text-zinc-900 tabular-nums mt-0.5">
                        {formatCurrency(selectedTour.listing.price)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500">Asset Type</dt>
                      <dd className="font-medium text-zinc-900 capitalize mt-0.5">
                        {selectedTour.listing.property.propertyType.replace("_", " ")}
                      </dd>
                    </div>
                    <div className="col-span-2 flex items-center gap-4 text-zinc-600 pt-1 border-t border-zinc-100">
                      <span className="inline-flex items-center gap-1.5">
                        <HugeiconsIcon icon={BedSingle01Icon} size={14} className="text-zinc-400" />
                        {selectedTour.listing.features.bedrooms} Bed
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <HugeiconsIcon icon={Bathtub01Icon} size={14} className="text-zinc-400" />
                        {selectedTour.listing.features.bathrooms} Bath
                      </span>
                      {selectedTour.listing.features.sizeSqm > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                          <HugeiconsIcon icon={Maximize01Icon} size={14} className="text-zinc-400" />
                          {selectedTour.listing.features.sizeSqm} sqm
                        </span>
                      )}
                    </div>
                  </dl>
                </div>

                {/* STATUS PIPELINE */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 block">Tour Status</label>
                  <Select
                    disabled={isPending}
                    value={sheetStatus}
                    onValueChange={(val) => requestStatusChange(selectedTour, val as TourStatus)}
                  >
                    <SelectTrigger className="w-full h-9 text-xs bg-white border-zinc-200">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        [
                          "Pending_Time",
                          "Confirmed",
                          "Completed",
                          "No_Show",
                          "Converted",
                        ] as TourStatus[]
                      ).map((status) => (
                        <SelectItem key={status} value={status} className="text-xs">
                          {getStatusLabel(status)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* NOTES */}
                <AdminNotesEditor
                  initialNotes={selectedTour.notes}
                  onSave={handleSaveNotes}
                  isPending={isPending}
                />
              </div>

              <div className="p-4 border-t border-zinc-200/80 flex items-center justify-end bg-zinc-50/50">
                {selectedTour.listing.slug && (
                  <Link href={`/admin/properties/${selectedTour.listing.slug}`} target="_blank">
                    <Button size="sm" className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white">
                      View Property
                    </Button>
                  </Link>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* STATUS CONFIRMATION DIALOG */}
      <AlertDialog
        open={!!pendingStatusChange}
        onOpenChange={(open) => !open && setPendingStatusChange(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-zinc-900">
              Confirm Status Update
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-zinc-500 leading-relaxed">
              Update tour for{" "}
              <strong className="text-zinc-900 font-mono">
                {pendingStatusChange?.tour.phoneNumber}
              </strong>{" "}
              to{" "}
              <strong className="text-zinc-900">
                {pendingStatusChange ? getStatusLabel(pendingStatusChange.status) : ""}
              </strong>
              ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2 sm:gap-0">
            <AlertDialogCancel disabled={isPending} className="h-8 text-xs">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmStatusChange}
              disabled={isPending}
              className="h-8 text-xs bg-zinc-900 text-white hover:bg-zinc-800"
            >
              {isPending ? (
                <>
                  <HugeiconsIcon icon={Loading03Icon} className="animate-spin mr-1.5" size={13} />
                  Saving...
                </>
              ) : (
                "Confirm Update"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
