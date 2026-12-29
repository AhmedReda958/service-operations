import { json, withOperator } from "@/lib/server/http"
import { parseFilters, store } from "@/lib/server/store"

export async function GET(request: Request) {
  return withOperator(request, () =>
    json(store.list(parseFilters(new URL(request.url).searchParams)))
  )
}
