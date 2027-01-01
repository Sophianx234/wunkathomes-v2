"use client"

import { User, useUserStore } from "@/store/user-store"
import { useEffect, useState } from "react"

export function StoreInitializer({ user }: { user: User }) {
  // Synchronous initialization on first render to avoid UI flicker
  useState(() => {
    useUserStore.setState({ user, isLoggedIn: !!user })
    return true
  })

  // Keep Zustand store synced if server layout updates `user` on navigation/refresh
  useEffect(() => {
    useUserStore.setState({ user, isLoggedIn: !!user })
  }, [user])

  return null
}
