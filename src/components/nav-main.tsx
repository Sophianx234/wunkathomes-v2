"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

export function NavMain({
  items,
}: {
  items: {
    title: string;
    items: {
      title: string;
      url: string;
      icon?: React.ReactNode;
      badge?: number;
    }[];
  }[];
}) {
  const pathname = usePathname();

  return (
    <>
      {items.map((group) => (
        <SidebarGroup key={group.title}>
          <SidebarGroupLabel className="text-[10px] font-bold tracking-widest text-zinc-400 uppercase mb-1">
            {group.title}
          </SidebarGroupLabel>
          <SidebarGroupContent className="flex flex-col gap-1">
            <SidebarMenu>
              {group.items.map((item) => {
                // Check if current route matches exactly or is a nested child route
                const isActive =
                  pathname === item.url || pathname.startsWith(`${item.url}/`);
                const badgeCount = item.badge ?? 0;

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.title}
                      className={`transition-all duration-200 ${
                        isActive
                          ? "bg-zinc-950 text-white hover:bg-black hover:text-white"
                          : "text-zinc-600 hover:bg-zinc-100/50 hover:text-zinc-900"
                      }`}
                    >
                      <Link href={item.url} className="flex items-center justify-between w-full">
                        <span className="flex items-center gap-2 min-w-0">
                          {item.icon}
                          <span className="font-medium truncate">{item.title}</span>
                        </span>
                        {badgeCount > 0 && (
                          <span
                            className={`ml-auto inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${
                              isActive
                                ? "bg-white/20 text-white"
                                : "bg-zinc-900 text-white"
                            }`}
                          >
                            {badgeCount > 99 ? "99+" : badgeCount}
                          </span>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
