export class ApiError extends Error {
  status: number
  /** Machine-readable reason some routes add to an error, e.g. "credit_limit". */
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new ApiError(body.error ?? "Request failed", res.status, typeof body.code === "string" ? body.code : undefined)
  }

  return res.json()
}
