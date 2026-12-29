import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { SignIn } from "@/components/sign-in"
import { getOperator } from "@/lib/server/auth"

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>
}) {
  const [operator, { reason }] = await Promise.all([
    headers().then(getOperator),
    searchParams,
  ])
  if (operator) redirect("/dashboard")
  return <SignIn expired={reason === "expired"} />
}
