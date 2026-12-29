import { appOrigin, getOperator } from "./auth"
import type { Operator } from "../operations"

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  })
}

export function error(message: string, status: number) {
  return json({ message }, status)
}

export function sameOrigin(request: Request) {
  return request.headers.get("origin") === appOrigin
}

export async function withOperator(
  request: Request,
  handle: (operator: Operator) => Response
) {
  const operator = await getOperator(request.headers)
  if (!operator)
    return error("Your session has expired. Sign in to continue.", 401)
  return handle(operator)
}
