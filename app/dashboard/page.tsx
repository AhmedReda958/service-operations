import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Dashboard } from "@/components/dashboard"
import { getOperator } from "@/lib/server/auth"

export default async function DashboardPage() {
  const requestHeaders = await headers()
  const operator = await getOperator(requestHeaders)
  if (!operator) {
    redirect(
      requestHeaders.get("cookie")?.includes("relay.session_token=")
        ? "/sign-in?reason=expired"
        : "/sign-in"
    )
  }
  return <Dashboard operator={operator} />
}
