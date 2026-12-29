"use client";

import React, { useState, useMemo, useTransition, useEffect } from "react";
import Link from "next/link";
import {
  Search01Icon,
  Ticket01Icon,
  Cancel01Icon,
  LinkSquare01Icon,
  Building03Icon,
  SmartPhone01Icon,
  Mail01Icon,
  Loading03Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { updateMaintenanceStatusAction } from "@/actions/admin/maintenance.action";

export type MaintenanceStatus = "Pending" | "In_Progress" | "Resolved" | "Cancelled";
export type MaintenancePriority = "Low" | "Routine" | "High" | "Emergency";
type MaintenanceTab = "pending" | "in_progress" | "resolved" | "all";

export interface MaintenanceTicket {
  id: string;
  ticketNumber: string;
  category: string;
  priority: MaintenancePriority;
  title: string;
  description: string;
  images: string[];
  status: MaintenanceStatus;
  createdAt: string;
  updatedAt: string;
  user: {
    name: string;
    email: string;
    phone: string;
    profilePicture: string;
    accountStatus?: string;
    kycStatus?: string;
  };
  listing: {
    title: string;
    slug: string;
    image: string;
    propertyType: string;
    location: string;
  };
}

interface MaintenanceClientProps {
  initialTickets: MaintenanceTicket[];
}

const formatRelativeTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
};

const getStatusBadge = (status: MaintenanceStatus) => {
  switch (status) {
    case "Pending":
      return "bg-amber-50 text-amber-700 border border-amber-200/70";
    case "In_Progress":
      return "bg-blue-50 text-blue-700 border border-blue-200/70";
    case "Resolved":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    case "Cancelled":
      return "bg-zinc-100 text-zinc-600 border border-zinc-200/80";
    default:
      return "bg-zinc-100 text-zinc-600 border border-zinc-200/80";
  }
};

const getStatusLabel = (status: MaintenanceStatus) => {
  if (status === "Pending") return "Awaiting";
  return status.replace("_", " ");
};

const getPriorityDot = (priority: MaintenancePriority) => {
  const colors: Record<MaintenancePriority, string> = {
    Low: "bg-emerald-500",
    Routine: "bg-blue-500",
    High: "bg-amber-500",
    Emergency: "bg-rose-500 animate-pulse",
  };
  return colors[priority] || "bg-zinc-400";
};

