"use client";

import {
  Add01Icon,
  Cancel01Icon,
  Loading03Icon,
  MoreHorizontalIcon,
  Search01Icon,
  Shield02Icon,
  Tick02Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  cancelInvitation,
  inviteTeamMemberAction,
  removeTeamMemberAction,
  resendInvitationAction,
  toggleTeamAccountStatus,
  updateTeamMemberRole,
} from "@/actions/admin/invitation.action";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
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
  SheetDescription,
  SheetHeader,
  SheetTitle,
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

// --- TYPES ---
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  profilePicture?: string;
  role: "Admin" | "Manager";
  accountStatus: "Active" | "Suspended" | "Pending_Invite";
  lastActive?: string;
}

interface ManageTeamClientProps {
  data: TeamMember[];
}

type TeamTab = "team" | "pending" | "suspended" | "all";

const ROLE_META: Record<
  TeamMember["role"],
  { label: string; badgeClass: string; summary: string }
> = {
  Admin: {
    label: "Administrator",
    badgeClass: "bg-zinc-900 text-white border-zinc-900",
    summary:
      "Full system access including financial ledger, global settings, and role management.",
  },
  Manager: {
    label: "Manager",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200/80",
    summary:
      "Can view tenants, approve KYC, and manage smart locks. Cannot view overall financials.",
  },
};

const STATUS_META: Record<
  TeamMember["accountStatus"],
  { label: string; badgeClass: string; dotClass: string }
