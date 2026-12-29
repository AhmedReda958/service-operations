export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, { cache: "no-store", ...options })
  } catch (error) {
    if (options?.signal?.aborted) throw error
    throw new ApiError(
      0,
      "Could not connect. Check your connection and try again."
    )
  }
  if (response.ok) return response.json() as Promise<T>
  const body = await response.json().catch(() => null)
  if (response.status === 401 && path !== "/auth/login") {
    window.location.replace("/sign-in?reason=expired")
  }
  throw new ApiError(
    response.status,
    response.status < 500 && typeof body?.message === "string"
      ? body.message
      : "The service is temporarily unavailable. Try again."
  )
}
