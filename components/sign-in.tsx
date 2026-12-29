"use client"

import { useState, type FormEvent } from "react"
import { ArrowRight, Eye, ShieldCheck } from "lucide-react"
import { RelayBrand } from "./relay-brand"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api } from "@/lib/api-client"
import { demoAccounts, demoPassword } from "@/lib/demo-accounts"
import { roleLabels, type Role } from "@/lib/operations"

export function SignIn({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError("")
    try {
      await api("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      window.location.replace("/dashboard")
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Sign-in failed. Try again."
      )
      setPending(false)
    }
  }

  function fill(role: Role) {
    setEmail(demoAccounts.find((account) => account.role === role)!.email)
    setPassword(demoPassword)
    setError("")
  }

  return (
    <main className="sign-in">
      <div className="sign-in-aside">
        <RelayBrand />
        <div className="sign-in-message">
          <p className="eyebrow">
            <span /> SERVICE OPERATIONS
          </p>
          <h1>
            Every request.
            <br />
            In view.
          </h1>
          <p>
            Track service requests and provider locations from one workspace.
          </p>
        </div>
        <p className="sign-in-footer">
          Relay <span> / </span> Operations workspace
        </p>
      </div>
      <div className="sign-in-main">
        <div className="sign-in-form">
          <h2>Sign in to Relay</h2>
          <p>Use a demo account to open the operations dashboard.</p>
          {expired && (
            <p className="notice" role="status">
              Your session expired. Sign in again to continue.
            </p>
          )}
          <form onSubmit={submit}>
            <label htmlFor="email">Email</label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              required
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              disabled={pending}
            />
            <label htmlFor="password">Password</label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              required
              maxLength={128}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
            />
            {error && (
              <p className="notice error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={pending} className="sign-in-submit">
              {pending ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
            </Button>
          </form>
          <div className="demo-choices">
            <p>Demo accounts</p>
            {demoAccounts.map(({ role }) => (
              <Button
                key={role}
                variant="outline"
                type="button"
                onClick={() => fill(role)}
                disabled={pending}
              >
                {role === "admin" ? <ShieldCheck /> : <Eye />}{" "}
                {roleLabels[role]}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}
