import { json, withOperator } from "@/lib/server/http"
import { store } from "@/lib/server/store"

export async function GET(request: Request) {
  return withOperator(request, () => json(store.providers()))
}
