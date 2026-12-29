import "server-only"

import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getOperator } from "./auth"

export const requireWorkspaceOperator = cache(async () => {
  const requestHeaders = await headers()
  const operator = await getOperator(requestHeaders)

  if (!operator) {
    redirect(
      requestHeaders.get("cookie")?.includes("relay.session_token=")
        ? "/sign-in?reason=expired"
        : "/sign-in"
    )
  }

  return operator
})
