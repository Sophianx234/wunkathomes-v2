"use client";

import React, { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Search01Icon,
  ViewIcon,
  ViewOffIcon,
  Refresh01Icon,
  Key01Icon,
  UserGroupIcon,
  GridIcon,
  Wifi01Icon,
  WifiDisconnected01Icon,
  BatteryFullIcon,
  LinkSquare01Icon,
  Clock01Icon,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  remoteUnlockAction,
  resetTenantPinAction,
  generateVendorPinAction,
  revokeTemporaryPinAction,
} from "@/actions/admin/smartlock.action";
import { toggleAccountStatus } from "@/actions/admin/tenant.action";

export type AccessRights =
  | "Access_Granted"
  | "Manually_Revoked"
  | "Grace_Period_Override";

export interface ListingDetails {
  id: string;
  title: string;
  image: string;
  features: { bedrooms: number; bathrooms: number; sizeSqm: number };
}

export interface TenantAccessRecord {
  id: string;
  userId: string;
  user: {
    name: string;
    phone: string;
    email: string;
    profilePicture: string;
    accountStatus: string;
  };
  unit: {
    propertyName: string;
    listingSlug: string;
    location: string;
    listingDetails: ListingDetails;
  };
  tuyaDeviceId: string | null;
  lockOnline: boolean;
  batteryLevel: number;
  accessRights: AccessRights;
  assignedPin: string;
  leaseStatus: string;
  endDate: string;
}

export interface UnitAccessRecord {
  id: string;
  tuyaDeviceId: string;
  lockName: string;
  propertyName: string;
  listingSlug: string;
  location: string;
  connection: "Online" | "Offline";
  lockStatus: string;
  batteryLevel: number;
  occupancy: "Occupied" | "Vacant";
  tenantName?: string;
  activeLeaseId: string | null;
  assignedPin: string;
  activeTempPins: Array<{
    pinId: string;
    name: string;
    pinMasked: string;
    expiresAt: string;
  }>;
  listingDetails: ListingDetails;
}

