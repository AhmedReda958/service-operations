import { appOrigin, getAuth } from "@/lib/server/auth"
import { error, json, sameOrigin, withOperator } from "@/lib/server/http"

type Context = { params: Promise<{ action: string }> }

export async function GET(request: Request, context: Context) {
  if ((await context.params).action !== "me") return error("Not found.", 404)
  return withOperator(request, (operator) => json(operator))
}

export async function POST(request: Request, context: Context) {
  const { action } = await context.params
  if (action !== "login" && action !== "logout") return error("Not found.", 404)
  if (!sameOrigin(request)) return error("Invalid request origin.", 403)
  const auth = await getAuth()
  const endpoint = action === "login" ? "sign-in/email" : "sign-out"
  const headers = new Headers(request.headers)
  headers.set("Content-Type", "application/json")
  let body = "{}"
  if (action === "login") {
    const input = await request.json().catch(() => null)
    if (
      typeof input?.email !== "string" ||
      typeof input?.password !== "string" ||
      input.email.length > 254 ||
      input.password.length > 128
    ) {
      return error("Enter a valid email and password.", 400)
    }
    body = JSON.stringify({ email: input.email, password: input.password })
  }
  const upstream = await auth.handler(
    new Request(`${appOrigin}/api/auth/${endpoint}`, {
      method: "POST",
      headers,
      body,
    })
  )
  if (!upstream.ok) {
    if (upstream.status === 429)
      return error("Too many attempts. Try again in a minute.", 429)
    return error(
      action === "login" && upstream.status < 500
        ? "Email or password is incorrect."
        : "Session service is unavailable.",
      upstream.status
    )
  }
  const response = json({ ok: true })
  for (const cookie of upstream.headers.getSetCookie())
    response.headers.append("Set-Cookie", cookie)
  return response
}
