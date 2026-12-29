"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  LayoutGrid,
  ListChecks,
  LogOut,
  MapPinned,
  Radio,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useOperationsFeed } from "@/hooks/use-operations-feed"
import { api } from "@/lib/api-client"
import { roleLabels, type Operator } from "@/lib/operations"
import { RelayBrand } from "./relay-brand"

const pages = {
  "/dashboard": {
    title: "Operations overview",
    label: "Overview",
    description: "Monitor and manage service requests.",
  },
  "/providers": {
    title: "Providers",
    label: "Providers",
    description:
      "View all providers, their status, and their latest reported location.",
  },
  "/providers/map": {
    title: "Provider map",
    label: "Provider map",
    description: "Explore live provider locations in San Francisco.",
  },
} as const

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/dashboard#requests", label: "Requests", icon: ListChecks },
  { href: "/providers", label: "Providers", icon: Users },
  { href: "/providers/map", label: "Provider map", icon: MapPinned },
] as const

export function Workspace({
  operator,
  children,
}: {
  operator: Operator
  children: ReactNode
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 15_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  )
  return (
    <QueryClientProvider client={client}>
      <WorkspaceFrame operator={operator}>{children}</WorkspaceFrame>
    </QueryClientProvider>
  )
}

function WorkspaceFrame({
  operator,
  children,
}: {
  operator: Operator
  children: ReactNode
}) {
  const path = usePathname()
  const page = pages[path as keyof typeof pages] ?? pages["/dashboard"]
  const connection = useOperationsFeed()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState("")
  const initials = operator.name
    .split(" ")
    .map((word) => word[0])
    .join("")

  async function logout() {
    if (signingOut) return
    setSigningOut(true)
    setError("")
    try {
      await api("/auth/logout", { method: "POST" })
      window.location.replace("/sign-in")
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Sign-out failed. Try again."
      )
      setSigningOut(false)
    }
  }

  return (
    <div className="workspace" id="overview">
      <a className="skip-link" href="#workspace-content">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link
          href="/dashboard"
          className="brand-link"
          aria-label="Relay overview"
        >
          <RelayBrand />
        </Link>
        <nav aria-label="Workspace">
          <span className="nav-label">WORKSPACE</span>
          {navigation.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              <Icon aria-hidden="true" /> <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-account">
          <div className="account-info">
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <strong>{operator.name}</strong>
              <span>{roleLabels[operator.role]}</span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void logout()}
            disabled={signingOut}
          >
            <LogOut />
          </Button>
          {error && (
            <p role="alert" className="logout-error">
              {error}
            </p>
          )}
        </div>
      </aside>
      <main className="workspace-main" id="workspace-content" tabIndex={-1}>
        <header className="topbar">
          <div>
            <span>Workspace</span>
            <ChevronSeparator />
            <strong>{page.label}</strong>
          </div>
          <span className="workspace-mode">Demo workspace</span>
        </header>
        <div className="workspace-content">
          <div className="workspace-heading">
            <div>
              <h1>{page.title}</h1>
              <p>{page.description}</p>
            </div>
            <div
              className={`connection connection-${connection.toLowerCase()}`}
              role="status"
            >
              <Radio size={15} aria-hidden="true" />{" "}
              {connection === "Live" ? "Live updates" : connection}
            </div>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}

function ChevronSeparator() {
  return (
    <span aria-hidden="true" className="breadcrumb-divider">
      /
    </span>
  )
}