export default function AccessControlDashboard({
  initialUnits,
  initialTenants,
}: {
  initialUnits: UnitAccessRecord[];
  initialTenants: TenantAccessRecord[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [perspective, setPerspective] = useState<"unit" | "tenant">("unit");
  const [searchQuery, setSearchQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState<"all" | "occupied" | "vacant" | "offline" | "low_battery">("all");
  const [tenantFilter, setTenantFilter] = useState<"all" | AccessRights>("all");

  const [revealedPins, setRevealedPins] = useState<Record<string, boolean>>({});
  const [selectedUnit, setSelectedUnit] = useState<UnitAccessRecord | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<TenantAccessRecord | null>(null);

  const [vendorName, setVendorName] = useState("");
  const [vendorHours, setVendorHours] = useState(2);
  const [generatedTempPin, setGeneratedTempPin] = useState<string | null>(null);

  const stats = useMemo(() => {
    const onlineUnits = initialUnits.filter((u) => u.connection === "Online").length;
    const offlineOrLow = initialUnits.filter(
      (u) => u.connection === "Offline" || u.batteryLevel <= 20
    ).length;
    const activeGrants = initialTenants.filter((t) => t.accessRights === "Access_Granted").length;
    const graceOrRevoked = initialTenants.filter((t) => t.accessRights !== "Access_Granted").length;
    return {
      totalUnits: initialUnits.length,
      onlineUnits,
      offlineOrLow,
      activeGrants,
      graceOrRevoked,
    };
  }, [initialUnits, initialTenants]);

  const filteredUnits = useMemo(() => {
    return initialUnits.filter((u) => {
      if (unitFilter === "occupied" && u.occupancy !== "Occupied") return false;
      if (unitFilter === "vacant" && u.occupancy !== "Vacant") return false;
      if (unitFilter === "offline" && u.connection !== "Offline") return false;
      if (unitFilter === "low_battery" && u.batteryLevel > 20) return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          u.lockName.toLowerCase().includes(q) ||
          u.propertyName.toLowerCase().includes(q) ||
          (u.tenantName || "").toLowerCase().includes(q) ||
          u.tuyaDeviceId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [initialUnits, unitFilter, searchQuery]);

  const filteredTenants = useMemo(() => {
    return initialTenants.filter((t) => {
      if (tenantFilter !== "all" && t.accessRights !== tenantFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          t.user.name.toLowerCase().includes(q) ||
          t.unit.propertyName.toLowerCase().includes(q) ||
          t.assignedPin.includes(q)
        );
      }
      return true;
    });
  }, [initialTenants, tenantFilter, searchQuery]);

  const togglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRevealedPins((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRemoteUnlock = (deviceId: string) => {
    startTransition(async () => {
      const res = await remoteUnlockAction(deviceId);
      if (res.success) {
        toast.success("Door unlocked remotely.");
      } else {
        toast.error(res.error || "Failed to unlock door.");
      }
    });
  };

  const handleResetPin = (deviceId: string, leaseId: string) => {
    startTransition(async () => {
      const res = await resetTenantPinAction(deviceId, leaseId);
      if (res.success) {
        toast.success("New door PIN generated and synced.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to reset PIN.");
      }
    });
  };

  const handleGenerateTempPin = (deviceId: string) => {
    if (!vendorName.trim()) {
      toast.error("Please enter a label for this temporary PIN.");
      return;
    }
    startTransition(async () => {
      const res = await generateVendorPinAction(deviceId, vendorHours, vendorName.trim());
      if (res.success && res.pin) {
        setGeneratedTempPin(res.pin);
        setVendorName("");
        toast.success("Temporary PIN created.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to create temporary PIN.");
      }
    });
  };

  const handleRevokeTempPin = (deviceId: string, pinId: string) => {
    startTransition(async () => {
      const res = await revokeTemporaryPinAction(deviceId, pinId);
      if (res.success) {
        toast.success("Temporary PIN revoked.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to revoke PIN.");
      }
    });
  };

  const handleToggleAccount = (userId: string, currentStatus: string) => {
    startTransition(async () => {
      const res = await toggleAccountStatus(userId, currentStatus);
      if (res?.success) {
        toast.success(res.message || "Account access updated.");
        router.refresh();
      } else {
        toast.error(res?.error || "Failed to update account status.");
      }
    });
  };

  const getAccessBadge = (rights: AccessRights) => {
    if (rights === "Access_Granted") {
      return "bg-emerald-50 text-emerald-700 border border-emerald-200/70";
    }
    if (rights === "Grace_Period_Override") {
      return "bg-amber-50 text-amber-700 border border-amber-200/70";
    }
    return "bg-rose-50 text-rose-700 border border-rose-200/70";
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
              Access Control
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Manage door lock permissions, active tenant PINs, and temporary visitor passes.
            </p>
          </div>
          <Link href="/admin/smartlocks">
            <Button variant="outline" size="sm" className="h-8 text-xs">
              Sync &amp; Manage Hardware
            </Button>
          </Link>
        </div>

        {/* KPI STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Total Door Locks</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
              {stats.totalUnits}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Online Hardware</p>
            <p className="text-xl font-semibold text-emerald-700 tabular-nums mt-0.5">
              {stats.onlineUnits}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Active Tenant Access</p>
            <p className="text-xl font-semibold text-zinc-900 tabular-nums mt-0.5">
              {stats.activeGrants}
            </p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-lg px-4 py-3">
            <p className="text-[11px] font-medium text-zinc-500">Grace / Revoked / Offline</p>
            <p className="text-xl font-semibold text-rose-700 tabular-nums mt-0.5">
              {stats.graceOrRevoked + stats.offlineOrLow}
            </p>
          </div>
        </div>

        {/* TABS + FILTERS + TABLE */}
        <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-2.5 border-b border-zinc-200/70 bg-zinc-50/40">
            <Tabs
              value={perspective}
              onValueChange={(v) => {
                setPerspective(v as "unit" | "tenant");
                setSearchQuery("");
              }}
            >
              <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md">
                <TabsTrigger value="unit" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm gap-1.5">
                  <HugeiconsIcon icon={GridIcon} size={13} />
                  By Unit ({initialUnits.length})
                </TabsTrigger>
                <TabsTrigger value="tenant" className="text-xs px-3 h-7 data-[state=active]:bg-white rounded-sm gap-1.5">
                  <HugeiconsIcon icon={UserGroupIcon} size={13} />
                  By Tenant ({initialTenants.length})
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
                  placeholder={
                    perspective === "unit"
                      ? "Search lock, property, tenant..."
                      : "Search tenant, property, PIN..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs bg-white border-zinc-200/80"
                />
              </div>

              {perspective === "unit" ? (
                <Select value={unitFilter} onValueChange={(v) => setUnitFilter(v as any)}>
                  <SelectTrigger className="w-full sm:w-[140px] h-8 text-xs bg-white border-zinc-200/80">
                    <SelectValue placeholder="All Units" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Units</SelectItem>
                    <SelectItem value="occupied">Occupied</SelectItem>
                    <SelectItem value="vacant">Vacant</SelectItem>
                    <SelectItem value="offline">Offline</SelectItem>
                    <SelectItem value="low_battery">Low Battery</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <Select value={tenantFilter} onValueChange={(v) => setTenantFilter(v as any)}>
                  <SelectTrigger className="w-full sm:w-[155px] h-8 text-xs bg-white border-zinc-200/80">
                    <SelectValue placeholder="All Access" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Access</SelectItem>
                    <SelectItem value="Access_Granted">Access Granted</SelectItem>
                    <SelectItem value="Grace_Period_Override">Grace Period</SelectItem>
                    <SelectItem value="Manually_Revoked">Revoked / Expired</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {perspective === "unit" ? (
            <Table>
              <TableHeader className="bg-zinc-50/60">
                <TableRow className="border-zinc-200/70 hover:bg-transparent">
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Lock / Property</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Occupancy</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Hardware</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Door PIN</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUnits.map((unit) => (
                  <TableRow
                    key={unit.id}
                    className="border-zinc-200/60 hover:bg-zinc-50/60 cursor-pointer"
                    onClick={() => {
                      setGeneratedTempPin(null);
                      setSelectedUnit(unit);
                    }}
                  >
                    <TableCell className="py-3 align-middle">
                      <p className="text-xs font-semibold text-zinc-900">{unit.lockName}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {unit.propertyName} · {unit.location}
                      </p>
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${
                          unit.occupancy === "Occupied"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                            : "bg-zinc-100 text-zinc-600 border-zinc-200/80"
                        }`}
                      >
                        {unit.occupancy}
                      </Badge>
                      {unit.tenantName && (
                        <p className="text-[11px] text-zinc-500 mt-0.5">{unit.tenantName}</p>
                      )}
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      <div className="flex items-center gap-3 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            unit.connection === "Online" ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          <HugeiconsIcon
                            icon={unit.connection === "Online" ? Wifi01Icon : WifiDisconnected01Icon}
                            size={13}
                          />
                          {unit.connection}
                        </span>
                        <span className="inline-flex items-center gap-1 text-zinc-600 tabular-nums">
                          <HugeiconsIcon icon={BatteryFullIcon} size={13} className="text-zinc-400" />
                          {unit.batteryLevel}%
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      {unit.assignedPin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <code className="text-xs font-mono bg-zinc-100 px-2 py-0.5 rounded text-zinc-800">
                            {revealedPins[unit.id] ? unit.assignedPin : "••••••"}
                          </code>
                          <button
                            onClick={(e) => togglePin(unit.id, e)}
                            className="p-1 text-zinc-400 hover:text-zinc-800"
                            title="Toggle PIN"
                          >
                            <HugeiconsIcon
                              icon={revealedPins[unit.id] ? ViewOffIcon : ViewIcon}
                              size={13}
                            />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-400">Unassigned</span>
                      )}
                    </TableCell>

                    <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={unit.connection !== "Online" || isPending}
                          onClick={() => handleRemoteUnlock(unit.tuyaDeviceId)}
                          className="h-7 px-2.5 text-[11px] font-medium"
                        >
                          Unlock
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            setGeneratedTempPin(null);
                            setSelectedUnit(unit);
                          }}
                          className="h-7 px-2.5 text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 text-white"
                        >
                          Inspect
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredUnits.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-xs text-zinc-500">
                      No door locks match your filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader className="bg-zinc-50/60">
                <TableRow className="border-zinc-200/70 hover:bg-transparent">
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Tenant</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Property</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Door PIN</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9">Access Status</TableHead>
                  <TableHead className="font-medium text-zinc-500 text-xs h-9 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.map((tenant) => (
                  <TableRow
                    key={tenant.id}
                    className="border-zinc-200/60 hover:bg-zinc-50/60 cursor-pointer"
                    onClick={() => setSelectedTenant(tenant)}
                  >
                    <TableCell className="py-3 align-middle">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8 border border-zinc-200/70">
                          <AvatarImage src={tenant.user.profilePicture} />
                          <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                            {tenant.user.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 truncate">
                            {tenant.user.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {tenant.user.phone || tenant.user.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      <p className="text-xs font-medium text-zinc-900">{tenant.unit.propertyName}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">{tenant.unit.location}</p>
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      {tenant.assignedPin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <code className="text-xs font-mono bg-zinc-100 px-2 py-0.5 rounded text-zinc-800">
                            {revealedPins[tenant.id] ? tenant.assignedPin : "••••••"}
                          </code>
                          <button
                            onClick={(e) => togglePin(tenant.id, e)}
                            className="p-1 text-zinc-400 hover:text-zinc-800"
                          >
                            <HugeiconsIcon
                              icon={revealedPins[tenant.id] ? ViewOffIcon : ViewIcon}
                              size={13}
                            />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-400">No PIN</span>
                      )}
                    </TableCell>

                    <TableCell className="py-3 align-middle">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0 rounded text-[10px] font-medium h-5 ${getAccessBadge(
                          tenant.accessRights
                        )}`}
                      >
                        {tenant.accessRights.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3 align-middle text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedTenant(tenant)}
                        className="h-7 px-2.5 text-[11px] font-medium"
                      >
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredTenants.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-xs text-zinc-500">
                      No tenant access records match your filters.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {/* UNIT INSPECTOR SHEET */}
      <Sheet open={!!selectedUnit} onOpenChange={(open) => !open && setSelectedUnit(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans">
          {selectedUnit && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-1.5">
                <div className="flex items-center justify-between pr-6">
                  <SheetTitle className="text-base font-semibold text-zinc-900">
                    {selectedUnit.lockName}
                  </SheetTitle>
                  <Badge
                    variant="outline"
                    className={`text-[10px] h-5 ${
                      selectedUnit.connection === "Online"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                    }`}
                  >
                    {selectedUnit.connection}
                  </Badge>
                </div>
                <SheetDescription className="text-xs text-zinc-500">
                  {selectedUnit.propertyName} · ID: <span className="font-mono">{selectedUnit.tuyaDeviceId}</span>
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="p-4 rounded-lg border border-zinc-200/80 bg-white flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-zinc-900">Remote Door Control</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Battery: {selectedUnit.batteryLevel}% · {selectedUnit.occupancy}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={selectedUnit.connection !== "Online" || isPending}
                      onClick={() => handleRemoteUnlock(selectedUnit.tuyaDeviceId)}
                      className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white"
                    >
                      <HugeiconsIcon icon={Key01Icon} size={13} className="mr-1.5" />
                      Unlock Door
                    </Button>
                    {selectedUnit.activeLeaseId && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={selectedUnit.connection !== "Online" || isPending}
                        onClick={() =>
                          handleResetPin(selectedUnit.tuyaDeviceId, selectedUnit.activeLeaseId!)
                        }
                        className="h-8 text-xs"
                      >
                        <HugeiconsIcon icon={Refresh01Icon} size={13} className="mr-1.5" />
                        Reset PIN
                      </Button>
                    )}
                  </div>
                </div>

                {/* ISSUE TEMP PIN */}
                <div className="p-4 rounded-lg border border-zinc-200/80 bg-zinc-50/40 space-y-3">
                  <p className="text-xs font-semibold text-zinc-900">Issue Temporary Pass</p>
                  {generatedTempPin ? (
                    <div className="p-4 bg-white border border-zinc-200 rounded-lg text-center space-y-1">
                      <p className="text-[11px] text-zinc-500">Generated Access Code</p>
                      <p className="font-mono text-2xl font-bold tracking-widest text-zinc-900">
                        {generatedTempPin}
                      </p>
                      <button
                        onClick={() => setGeneratedTempPin(null)}
                        className="text-xs text-zinc-500 underline mt-1"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-12 gap-2">
                      <Input
                        placeholder="e.g. Cleaner"
                        value={vendorName}
                        onChange={(e) => setVendorName(e.target.value)}
                        className="col-span-6 h-8 text-xs bg-white"
                      />
                      <Select
                        value={String(vendorHours)}
                        onValueChange={(v) => setVendorHours(Number(v))}
                      >
                        <SelectTrigger className="col-span-3 h-8 text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1h</SelectItem>
                          <SelectItem value="2">2h</SelectItem>
                          <SelectItem value="4">4h</SelectItem>
                          <SelectItem value="24">24h</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        disabled={selectedUnit.connection !== "Online" || isPending}
                        onClick={() => handleGenerateTempPin(selectedUnit.tuyaDeviceId)}
                        className="col-span-3 h-8 text-xs bg-zinc-900 text-white"
                      >
                        Create
                      </Button>
                    </div>
                  )}
                </div>

                {/* ACTIVE TEMP PINS */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-900">Active Temporary PINs</p>
                  {selectedUnit.activeTempPins.length > 0 ? (
                    selectedUnit.activeTempPins.map((pin) => (
                      <div
                        key={pin.pinId}
                        className="flex items-center justify-between p-3 rounded-lg border border-zinc-200/80 bg-white text-xs"
                      >
                        <div>
                          <p className="font-medium text-zinc-900">{pin.name}</p>
                          <p className="text-[11px] text-zinc-500 inline-flex items-center gap-1 mt-0.5">
                            <HugeiconsIcon icon={Clock01Icon} size={11} />
                            Expires {new Date(pin.expiresAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <code className="bg-zinc-100 px-2 py-0.5 rounded font-mono text-zinc-700">
                            {pin.pinMasked}
                          </code>
                          <button
                            onClick={() =>
                              handleRevokeTempPin(selectedUnit.tuyaDeviceId, pin.pinId)
                            }
                            disabled={isPending}
                            className="text-rose-600 hover:underline font-medium"
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-500 py-6 text-center border border-dashed border-zinc-200 rounded-lg">
                      No active temporary passes.
                    </p>
                  )}
                </div>
              </div>

              {selectedUnit.listingSlug && (
                <div className="p-4 border-t border-zinc-200/80 bg-zinc-50/50 flex justify-end">
                  <Link href={`/admin/properties/${selectedUnit.listingSlug}`} target="_blank">
                    <Button variant="outline" size="sm" className="h-8 text-xs">
                      View Property <HugeiconsIcon icon={LinkSquare01Icon} size={12} className="ml-1.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* TENANT ACCESS INSPECTOR SHEET */}
      <Sheet open={!!selectedTenant} onOpenChange={(open) => !open && setSelectedTenant(null)}>
        <SheetContent side="right" className="w-full sm:max-w-lg p-0 bg-white border-l border-zinc-200 flex flex-col font-sans">
          {selectedTenant && (
            <>
              <SheetHeader className="px-6 py-4 border-b border-zinc-200/80 bg-zinc-50/50 space-y-1.5">
                <div className="flex items-center justify-between pr-6">
                  <SheetTitle className="text-base font-semibold text-zinc-900">
                    {selectedTenant.user.name}
                  </SheetTitle>
                  <Badge
                    variant="outline"
                    className={`text-[10px] h-5 ${getAccessBadge(selectedTenant.accessRights)}`}
                  >
                    {selectedTenant.accessRights.replace(/_/g, " ")}
                  </Badge>
                </div>
                <SheetDescription className="text-xs text-zinc-500">
                  {selectedTenant.unit.propertyName} · {selectedTenant.user.email}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="p-4 rounded-lg border border-zinc-200/80 bg-white space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Door PIN</span>
                    <span className="font-mono font-semibold tracking-widest text-zinc-900">
                      {selectedTenant.assignedPin || "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Lease Status</span>
                    <span className="font-medium text-zinc-900">{selectedTenant.leaseStatus}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Account Status</span>
                    <span className="font-medium text-zinc-900">{selectedTenant.user.accountStatus}</span>
                  </div>
                </div>

                {selectedTenant.tuyaDeviceId && (
                  <div className="p-4 rounded-lg border border-zinc-200/80 bg-zinc-50/40 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={!selectedTenant.lockOnline || isPending}
                      onClick={() => handleRemoteUnlock(selectedTenant.tuyaDeviceId!)}
                      className="h-8 text-xs bg-zinc-900 text-white"
                    >
                      Unlock Door
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!selectedTenant.lockOnline || isPending}
                      onClick={() =>
                        handleResetPin(selectedTenant.tuyaDeviceId!, selectedTenant.id)
                      }
                      className="h-8 text-xs"
                    >
                      Reset Door PIN
                    </Button>
                  </div>
                )}

                <div className="p-4 rounded-lg border border-zinc-200/80 bg-white flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-zinc-900">Portal Account Access</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Suspend or restore tenant portal permissions.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      handleToggleAccount(selectedTenant.userId, selectedTenant.user.accountStatus)
                    }
                    className={`h-8 text-xs ${
                      selectedTenant.user.accountStatus === "Active"
                        ? "text-rose-600 border-rose-200 hover:bg-rose-50"
                        : ""
                    }`}
                  >
                    {selectedTenant.user.accountStatus === "Active" ? "Suspend" : "Restore"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