export default function MaintenanceClient({ initialTickets }: MaintenanceClientProps) {
  const [tickets, setTickets] = useState<MaintenanceTicket[]>(initialTickets);
  const [activeTab, setActiveTab] = useState<MaintenanceTab>("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"all" | MaintenancePriority>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | string>("all");

  const [selectedTicket, setSelectedTicket] = useState<MaintenanceTicket | null>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<MaintenanceStatus | null>(null);
  const [ticketToUpdate, setTicketToUpdate] = useState<MaintenanceTicket | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setTickets(initialTickets);
  }, [initialTickets]);

  const metrics = useMemo(() => {
    return {
      open: tickets.filter((t) => t.status === "Pending").length,
      active: tickets.filter((t) => t.status === "In_Progress").length,
      resolved: tickets.filter((t) => t.status === "Resolved").length,
      total: tickets.length,
    };
  }, [tickets]);

  const filteredData = useMemo(() => {
    return tickets.filter((ticket) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "pending"
            ? ticket.status === "Pending"
            : activeTab === "in_progress"
              ? ticket.status === "In_Progress"
              : ticket.status === "Resolved" || ticket.status === "Cancelled";

      if (!matchesTab) return false;
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && ticket.category !== categoryFilter) return false;

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          ticket.ticketNumber.toLowerCase().includes(query) ||
          ticket.title.toLowerCase().includes(query) ||
          ticket.user.name.toLowerCase().includes(query) ||
          ticket.listing.title.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [tickets, activeTab, searchQuery, priorityFilter, categoryFilter]);

  const uniqueCategories = Array.from(new Set(tickets.map((t) => t.category)));
  const uniquePriorities = Array.from(new Set(tickets.map((t) => t.priority)));

  const requestStatusChange = (
    newStatus: MaintenanceStatus,
    targetTicket: MaintenanceTicket = selectedTicket!
  ) => {
    if (!targetTicket || newStatus === targetTicket.status) return;
    setTicketToUpdate(targetTicket);
    setPendingStatusChange(newStatus);
  };

  const confirmStatusChange = () => {
    if (!ticketToUpdate || !pendingStatusChange) return;
    const newStatus = pendingStatusChange;
    const ticketId = ticketToUpdate.id;

    startTransition(async () => {
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, status: newStatus, updatedAt: new Date().toISOString() }
            : t
        )
      );
      if (selectedTicket?.id === ticketId) {
        setSelectedTicket({
          ...selectedTicket,
          status: newStatus,
          updatedAt: new Date().toISOString(),
        });
      }

      const result = await updateMaintenanceStatusAction(ticketId, newStatus);
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.error);
        setTickets(initialTickets);
        if (selectedTicket?.id === ticketId) {
          setSelectedTicket(initialTickets.find((t) => t.id === ticketId) || null);
        }
      }
      setPendingStatusChange(null);
      setTicketToUpdate(null);
    });
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
            Maintenance &amp; Support Tickets
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Triage tenant repair requests, assign progress, and track resolution.
          </p>
        </div>
        {metrics.open > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab("pending")}
            className="h-8 text-xs font-medium border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 self-start sm:self-auto"
          >
            {metrics.open} Awaiting Triage
          </Button>
        )}
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Awaiting Triage</p>
          <p className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">
            {metrics.open}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">In Progress</p>
          <p className="text-xl font-semibold text-blue-700 tabular-nums mt-0.5">
            {metrics.active}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Resolved</p>
          <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
            {metrics.resolved}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Total Tickets</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
            {metrics.total}
          </p>
        </div>
      </div>

      {/* TABS + FILTERS + TABLE */}
      <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MaintenanceTab)}>
            <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md">
              <TabsTrigger value="pending" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Awaiting ({metrics.open})
              </TabsTrigger>
              <TabsTrigger value="in_progress" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                In Progress ({metrics.active})
              </TabsTrigger>
              <TabsTrigger value="resolved" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Resolved ({metrics.resolved})
              </TabsTrigger>
              <TabsTrigger value="all" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                All ({metrics.total})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-60">
              <HugeiconsIcon
                icon={Search01Icon}
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <Input
                placeholder="Search issue, tenant, #ticket..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
              />
            </div>

            <Select value={priorityFilter} onValueChange={(val) => setPriorityFilter(val as any)}>
              <SelectTrigger className="w-full sm:w-[130px] h-8 text-xs bg-white border-zinc-200/80">
                <SelectValue placeholder="All Priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {uniquePriorities.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[140px] h-8 text-xs bg-white border-zinc-200/80">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c.replace("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(searchQuery || priorityFilter !== "all" || categoryFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setPriorityFilter("all");
                  setCategoryFilter("all");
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
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Ticket</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Tenant / Property</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Priority</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Updated</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.map((ticket) => (
              <TableRow
                key={ticket.id}
                className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
                onClick={() => setSelectedTicket(ticket)}
              >
                <TableCell className="py-3 align-middle max-w-[280px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-zinc-900 truncate">
                      {ticket.title}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                      #{ticket.ticketNumber.slice(-4)}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate mt-0.5">{ticket.description}</p>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="h-7 w-7 border border-zinc-200/70 shrink-0">
                      <AvatarImage src={ticket.user.profilePicture} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-[10px] font-medium">
                        {ticket.user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 truncate max-w-[160px]">
                        {ticket.user.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate max-w-[160px]">
                        {ticket.listing.title}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700">
                    <span className={`h-2 w-2 rounded-full ${getPriorityDot(ticket.priority)}`} />
                    <span>{ticket.priority}</span>
                  </div>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                      ticket.status
                    )}`}
                  >
                    {getStatusLabel(ticket.status)}
                  </Badge>
                </TableCell>

                <TableCell className="py-3 align-middle text-[11px] text-zinc-500 whitespace-nowrap">
                  {formatRelativeTime(ticket.updatedAt)}
                </TableCell>

                <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1.5 justify-end">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedTicket(ticket)}
                      className="h-7 px-2.5 text-[11px] font-medium border-zinc-200/80 text-zinc-700 hover:bg-zinc-50 rounded-md"
                    >
                      Inspect
                    </Button>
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
                        <DropdownMenuItem onClick={() => setSelectedTicket(ticket)} className="cursor-pointer">
                          View Details
                        </DropdownMenuItem>
                        {ticket.status === "Pending" && (
                          <DropdownMenuItem
                            onClick={() => requestStatusChange("In_Progress", ticket)}
                            className="cursor-pointer"
                          >
                            Mark In Progress
                          </DropdownMenuItem>
                        )}
                        {ticket.status !== "Resolved" && (
                          <DropdownMenuItem
                            onClick={() => requestStatusChange("Resolved", ticket)}
                            className="cursor-pointer"
                          >
                            Mark Resolved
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
                <TableCell colSpan={6} className="h-36 text-center">
                  <div className="flex flex-col items-center justify-center text-zinc-400">
                    <HugeiconsIcon icon={Ticket01Icon} size={24} className="mb-2" />
                    <p className="text-xs font-medium text-zinc-500">No tickets found.</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* FULL-SCREEN IMAGE VIEWER */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm"
          style={{ pointerEvents: "auto" }}
          onClick={() => setExpandedImage(null)}
        >
          <div
            className="relative max-w-5xl w-full h-full max-h-[90vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute -top-3 right-4 text-white bg-white/10 hover:bg-white/20 rounded-full p-2 transition-colors z-10"
              onClick={() => setExpandedImage(null)}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={24} />
            </button>
            <img
              src={expandedImage}
              alt="Issue attachment"
              className="max-w-full max-h-full object-contain rounded-lg shadow-sm"
            />
          </div>
        </div>
      )}

      {/* RIGHT-HAND TICKET INSPECTOR SHEET */}
      <Sheet open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedTicket && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between gap-2 pr-6">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                      selectedTicket.status
                    )}`}
                  >
                    {getStatusLabel(selectedTicket.status)}
                  </Badge>
                  <span className="text-[11px] font-mono text-zinc-500">
                    #{selectedTicket.ticketNumber.slice(-8)} · {selectedTicket.priority} Priority
                  </span>
                </div>
                <SheetTitle className="text-base font-semibold text-zinc-900 leading-snug">
                  {selectedTicket.title}
                </SheetTitle>
                <SheetDescription className="text-xs text-zinc-500">
                  Reported by {selectedTicket.user.name} ·{" "}
                  {formatRelativeTime(selectedTicket.createdAt)}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-zinc-700">Issue Description</p>
                  <div className="bg-zinc-50/70 border border-zinc-200/80 p-4 rounded-lg text-xs text-zinc-800 leading-relaxed whitespace-pre-wrap">
                    {selectedTicket.description}
                  </div>
                </div>

                {/* REPORTER INFO */}
                <div className="rounded-lg border border-zinc-200/80 bg-white p-4 space-y-3 text-xs">
                  <div className="flex items-center gap-3 pb-3 border-b border-zinc-100">
                    <Avatar className="h-9 w-9 border border-zinc-200">
                      <AvatarImage src={selectedTicket.user.profilePicture} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                        {selectedTicket.user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 truncate">
                        {selectedTicket.user.name}
                      </p>
                      <p className="text-zinc-500 truncate">{selectedTicket.user.email}</p>
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-zinc-500 flex items-center gap-1.5">
                        <HugeiconsIcon icon={SmartPhone01Icon} size={12} /> Phone
                      </dt>
                      <dd className="font-mono font-medium text-zinc-900 mt-0.5">
                        {selectedTicket.user.phone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-zinc-500 flex items-center gap-1.5">
                        <HugeiconsIcon icon={Mail01Icon} size={12} /> Email
                      </dt>
                      <dd className="font-medium text-zinc-900 truncate mt-0.5">
                        {selectedTicket.user.email}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* ASSOCIATED PROPERTY */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-zinc-700">Associated Property</p>
                    {selectedTicket.listing.slug && (
                      <Link
                        href={`/admin/properties/${selectedTicket.listing.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        View Asset <HugeiconsIcon icon={LinkSquare01Icon} size={12} />
                      </Link>
                    )}
                  </div>
                  <div className="p-3.5 rounded-lg border border-zinc-200/80 bg-zinc-50/50 flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 bg-white rounded-md overflow-hidden border border-zinc-200/80 flex items-center justify-center">
                      {selectedTicket.listing.image ? (
                        <img
                          src={selectedTicket.listing.image}
                          alt="Property"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HugeiconsIcon icon={Building03Icon} size={16} className="text-zinc-300" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 truncate">
                        {selectedTicket.listing.title}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {selectedTicket.listing.location}
                      </p>
                    </div>
                  </div>
                </div>

                {/* ATTACHED EVIDENCE */}
                {selectedTicket.images && selectedTicket.images.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-zinc-700">Attached Evidence</p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {selectedTicket.images.map((imgUrl, idx) => (
                        <button
                          key={idx}
                          onClick={() => setExpandedImage(imgUrl)}
                          className="aspect-square rounded-lg border border-zinc-200 overflow-hidden bg-zinc-100 hover:opacity-90"
                        >
                          <img
                            src={imgUrl}
                            alt={`Evidence ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* STATUS PIPELINE */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 block">
                    Maintenance Status
                  </label>
                  <Select
                    value={selectedTicket.status}
                    onValueChange={(val) => requestStatusChange(val as MaintenanceStatus)}
                    disabled={isPending}
                  >
                    <SelectTrigger className="w-full h-9 text-xs bg-white border-zinc-200">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pending">Awaiting</SelectItem>
                      <SelectItem value="In_Progress">In Progress</SelectItem>
                      <SelectItem value="Resolved">Resolved</SelectItem>
                      <SelectItem value="Cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="p-4 border-t border-zinc-200/80 bg-zinc-50/50 flex gap-2.5">
                <a href={`tel:${selectedTicket.user.phone}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full h-8 text-xs">
                    Call Tenant
                  </Button>
                </a>
                <a
                  href={`mailto:${selectedTicket.user.email}?subject=Regarding Ticket #${selectedTicket.ticketNumber}`}
                  className="flex-1"
                >
                  <Button size="sm" className="w-full h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white">
                    Email Tenant
                  </Button>
                </a>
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
              Update this ticket to{" "}
              <strong className="text-zinc-900">
                {pendingStatusChange ? getStatusLabel(pendingStatusChange) : ""}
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
