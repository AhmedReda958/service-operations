import { error, json, withOperator } from "@/lib/server/http"
import { store } from "@/lib/server/store"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return withOperator(request, () => {
    const row = store.get(id)
    return row ? json(row) : error("Request not found.", 404)
  })
}
