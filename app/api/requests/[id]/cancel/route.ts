import { error, json, sameOrigin, withOperator } from "@/lib/server/http"
import { store } from "@/lib/server/store"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return withOperator(request, ({ role }) => {
    if (!sameOrigin(request)) return error("Invalid request origin.", 403)
    if (role !== "admin")
      return error("Only an Operations Admin can cancel requests.", 403)
    const result = store.cancel(id)
    return result.status === 200
      ? json(result.request)
      : error(result.message, result.status)
  })
}
