"use client"

import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { LayoutGrid, ListChecks, LogOut, MapPinned, Radio } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useOperationsFeed } from "@/hooks/use-operations-feed"
import { api } from "@/lib/api-client"
import { roleLabels, type Operator } from "@/lib/operations"
import { ProviderMap } from "./provider-map"
import { RelayBrand } from "./relay-brand"
import { Requests } from "./requests"

export function Dashboard({ operator }: { operator: Operator }) {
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
      <Workspace operator={operator} />
    </QueryClientProvider>
  )
}

function Workspace({ operator }: { operator: Operator }) {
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
        Skip to dashboard
      </a>
      <aside className="sidebar">
        <a href="#overview" className="brand-link" aria-label="Relay overview">
          <RelayBrand />
        </a>
        <nav aria-label="Workspace">
          <span className="nav-label">WORKSPACE</span>
          <a href="#overview" className="nav-overview">
            <LayoutGrid /> <span>Overview</span>
          </a>
          <a href="#requests">
            <ListChecks /> <span>Requests</span>
          </a>
          <a href="#providers">
            <MapPinned /> <span>Providers</span>
          </a>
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
            <strong>Overview</strong>
          </div>
          <span className="workspace-mode">Demo workspace</span>
        </header>
        <div className="workspace-content">
          <div className="workspace-heading">
            <div>
              <h1>Operations overview</h1>
              <p>Monitor service requests and provider activity.</p>
            </div>
            <div
              className={`connection connection-${connection.toLowerCase()}`}
              role="status"
            >
              <Radio size={15} aria-hidden="true" />{" "}
              {connection === "Live" ? "Live updates" : connection}
            </div>
          </div>
          <div className="dashboard-grid">
            <Requests role={operator.role} />
            <ProviderMap />
          </div>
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
