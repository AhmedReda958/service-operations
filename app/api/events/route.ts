import { json, withOperator } from "@/lib/server/http"
import { store } from "@/lib/server/store"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const after = Number(params.get("after"))
  return withOperator(request, () =>
    json(
      store.events(
        params.get("stream"),
        Number.isSafeInteger(after) && after >= 0 ? after : 0
      )
    )
  )
}
