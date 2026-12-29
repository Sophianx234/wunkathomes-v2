"use client";

import React, { useState, useMemo, useTransition } from "react";
import { toast } from "sonner";
import {
  Search01Icon,
  MessageMultiple01Icon,
  Clock01Icon,
  Loading03Icon,
  Mail01Icon,
  SmartPhone01Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { updateInquiryStatus, deleteInquiry } from "@/actions/inquiry.actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface InquiryType {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  userId: string | null;
  profilePicture?: string;
  isGuest: boolean;
  status: "Open" | "In_Progress" | "Resolved" | "Closed";
  createdAt: string;
  updatedAt: string;
}

interface InquiryClientProps {
  initialInquiries: InquiryType[];
}

type InquiryTab = "open" | "in_progress" | "resolved" | "all";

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

  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const getStatusBadge = (status: string) => {
  switch (status) {
    case "Open":
      return "bg-amber-50 text-amber-700 border border-amber-200/70";
    case "In_Progress":
      return "bg-blue-50 text-blue-700 border border-blue-200/70";
    case "Resolved":
    case "Closed":
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    default:
      return "bg-zinc-100 text-zinc-700 border border-zinc-200/80";
  }
};

export default function InquiryClient({ initialInquiries }: InquiryClientProps) {
  const [inquiries, setInquiries] = useState<InquiryType[]>(initialInquiries);
  const [activeTab, setActiveTab] = useState<InquiryTab>("open");
  const [searchQuery, setSearchQuery] = useState("");
  const [contextFilter, setContextFilter] = useState<"all" | "tenant" | "guest">("all");

  const [selectedInquiry, setSelectedInquiry] = useState<InquiryType | null>(null);
  const [isPending, startTransition] = useTransition();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      open: inquiries.filter((i) => i.status === "Open").length,
      in_progress: inquiries.filter((i) => i.status === "In_Progress").length,
      resolved: inquiries.filter((i) => i.status === "Resolved" || i.status === "Closed").length,
      all: inquiries.length,
    };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "open"
            ? inq.status === "Open"
            : activeTab === "in_progress"
              ? inq.status === "In_Progress"
              : inq.status === "Resolved" || inq.status === "Closed";

      const matchesContext =
        contextFilter === "all"
          ? true
          : contextFilter === "guest"
            ? inq.isGuest
            : !inq.isGuest;

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        inq.name.toLowerCase().includes(q) ||
        inq.email.toLowerCase().includes(q) ||
        inq.message.toLowerCase().includes(q);

      return matchesTab && matchesContext && matchesSearch;
    });
  }, [inquiries, activeTab, searchQuery, contextFilter]);

  const handleStatusChange = (
    id: string,
    newStatus: "Open" | "In_Progress" | "Resolved" | "Closed"
  ) => {
    const previous = inquiries;
    startTransition(async () => {
      setInquiries((prev) =>
        prev.map((inq) => (inq._id === id ? { ...inq, status: newStatus } : inq))
      );
      if (selectedInquiry?._id === id) {
        setSelectedInquiry({ ...selectedInquiry, status: newStatus });
      }

      const res = await updateInquiryStatus(id, newStatus);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
        setInquiries(previous);
      }
    });
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    const previous = inquiries;
    startTransition(async () => {
      setInquiries((prev) => prev.filter((inq) => inq._id !== deleteId));
      if (selectedInquiry?._id === deleteId) {
        setSelectedInquiry(null);
      }

      const res = await deleteInquiry(deleteId);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
        setInquiries(previous);
      }
      setDeleteId(null);
    });
  };

  return (
    <div className="space-y-5">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Support Inquiries
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Respond to tenant and prospective guest questions across email and WhatsApp.
          </p>
        </div>
        {counts.open > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveTab("open")}
            className="h-8 text-xs font-medium border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100/70 self-start sm:self-auto"
          >
            {counts.open} Open Inquiry{counts.open === 1 ? "" : "s"}
          </Button>
        )}
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Total Inquiries</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">{counts.all}</p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Open</p>
          <p className="text-xl font-semibold text-amber-700 tabular-nums mt-0.5">{counts.open}</p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">In Progress</p>
          <p className="text-xl font-semibold text-blue-700 tabular-nums mt-0.5">
            {counts.in_progress}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Resolved</p>
          <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
            {counts.resolved}
          </p>
        </div>
      </div>

      {/* TABS + SEARCH + TABLE */}
      <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as InquiryTab)}>
            <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md">
              <TabsTrigger value="open" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Open ({counts.open})
              </TabsTrigger>
              <TabsTrigger value="in_progress" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                In Progress ({counts.in_progress})
              </TabsTrigger>
              <TabsTrigger value="resolved" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Resolved ({counts.resolved})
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
                placeholder="Search name, email, or message..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
              />
            </div>

            <Select value={contextFilter} onValueChange={(v) => setContextFilter(v as any)}>
              <SelectTrigger className="w-full sm:w-[130px] h-8 text-xs bg-white border-zinc-200/80">
                <SelectValue placeholder="All Senders" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Senders</SelectItem>
                <SelectItem value="tenant">Tenants</SelectItem>
                <SelectItem value="guest">Guests</SelectItem>
              </SelectContent>
            </Select>

            {(searchQuery || contextFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setContextFilter("all");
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
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Sender</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Type</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Message</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Received</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredInquiries.map((inq) => (
              <TableRow
                key={inq._id}
                className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
                onClick={() => setSelectedInquiry(inq)}
              >
                <TableCell className="py-3 align-middle">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8 border border-zinc-200/70 shrink-0">
                      <AvatarImage src={inq.profilePicture || ""} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                        {inq.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">{inq.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{inq.email}</p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${
                      inq.isGuest
                        ? "bg-zinc-50 text-zinc-600 border-zinc-200/80"
                        : "bg-zinc-900 text-white border-zinc-900"
                    }`}
                  >
                    {inq.isGuest ? "Guest" : "Tenant"}
                  </Badge>
                </TableCell>

                <TableCell className="py-3 align-middle max-w-[300px]">
                  <p className="text-xs text-zinc-600 truncate">{inq.message}</p>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                      inq.status
                    )}`}
                  >
                    {inq.status.replace("_", " ")}
                  </Badge>
                </TableCell>

                <TableCell className="py-3 align-middle text-[11px] text-zinc-500 whitespace-nowrap">
                  {formatRelativeTime(inq.createdAt)}
                </TableCell>

                <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1.5 justify-end">
                    {inq.status !== "Resolved" ? (
                      <Button
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleStatusChange(inq._id, "Resolved")}
                        className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md"
                      >
                        Resolve
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedInquiry(inq)}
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
                        <DropdownMenuItem onClick={() => setSelectedInquiry(inq)} className="cursor-pointer">
                          View Message
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            handleStatusChange(
                              inq._id,
                              inq.status === "Resolved" ? "Open" : "Resolved"
                            )
                          }
                          className="cursor-pointer"
                        >
                          {inq.status === "Resolved" ? "Reopen Inquiry" : "Mark Resolved"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeleteId(inq._id)}
                          className="cursor-pointer text-rose-600 focus:text-rose-700"
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}

            {filteredInquiries.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="h-36 text-center">
                  <div className="flex flex-col items-center justify-center text-zinc-400">
                    <HugeiconsIcon icon={MessageMultiple01Icon} size={24} className="mb-2" />
                    <p className="text-xs font-medium text-zinc-500">No inquiries found.</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* RIGHT-HAND INSPECTOR DRAWER */}
      <Sheet open={!!selectedInquiry} onOpenChange={(open) => !open && setSelectedInquiry(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedInquiry && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-2">
                <div className="flex items-center justify-between gap-2 pr-6">
                  <div className="flex items-center gap-2 min-w-0">
                    <SheetTitle className="text-base font-semibold text-zinc-900 truncate">
                      {selectedInquiry.name}
                    </SheetTitle>
                    <Badge
                      variant="outline"
                      className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getStatusBadge(
                        selectedInquiry.status
                      )}`}
                    >
                      {selectedInquiry.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                    #{selectedInquiry._id.slice(-6).toUpperCase()}
                  </span>
                </div>
                <SheetDescription className="text-xs text-zinc-500 flex items-center gap-2">
                  <span>{selectedInquiry.isGuest ? "Guest" : "Registered Tenant"}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <HugeiconsIcon icon={Clock01Icon} size={12} />
                    {new Date(selectedInquiry.createdAt).toLocaleString()}
                  </span>
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* CONTACT DETAILS */}
                <div className="rounded-lg border border-zinc-200/80 bg-white p-4 space-y-3 text-xs">
                  <div className="flex items-center gap-3 pb-3 border-b border-zinc-100">
                    <Avatar className="h-9 w-9 border border-zinc-200">
                      <AvatarImage src={selectedInquiry.profilePicture || ""} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                        {selectedInquiry.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 truncate">{selectedInquiry.name}</p>
                      <p className="text-zinc-500 truncate">{selectedInquiry.email}</p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <dt className="text-zinc-500 flex items-center gap-1.5">
                        <HugeiconsIcon icon={Mail01Icon} size={12} /> Email
                      </dt>
                      <dd className="font-medium text-zinc-900 truncate mt-0.5">
                        {selectedInquiry.email}
                      </dd>
                    </div>
                    {selectedInquiry.phone && (
                      <div>
                        <dt className="text-zinc-500 flex items-center gap-1.5">
                          <HugeiconsIcon icon={SmartPhone01Icon} size={12} /> Phone
                        </dt>
                        <dd className="font-mono font-medium text-zinc-900 mt-0.5">
                          {selectedInquiry.phone}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* MESSAGE */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-zinc-700">Message</p>
                  <div className="bg-zinc-50/70 p-4 rounded-lg text-xs leading-relaxed text-zinc-800 border border-zinc-200/80 whitespace-pre-wrap min-h-[120px]">
                    {selectedInquiry.message}
                  </div>
                </div>

                {/* STATUS SELECTOR */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700 block">Status</label>
                  <Select
                    disabled={isPending}
                    value={selectedInquiry.status}
                    onValueChange={(val) =>
                      handleStatusChange(selectedInquiry._id, val as InquiryType["status"])
                    }
                  >
                    <SelectTrigger className="w-full h-9 text-xs bg-white border-zinc-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Open">Open</SelectItem>
                      <SelectItem value="In_Progress">In Progress</SelectItem>
                      <SelectItem value="Resolved">Resolved</SelectItem>
                      <SelectItem value="Closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* ACTION BAR */}
              <div className="p-4 border-t border-zinc-200/80 bg-zinc-50/50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <a
                    href={`mailto:${selectedInquiry.email}?subject=Re: Your Inquiry to WunkatHomes`}
                    className="inline-flex h-8 items-center justify-center rounded-md bg-white px-3 text-xs font-medium text-zinc-800 border border-zinc-200 hover:bg-zinc-50"
                  >
                    Reply via Email
                  </a>
                  {selectedInquiry.phone && (
                    <a
                      href={`https://wa.me/${selectedInquiry.phone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center justify-center rounded-md bg-emerald-50 px-3 text-xs font-medium text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteId(selectedInquiry._id)}
                    disabled={isPending}
                    className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    Delete
                  </Button>
                  <Button
                    size="sm"
                    onClick={() =>
                      handleStatusChange(
                        selectedInquiry._id,
                        selectedInquiry.status === "Resolved" ? "Open" : "Resolved"
                      )
                    }
                    disabled={isPending}
                    className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white"
                  >
                    {isPending ? (
                      <>
                        <HugeiconsIcon icon={Loading03Icon} size={13} className="animate-spin mr-1.5" />
                        Updating...
                      </>
                    ) : selectedInquiry.status === "Resolved" ? (
                      "Reopen"
                    ) : (
                      "Mark Resolved"
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* DELETE CONFIRMATION */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-zinc-900">
              Delete Inquiry?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-zinc-500">
              This action cannot be undone. This will permanently remove the inquiry from the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4">
            <AlertDialogCancel disabled={isPending} className="h-8 text-xs">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={isPending}
              className="h-8 text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isPending ? "Deleting..." : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
