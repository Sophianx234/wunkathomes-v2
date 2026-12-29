"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Search01Icon,
  Building01Icon,
  LinkSquare01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export interface CleaningRecord {
  id: string;
  tenantName: string;
  tenantEmail: string;
  tenantImage?: string;
  propertyTitle: string;
  propertyLocation: string;
  propertyImage?: string;
  propertyType?: string;
  propertySlug?: string;
  scheduleType: "daily" | "weekly" | "custom";
  weeklyDays?: number[];
  customDates?: string[];
  isDispatchToday: boolean;
}

interface CleaningDirectoryClientProps {
  data: CleaningRecord[];
  availableProperties: string[];
}

type CleaningTab = "dispatch_today" | "scheduled" | "all";
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CleaningDirectoryClient({
  data,
  availableProperties,
}: CleaningDirectoryClientProps) {
  const [activeTab, setActiveTab] = useState<CleaningTab>("dispatch_today");
  const [searchQuery, setSearchQuery] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<CleaningRecord | null>(null);

  const counts = useMemo(() => {
    const dispatchToday = data.filter((r) => r.isDispatchToday).length;
    const scheduled = data.filter((r) => !r.isDispatchToday).length;
    const daily = data.filter((r) => r.scheduleType === "daily").length;
    return {
      dispatchToday,
      scheduled,
      daily,
      all: data.length,
    };
  }, [data]);

  const filteredData = useMemo(() => {
    return data.filter((record) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "dispatch_today"
            ? record.isDispatchToday
            : !record.isDispatchToday;

      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        record.tenantName.toLowerCase().includes(q) ||
        record.tenantEmail.toLowerCase().includes(q) ||
        record.propertyTitle.toLowerCase().includes(q);

      const matchesProperty =
        propertyFilter === "all" || record.propertyTitle === propertyFilter;

      return matchesTab && matchesSearch && matchesProperty;
    });
  }, [data, activeTab, searchQuery, propertyFilter]);

  const formatCustomDates = (dates: string[]) => {
    return dates.map((d) => format(new Date(d), "MMM d, yyyy")).join(", ");
  };

  return (
    <div className="space-y-5 font-sans">
      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Dispatch Today</p>
          <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
            {counts.dispatchToday}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Upcoming / Other Days</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
            {counts.scheduled}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Daily Schedules</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
            {counts.daily}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">Total Active</p>
          <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
            {counts.all}
          </p>
        </div>
      </div>

      {/* TABS + FILTERS + TABLE */}
      <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as CleaningTab)}>
            <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md">
              <TabsTrigger value="dispatch_today" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Dispatch Today ({counts.dispatchToday})
              </TabsTrigger>
              <TabsTrigger value="scheduled" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm">
                Scheduled ({counts.scheduled})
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
                placeholder="Search tenant, email, property..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
              />
            </div>

            <Select value={propertyFilter} onValueChange={setPropertyFilter}>
              <SelectTrigger className="w-full sm:w-[165px] h-8 text-xs bg-white border-zinc-200/80">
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

            {(searchQuery || propertyFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setPropertyFilter("all");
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
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Tenant</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Property</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Schedule</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9">Status</TableHead>
              <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.map((record) => (
              <TableRow
                key={record.id}
                onClick={() => setSelectedRecord(record)}
                className="border-zinc-200/60 hover:bg-zinc-50/60 transition-colors cursor-pointer"
              >
                <TableCell className="py-3 align-middle">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8 border border-zinc-200/70 shrink-0">
                      <AvatarImage src={record.tenantImage} />
                      <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                        {record.tenantName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {record.tenantName}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{record.tenantEmail}</p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <p className="text-xs font-medium text-zinc-900">{record.propertyTitle}</p>
                  <p className="text-[11px] text-zinc-500 truncate max-w-[200px] mt-0.5">
                    {record.propertyLocation}
                  </p>
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <p className="text-xs font-medium text-zinc-900 capitalize">
                    {record.scheduleType}
                  </p>
                  {record.scheduleType === "weekly" && record.weeklyDays && (
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {record.weeklyDays.map((d) => dayNames[d]).join(", ")}
                    </p>
                  )}
                  {record.scheduleType === "custom" && record.customDates && (
                    <p
                      className="text-[11px] text-zinc-500 mt-0.5 max-w-[220px] truncate"
                      title={formatCustomDates(record.customDates)}
                    >
                      {formatCustomDates(record.customDates)}
                    </p>
                  )}
                </TableCell>

                <TableCell className="py-3 align-middle">
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${
                      record.isDispatchToday
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                        : "bg-zinc-100 text-zinc-600 border-zinc-200/80"
                    }`}
                  >
                    {record.isDispatchToday ? "Dispatch Today" : "Scheduled"}
                  </Badge>
                </TableCell>

                <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedRecord(record)}
                    className="h-7 px-2.5 text-[11px] font-medium border-zinc-200/80 text-zinc-700 hover:bg-zinc-50 rounded-md"
                  >
                    Inspect
                  </Button>
                </TableCell>
              </TableRow>
            ))}

            {filteredData.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-zinc-500 text-xs">
                  No cleaning schedules match your current filter.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* RIGHT-HAND SCHEDULE INSPECTOR SHEET */}
      <Sheet open={!!selectedRecord} onOpenChange={(open) => !open && setSelectedRecord(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-md p-0 bg-white border-l border-zinc-200 flex flex-col font-sans"
        >
          {selectedRecord && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-1.5">
                <div className="flex items-center justify-between pr-6">
                  <SheetTitle className="text-base font-semibold text-zinc-900">
                    Cleaning Schedule
                  </SheetTitle>
                  <Badge
                    variant="outline"
                    className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${
                      selectedRecord.isDispatchToday
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                        : "bg-zinc-100 text-zinc-600 border-zinc-200/80"
                    }`}
                  >
                    {selectedRecord.isDispatchToday ? "Dispatch Today" : "Scheduled"}
                  </Badge>
                </div>
                <SheetDescription className="text-xs text-zinc-500">
                  {selectedRecord.propertyTitle} · {selectedRecord.propertyLocation}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
                {/* TENANT */}
                <div className="p-4 rounded-lg border border-zinc-200/80 bg-white flex items-center gap-3">
                  <Avatar className="h-9 w-9 border border-zinc-200">
                    <AvatarImage src={selectedRecord.tenantImage} />
                    <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                      {selectedRecord.tenantName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900 truncate">
                      {selectedRecord.tenantName}
                    </p>
                    <p className="text-zinc-500 truncate">{selectedRecord.tenantEmail}</p>
                  </div>
                </div>

                {/* PROPERTY */}
                <div className="p-4 rounded-lg border border-zinc-200/80 bg-zinc-50/50 flex items-center gap-3">
                  <div className="h-11 w-11 shrink-0 bg-white rounded-md overflow-hidden border border-zinc-200/80 flex items-center justify-center">
                    {selectedRecord.propertyImage ? (
                      <img
                        src={selectedRecord.propertyImage}
                        alt={selectedRecord.propertyTitle}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <HugeiconsIcon icon={Building01Icon} size={16} className="text-zinc-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-zinc-900 truncate">
                      {selectedRecord.propertyTitle}
                    </p>
                    <p className="text-zinc-500 truncate">{selectedRecord.propertyLocation}</p>
                  </div>
                </div>

                {/* SCHEDULE DETAILS */}
                <div className="rounded-lg border border-zinc-200/80 bg-white p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Frequency</span>
                    <span className="font-medium text-zinc-900 capitalize">
                      {selectedRecord.scheduleType}
                    </span>
                  </div>
                  {selectedRecord.scheduleType === "weekly" && selectedRecord.weeklyDays && (
                    <div className="flex justify-between items-start gap-4">
                      <span className="text-zinc-500">Days</span>
                      <span className="font-medium text-zinc-900 text-right">
                        {selectedRecord.weeklyDays.map((d) => dayNames[d]).join(", ")}
                      </span>
                    </div>
                  )}
                  {selectedRecord.scheduleType === "custom" && selectedRecord.customDates && (
                    <div className="space-y-1.5 pt-2 border-t border-zinc-100">
                      <span className="text-zinc-500 block">Selected Dates</span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedRecord.customDates.map((d) => (
                          <span
                            key={d}
                            className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 text-[11px] font-medium"
                          >
                            {format(new Date(d), "MMM d, yyyy")}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {selectedRecord.propertySlug && (
                <div className="p-4 border-t border-zinc-200/80 bg-zinc-50/50 flex justify-end">
                  <Link href={`/admin/properties/${selectedRecord.propertySlug}`} target="_blank">
                    <Button variant="outline" size="sm" className="h-8 text-xs">
                      View Property{" "}
                      <HugeiconsIcon icon={LinkSquare01Icon} size={12} className="ml-1.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
