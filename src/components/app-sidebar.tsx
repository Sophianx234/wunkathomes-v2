"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";

import { NavMain } from "@/components/nav-main";
import { NavSecondary } from "@/components/nav-secondary";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  DashboardSquare01Icon,
  Building01Icon,
  UserGroupIcon,
  File01Icon,
  Wallet01Icon,
  Calendar01Icon,
  LockIcon,
  Settings05Icon,
  HelpCircleIcon,
  MessageMultiple01Icon,
  SparklesIcon,
  Shield02Icon,
} from "@hugeicons/core-free-icons";

// --- TYPES ---
interface AuthenticatedUser {
  name: string;
  email: string;
  avatar: string;
}

export interface SidebarBadgeCounts {
  tenants?: number;
  tours?: number;
  inquiries?: number;
  transactions?: number;
  smartlocks?: number;
  maintenance?: number;
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: AuthenticatedUser;
  badgeCounts?: SidebarBadgeCounts;
}

const data = {
  navMain: [
    {
      title: "Platform",
      items: [
        {
          title: "Dashboard",
          url: "/admin/overview",
          icon: <HugeiconsIcon icon={DashboardSquare01Icon} strokeWidth={2} />,
        },
        {
          title: "Properties",
          url: "/admin/properties",
          icon: <HugeiconsIcon icon={Building01Icon} strokeWidth={2} />,
        },
      ],
    },
    {
      title: "Leasing & CRM",
      items: [
        {
          title: "Tenants",
          url: "/admin/manage/tenants",
          icon: <HugeiconsIcon icon={UserGroupIcon} strokeWidth={2} />,
        },
        {
          title: "Tours",
          url: "/admin/manage/tours",
          icon: <HugeiconsIcon icon={Calendar01Icon} strokeWidth={2} />,
        },
        {
          title: "Inquiries",
          url: "/admin/manage/inquiries",
          icon: <HugeiconsIcon icon={MessageMultiple01Icon} strokeWidth={2} />,
        },
      ],
    },
    {
      title: "Finance & Security",
      items: [
        {
          title: "Transactions",
          url: "/admin/manage/transactions",
          icon: <HugeiconsIcon icon={Wallet01Icon} strokeWidth={2} />,
        },
        {
          title: "Smart Locks",
          url: "/admin/smartlocks",
          icon: <HugeiconsIcon icon={LockIcon} strokeWidth={2} />,
        },
        {
          title: "Access Control",
          url: "/admin/manage/access-control",
          icon: <HugeiconsIcon icon={Shield02Icon} strokeWidth={2} />,
        },
        {
          title: "Access Logs",
          url: "/admin/manage/access-logs",
          icon: <HugeiconsIcon icon={File01Icon} strokeWidth={2} />,
        },
      ],
    },
    {
      title: "Facility Ops",
      items: [
        {
          title: "Maintenance",
          url: "/admin/manage/maintenance",
          icon: <HugeiconsIcon icon={HelpCircleIcon} strokeWidth={2} />,
        },
        {
          title: "Cleaning Services",
          url: "/admin/manage/cleaning",
          icon: <HugeiconsIcon icon={SparklesIcon} strokeWidth={2} />,
        },
      ],
    },
  ],
  navSecondary: [
    {
      title: "Team",
      url: "/admin/manage/team",
      icon: <HugeiconsIcon icon={UserGroupIcon} strokeWidth={2} />,
    },
    {
      title: "Settings",
      url: "/admin/settings",
      icon: <HugeiconsIcon icon={Settings05Icon} strokeWidth={2} />,
    },
  ],
};

export function AppSidebar({ user, badgeCounts, ...props }: AppSidebarProps) {
  const badgeByUrl: Record<string, number> = {
    "/admin/manage/tenants": badgeCounts?.tenants ?? 0,
    "/admin/manage/tours": badgeCounts?.tours ?? 0,
    "/admin/manage/inquiries": badgeCounts?.inquiries ?? 0,
    "/admin/manage/transactions": badgeCounts?.transactions ?? 0,
    "/admin/smartlocks": badgeCounts?.smartlocks ?? 0,
    "/admin/manage/maintenance": badgeCounts?.maintenance ?? 0,
  };

  const navMainWithBadges = data.navMain.map((group) => ({
    ...group,
    items: group.items.map((item) => ({
      ...item,
      badge: badgeByUrl[item.url] ?? 0,
    })),
  }));

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <Link
                href="/admin/overview"
                className="flex items-center gap-2 font-bold text-lg z-50 group shrink-0"
              >
                <div className="relative size-8 shrink-0">
                  <Image
                    fill
                    alt="WunkatHomes logo"
                    src="/images/home.png"
                    className="object-contain transition-transform"
                  />
                </div>
                <span className="text-primary hidden sm:block tracking-tight text-zinc-800">
                  Wunkat<span className="text-zinc-500">Homes</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Render nested grouped primary routes */}
        <NavMain items={navMainWithBadges} />

        {/* Render utility routes at the bottom */}
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>

      <SidebarFooter>
        {/* Dynamically render the fresh user data */}
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
