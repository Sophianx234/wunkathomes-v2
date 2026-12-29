"use client"

import React from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"

import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

// Helper function to format path segments (e.g., "tenant-management" -> "Tenant Management")
function formatSegment(segment: string) {
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

// Helper to determine if a generated href actually has a page
function isClickableLink(href: string) {
  const unclickableExact = [
    "/admin",
    "/admin/manage",
  ]

  if (unclickableExact.includes(href)) return false

  return true
}

export function SiteHeader() {
  const pathname = usePathname()

  // Build visible breadcrumb items while hiding structural prefixes ("admin", "manage")
  const rawSegments = pathname.split("/").filter(Boolean)
  const visibleCrumbs = rawSegments
    .map((segment, index) => ({
      segment,
      href: `/${rawSegments.slice(0, index + 1).join("/")}`,
      title: formatSegment(segment),
    }))
    .filter((crumb) => crumb.segment !== "admin" && crumb.segment !== "manage" && crumb.segment !== "overview")

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 data-[orientation=vertical]:h-4"
        />
        
        <Breadcrumb>
          <BreadcrumbList>
            {/* Always show Dashboard as the root */}
            <BreadcrumbItem className="hidden md:block">
              {visibleCrumbs.length === 0 ? (
                <BreadcrumbPage>Dashboard</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href="/admin/overview">Dashboard</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>

            {visibleCrumbs.length > 0 && <BreadcrumbSeparator className="hidden md:block" />}
            
            {visibleCrumbs.map((crumb, index) => {
              const isLast = index === visibleCrumbs.length - 1
              const clickable = !isLast && isClickableLink(crumb.href)

              return (
                <React.Fragment key={crumb.href}>
                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage>{crumb.title}</BreadcrumbPage>
                    ) : clickable ? (
                      <BreadcrumbLink className="hidden md:block" asChild>
                        <Link href={crumb.href}>{crumb.title}</Link>
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage className="hidden md:block text-muted-foreground font-normal">
                        {crumb.title}
                      </BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator className="hidden md:block" />}
                </React.Fragment>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </header>
  )
}