> = {
  Active: {
    label: "Active",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  Pending_Invite: {
    label: "Pending Invite",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
    dotClass: "bg-amber-500",
  },
  Suspended: {
    label: "Suspended",
    badgeClass: "bg-red-50 text-red-700 border-red-200/80",
    dotClass: "bg-red-500",
  },
};

export default function ManageTeamClient({ data }: ManageTeamClientProps) {
  const [activeTab, setActiveTab] = useState<TeamTab>("team");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [isPending, startTransition] = useTransition();

  // Inspector Sheet State
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);

  // Invite Modal State
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"Admin" | "Manager">("Manager");

  // Edit Role Modal State
  const [isEditRoleOpen, setIsEditRoleOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState<TeamMember | null>(null);
  const [newRole, setNewRole] = useState<"Admin" | "Manager">("Manager");

  // Universal Confirmation State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    actionText: string;
    isDestructive: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    actionText: "Confirm",
    isDestructive: false,
    onConfirm: () => {},
  });

  const openConfirm = (config: Omit<typeof confirmDialog, "isOpen">) => {
    setConfirmDialog({ ...config, isOpen: true });
  };

  // KPI & Tab Counts
  const counts = useMemo(() => {
    let active = 0;
    let pending = 0;
    let suspended = 0;
    let admins = 0;
    let managers = 0;

    for (const member of data) {
      if (member.accountStatus === "Active") active += 1;
      else if (member.accountStatus === "Pending_Invite") pending += 1;
      else if (member.accountStatus === "Suspended") suspended += 1;

      if (member.role === "Admin") admins += 1;
      else managers += 1;
    }

    return {
      total: data.length,
      active,
      pending,
      suspended,
      admins,
      managers,
    };
  }, [data]);

  // Search & Filter implementation
  const filteredData = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return data.filter((member) => {
      const matchesTab =
        activeTab === "all"
          ? true
          : activeTab === "team"
            ? member.accountStatus === "Active"
            : activeTab === "pending"
              ? member.accountStatus === "Pending_Invite"
              : member.accountStatus === "Suspended";

      const matchesSearch =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query);

      const matchesRole = roleFilter === "all" || member.role === roleFilter;

      return matchesTab && matchesSearch && matchesRole;
    });
  }, [data, activeTab, searchQuery, roleFilter]);

  const hasActiveFilters = searchQuery.trim().length > 0 || roleFilter !== "all";

  // --- ACTIONS ---
  const handleToggleStatus = (userId: string, currentStatus: string) => {
    startTransition(async () => {
      const result = await toggleTeamAccountStatus(userId, currentStatus);
      if (result.success) {
        toast.success(result.message);
        setSelectedMember(null);
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleCancelInvite = (inviteId: string) => {
    startTransition(async () => {
      const result = await cancelInvitation(inviteId);
      if (result.success) {
        toast.success(result.message);
        setSelectedMember(null);
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleResendInvite = (inviteId: string) => {
    startTransition(async () => {
      const result = await resendInvitationAction(inviteId);
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleRemoveUser = (userId: string) => {
    startTransition(async () => {
      const result = await removeTeamMemberAction(userId);
      if (result.success) {
        toast.success(result.message);
        setSelectedMember(null);
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleInviteUser = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await inviteTeamMemberAction(inviteEmail, inviteRole);

      if (result.success) {
        toast.success(result.message);
        setIsInviteOpen(false);
        setInviteEmail("");
        setInviteRole("Manager");
      } else {
        toast.error(result.error);
      }
    });
  };

  const handleOpenEditRole = (member: TeamMember) => {
    setMemberToEdit(member);
    setNewRole(member.role);
    setIsEditRoleOpen(true);
  };

  const handleUpdateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToEdit) return;

    startTransition(async () => {
      const result = await updateTeamMemberRole(memberToEdit.id, newRole);

      if (result.success) {
        toast.success(result.message);
        setIsEditRoleOpen(false);
        setMemberToEdit(null);
        setSelectedMember((prev) =>
          prev && prev.id === memberToEdit.id ? { ...prev, role: newRole } : prev,
        );
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans">
      <div className="max-w-[1440px] mx-auto pt-6 space-y-5">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900 tracking-tight">
              Team &amp; Access Control
            </h1>
            <p className="text-xs text-zinc-500 mt-0.5">
              Manage administrative staff, system roles, account status, and pending invitations.
            </p>
          </div>

          <Button
            onClick={() => setIsInviteOpen(true)}
            className="h-9 px-3.5 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md shadow-none shrink-0"
          >
            <HugeiconsIcon icon={Add01Icon} size={14} className="mr-1.5" />
            Invite Member
          </Button>
        </div>

        {/* KPI STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-zinc-200/80 rounded-lg p-4">
            <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
              Total Staff
            </p>
            <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
              {counts.total}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              {counts.admins} admins · {counts.managers} managers
            </p>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-lg p-4">
            <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
              Active Members
            </p>
            <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
              {counts.active}
            </p>
            <p className="text-[11px] text-emerald-600 mt-1">
              Currently enabled
            </p>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-lg p-4">
            <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
              Pending Invites
            </p>
            <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
              {counts.pending}
            </p>
            <p className="text-[11px] text-amber-600 mt-1">
              Awaiting acceptance
            </p>
          </div>

          <div className="bg-white border border-zinc-200/80 rounded-lg p-4">
            <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
              Suspended
            </p>
            <p className="text-2xl font-semibold text-zinc-900 mt-1 tabular-nums">
              {counts.suspended}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Access restricted
            </p>
          </div>
        </div>

        {/* UNIFIED TABLE CARD */}
        <div className="bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
          {/* TOOLBAR */}
          <div className="px-4 py-3 border-b border-zinc-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <Tabs
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as TeamTab)}
              className="w-full lg:w-auto"
            >
              <TabsList className="h-8 bg-zinc-100/80 border border-zinc-200/60 p-0.5 rounded-md w-full lg:w-auto overflow-x-auto overflow-y-hidden hide-scrollbar justify-start">
                <TabsTrigger
                  value="team"
                  className="text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs rounded-sm px-3 h-7"
                >
                  Active Team
                  <span className="ml-1.5 text-[10px] text-zinc-500 tabular-nums">
                    {counts.active}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="pending"
                  className="text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs rounded-sm px-3 h-7"
                >
                  Pending Invites
                  <span className="ml-1.5 text-[10px] text-zinc-500 tabular-nums">
                    {counts.pending}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="suspended"
                  className="text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs rounded-sm px-3 h-7"
                >
                  Suspended
                  <span className="ml-1.5 text-[10px] text-zinc-500 tabular-nums">
                    {counts.suspended}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="all"
                  className="text-xs font-medium data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs rounded-sm px-3 h-7"
                >
                  All
                  <span className="ml-1.5 text-[10px] text-zinc-500 tabular-nums">
                    {counts.total}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <Input
                  placeholder="Search name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-full sm:w-[220px] pl-8 text-xs bg-zinc-50/60 border-zinc-200/80 focus-visible:ring-1 focus-visible:ring-zinc-400 shadow-none"
                />
              </div>

              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="h-8 w-[140px] text-xs bg-zinc-50/60 border-zinc-200/80 shadow-none">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All Roles
                  </SelectItem>
                  <SelectItem value="Admin" className="text-xs">
                    Administrators
                  </SelectItem>
                  <SelectItem value="Manager" className="text-xs">
                    Managers
                  </SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setRoleFilter("all");
                  }}
                  className="h-8 px-2.5 text-xs text-zinc-500 hover:text-zinc-900"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={13} className="mr-1" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* DATA TABLE */}
          <Table>
            <TableHeader className="bg-zinc-50/70">
              <TableRow className="border-zinc-200/80 hover:bg-transparent">
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 h-9 pl-4">
                  Team Member
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 h-9">
                  Role
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 h-9">
                  Status
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 h-9 hidden md:table-cell">
                  Last Active
                </TableHead>
                <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 h-9 text-right pr-4">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((member) => {
                const statusMeta = STATUS_META[member.accountStatus];
                const roleMeta = ROLE_META[member.role];

                return (
                  <TableRow
                    key={member.id}
                    onClick={() => setSelectedMember(member)}
                    className="border-zinc-200/60 hover:bg-zinc-50/80 transition-colors cursor-pointer"
                  >
                    <TableCell className="py-3 pl-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          className={`h-8 w-8 border border-zinc-200/80 ${
                            member.accountStatus === "Suspended"
                              ? "opacity-50 grayscale"
                              : ""
                          }`}
                        >
                          <AvatarImage src={member.profilePicture} />
                          <AvatarFallback className="bg-zinc-100 text-zinc-700 text-xs font-medium">
                            {member.name ? (
                              member.name.charAt(0).toUpperCase()
                            ) : (
                              <HugeiconsIcon icon={UserCircleIcon} size={14} />
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              member.accountStatus === "Suspended"
                                ? "text-zinc-400 line-through"
                                : "text-zinc-900"
                            }`}
                          >
                            {member.name || "Pending User"}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {member.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="py-3">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0.5 rounded-sm font-medium text-[11px] ${roleMeta.badgeClass}`}
                      >
                        {member.role}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0.5 rounded-sm font-medium text-[11px] inline-flex items-center gap-1.5 ${statusMeta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3 hidden md:table-cell">
                      <span className="text-xs text-zinc-500">
                        {member.lastActive || "Never"}
                      </span>
                    </TableCell>

                    <TableCell
                      className="py-3 pr-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-zinc-400 hover:text-zinc-900"
                          >
                            <HugeiconsIcon icon={MoreHorizontalIcon} size={16} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-48 rounded-lg shadow-sm border-zinc-200/80 p-1"
                        >
                          <DropdownMenuItem
                            onClick={() => setSelectedMember(member)}
                            className="text-xs cursor-pointer rounded-md"
                          >
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-zinc-100" />

                          {member.accountStatus === "Pending_Invite" ? (
                            <>
                              <DropdownMenuItem
                                onClick={() => handleResendInvite(member.id)}
                                className="text-xs cursor-pointer rounded-md"
                              >
                                Resend Invitation
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  openConfirm({
                                    title: "Cancel Invitation",
                                    description: `Are you sure you want to cancel the pending invitation for ${member.email}? The link will no longer work.`,
                                    actionText: "Cancel Invite",
                                    isDestructive: true,
                                    onConfirm: () =>
                                      handleCancelInvite(member.id),
                                  })
                                }
                                className="text-xs cursor-pointer text-red-600 focus:text-red-700 focus:bg-red-50 rounded-md"
                              >
                                Cancel Invitation
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <>
                              <DropdownMenuItem
                                onClick={() => handleOpenEditRole(member)}
                                className="text-xs cursor-pointer rounded-md"
                              >
                                Edit Role
                              </DropdownMenuItem>

                              {member.accountStatus === "Active" ? (
                                <DropdownMenuItem
                                  onClick={() =>
                                    openConfirm({
                                      title: "Suspend User Access",
                                      description: `Are you sure you want to suspend ${member.name}? They will immediately lose access to the dashboard.`,
                                      actionText: "Suspend Access",
                                      isDestructive: true,
                                      onConfirm: () =>
                                        handleToggleStatus(
                                          member.id,
                                          member.accountStatus,
                                        ),
                                    })
                                  }
                                  className="text-xs cursor-pointer text-amber-700 focus:text-amber-800 focus:bg-amber-50 rounded-md"
                                >
                                  Suspend Access
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() =>
                                    openConfirm({
                                      title: "Restore User Access",
                                      description: `Are you sure you want to restore access for ${member.name}? They will regain their previous permissions.`,
                                      actionText: "Restore Access",
                                      isDestructive: false,
                                      onConfirm: () =>
                                        handleToggleStatus(
                                          member.id,
                                          member.accountStatus,
                                        ),
                                    })
                                  }
                                  className="text-xs cursor-pointer text-emerald-700 focus:text-emerald-800 focus:bg-emerald-50 rounded-md"
                                >
                                  Restore Access
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuSeparator className="bg-zinc-100" />
                              <DropdownMenuItem
                                onClick={() =>
                                  openConfirm({
                                    title: "Revoke & Remove User",
                                    description: `This action is permanent. ${member.name} will be removed from the team and all active sessions will be terminated.`,
                                    actionText: "Remove User",
                                    isDestructive: true,
                                    onConfirm: () =>
                                      handleRemoveUser(member.id),
                                  })
                                }
                                className="text-xs cursor-pointer text-red-600 focus:text-red-700 focus:bg-red-50 rounded-md"
                              >
                                Revoke &amp; Remove User
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}

              {filteredData.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-32 text-center text-zinc-500 text-xs"
                  >
                    {activeTab === "pending"
                      ? "No pending invitations match your filters."
                      : activeTab === "suspended"
                        ? "No suspended team members match your filters."
                        : "No team members found."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* MEMBER INSPECTOR SHEET */}
      <Sheet
        open={Boolean(selectedMember)}
        onOpenChange={(open) => {
          if (!open) setSelectedMember(null);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-[440px] p-0 flex flex-col bg-white border-l border-zinc-200/80"
        >
          {selectedMember && (
            <>
              <SheetHeader className="px-6 py-5 border-b border-zinc-200/80 text-left">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11 border border-zinc-200/80">
                    <AvatarImage src={selectedMember.profilePicture} />
                    <AvatarFallback className="bg-zinc-100 text-zinc-700 text-sm font-medium">
                      {selectedMember.name
                        ? selectedMember.name.charAt(0).toUpperCase()
                        : "P"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="text-base font-semibold text-zinc-900 truncate">
                      {selectedMember.name || "Pending User"}
                    </SheetTitle>
                    <SheetDescription className="text-xs text-zinc-500 truncate">
                      {selectedMember.email}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border border-zinc-200/80 bg-zinc-50/50">
                    <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                      Role
                    </p>
                    <div className="mt-1.5">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0.5 rounded-sm font-medium text-[11px] ${
                          ROLE_META[selectedMember.role].badgeClass
                        }`}
                      >
                        {selectedMember.role}
                      </Badge>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-zinc-200/80 bg-zinc-50/50">
                    <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                      Status
                    </p>
                    <div className="mt-1.5">
                      <Badge
                        variant="outline"
                        className={`px-2 py-0.5 rounded-sm font-medium text-[11px] inline-flex items-center gap-1.5 ${
                          STATUS_META[selectedMember.accountStatus].badgeClass
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            STATUS_META[selectedMember.accountStatus].dotClass
                          }`}
                        />
                        {STATUS_META[selectedMember.accountStatus].label}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-zinc-200/80 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                    <HugeiconsIcon icon={Shield02Icon} size={15} />
                    Permissions Scope
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {ROLE_META[selectedMember.role].summary}
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-zinc-200/80 space-y-2">
                  <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                    Activity
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500">Last Active</span>
                    <span className="font-medium text-zinc-900">
                      {selectedMember.lastActive || "Never"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500">Record ID</span>
                    <span className="font-mono text-[11px] text-zinc-600">
                      {selectedMember.id}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-zinc-200/80 bg-zinc-50/60 flex flex-wrap items-center gap-2">
                {selectedMember.accountStatus === "Pending_Invite" ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleResendInvite(selectedMember.id)}
                      className="h-8 text-xs flex-1"
                    >
                      Resend Invite
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        openConfirm({
                          title: "Cancel Invitation",
                          description: `Are you sure you want to cancel the pending invitation for ${selectedMember.email}? The link will no longer work.`,
                          actionText: "Cancel Invite",
                          isDestructive: true,
                          onConfirm: () =>
                            handleCancelInvite(selectedMember.id),
                        })
                      }
                      className="h-8 text-xs flex-1"
                    >
                      Cancel Invite
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEditRole(selectedMember)}
                      className="h-8 text-xs flex-1"
                    >
                      Edit Role
                    </Button>
                    {selectedMember.accountStatus === "Active" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          openConfirm({
                            title: "Suspend User Access",
                            description: `Are you sure you want to suspend ${selectedMember.name}? They will immediately lose access to the dashboard.`,
                            actionText: "Suspend Access",
                            isDestructive: true,
                            onConfirm: () =>
                              handleToggleStatus(
                                selectedMember.id,
                                selectedMember.accountStatus,
                              ),
                          })
                        }
                        className="h-8 text-xs flex-1 text-amber-700 border-amber-200 hover:bg-amber-50"
                      >
                        Suspend
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          openConfirm({
                            title: "Restore User Access",
                            description: `Are you sure you want to restore access for ${selectedMember.name}? They will regain their previous permissions.`,
                            actionText: "Restore Access",
                            isDestructive: false,
                            onConfirm: () =>
                              handleToggleStatus(
                                selectedMember.id,
                                selectedMember.accountStatus,
                              ),
                          })
                        }
                        className="h-8 text-xs flex-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      >
                        Restore
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        openConfirm({
                          title: "Revoke & Remove User",
                          description: `This action is permanent. ${selectedMember.name} will be removed from the team and all active sessions will be terminated.`,
                          actionText: "Remove User",
                          isDestructive: true,
                          onConfirm: () => handleRemoveUser(selectedMember.id),
                        })
                      }
                      className="h-8 text-xs w-full"
                    >
                      Revoke &amp; Remove User
                    </Button>
                  </>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* UNIVERSAL CONFIRMATION DIALOG */}
      <AlertDialog
        open={confirmDialog.isOpen}
        onOpenChange={(open) =>
          setConfirmDialog((prev) => ({ ...prev, isOpen: open }))
        }
      >
        <AlertDialogContent className="p-0 overflow-hidden rounded-lg border-zinc-200/80">
          <div className="p-6 pb-4">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-semibold text-zinc-900">
                {confirmDialog.title}
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-zinc-500 leading-relaxed mt-1.5">
                {confirmDialog.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200/80 sm:justify-end gap-2">
            <AlertDialogCancel className="mt-0 h-8 text-xs border-zinc-200/80 shadow-none">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDialog.onConfirm();
                setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
              }}
              className={`h-8 text-xs min-w-[110px] ${
                confirmDialog.isDestructive
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              {confirmDialog.actionText}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* INVITE DIALOG */}
      <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
        <DialogContent className="sm:max-w-[440px] p-0 overflow-hidden rounded-lg border-zinc-200/80">
          <form onSubmit={handleInviteUser}>
            <div className="px-6 pt-5 pb-4 border-b border-zinc-200/80">
              <DialogTitle className="text-base font-semibold text-zinc-900">
                Invite Team Member
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 mt-1">
                They will receive an email with a secure link to join the dashboard.
              </DialogDescription>
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-700 block">
                  Email Address
                </label>
                <Input
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="h-9 text-xs border-zinc-200/80 bg-zinc-50/50 focus-visible:ring-1 focus-visible:ring-zinc-900 focus-visible:bg-white shadow-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-700 block">
                  System Role
                </label>
                <div className="grid gap-2.5">
                  {(["Manager", "Admin"] as const).map((roleOption) => {
                    const selected = inviteRole === roleOption;
                    return (
                      <label
                        key={roleOption}
                        className={`relative flex cursor-pointer rounded-lg border p-3.5 transition-colors hover:bg-zinc-50 ${
                          selected
                            ? "border-zinc-900 bg-zinc-50/80 ring-1 ring-zinc-900"
                            : "border-zinc-200/80 bg-white"
                        }`}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={roleOption}
                          className="sr-only"
                          checked={selected}
                          onChange={() => setInviteRole(roleOption)}
                        />
                        <div className="flex w-full items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-zinc-900 block">
                              {ROLE_META[roleOption].label}
                            </span>
                            <span className="text-[11px] text-zinc-500 leading-relaxed block">
                              {ROLE_META[roleOption].summary}
                            </span>
                          </div>
                          <div
                            className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                              selected
                                ? "border-zinc-900 bg-zinc-900"
                                : "border-zinc-300"
                            }`}
                          >
                            {selected && (
                              <HugeiconsIcon
                                icon={Tick02Icon}
                                size={10}
                                className="text-white"
                              />
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200/80 sm:justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsInviteOpen(false)}
                className="h-8 text-xs text-zinc-600 hover:text-zinc-900"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white min-w-[110px]"
              >
                {isPending ? (
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={14}
                    className="animate-spin"
                  />
                ) : (
                  "Send Invitation"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT ROLE DIALOG */}
      <Dialog open={isEditRoleOpen} onOpenChange={setIsEditRoleOpen}>
        <DialogContent className="sm:max-w-[440px] p-0 overflow-hidden bg-white rounded-lg border border-zinc-200/80 font-sans">
          <form onSubmit={handleUpdateRole}>
            <div className="px-6 pt-5 pb-4 border-b border-zinc-200/80">
              <DialogTitle className="text-base font-semibold text-zinc-900">
                Edit System Role
              </DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 mt-1">
                Change permission level for{" "}
                <span className="font-semibold text-zinc-900">
                  {memberToEdit?.name}
                </span>
                .
              </DialogDescription>
            </div>

            <div className="p-6 space-y-3">
              <label className="text-xs font-medium text-zinc-700 block">
                System Role
              </label>
              <div className="grid gap-2.5">
                {(["Manager", "Admin"] as const).map((roleOption) => {
                  const selected = newRole === roleOption;
                  return (
                    <label
                      key={roleOption}
                      className={`relative flex cursor-pointer rounded-lg border p-3.5 transition-colors hover:bg-zinc-50 ${
                        selected
                          ? "border-zinc-900 bg-zinc-50/80 ring-1 ring-zinc-900"
                          : "border-zinc-200/80 bg-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="edit-role"
                        value={roleOption}
                        className="sr-only"
                        checked={selected}
                        onChange={() => setNewRole(roleOption)}
                      />
                      <div className="flex w-full items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-zinc-900 block">
                            {ROLE_META[roleOption].label}
                          </span>
                          <span className="text-[11px] text-zinc-500 leading-relaxed block">
                            {ROLE_META[roleOption].summary}
                          </span>
                        </div>
                        <div
                          className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                            selected
                              ? "border-zinc-900 bg-zinc-900"
                              : "border-zinc-300"
                          }`}
                        >
                          {selected && (
                            <HugeiconsIcon
                              icon={Tick02Icon}
                              size={10}
                              className="text-white"
                            />
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200/80 sm:justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsEditRoleOpen(false)}
                className="h-8 text-xs text-zinc-600 hover:text-zinc-900"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending || newRole === memberToEdit?.role}
                className="h-8 text-xs bg-zinc-900 hover:bg-zinc-800 text-white min-w-[110px]"
              >
                {isPending ? (
                  <HugeiconsIcon
                    icon={Loading03Icon}
                    size={14}
                    className="animate-spin"
                  />
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
