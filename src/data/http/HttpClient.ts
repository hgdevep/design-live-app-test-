export class HttpError extends Error {
  constructor(public readonly status: number, message: string) { super(message) }
}

export class HttpClient {
  constructor(private readonly baseUrl = import.meta.env.VITE_API_URL ?? '') {}

  get<T>(path: string, signal?: AbortSignal): Promise<T> { return this.request<T>(path, { method: 'GET', signal }) }
  post<T>(path: string, body: unknown): Promise<T> { return this.request<T>(path, { method: 'POST', body: JSON.stringify(body) }) }
  put<T>(path: string, body: unknown): Promise<T> { return this.request<T>(path, { method: 'PUT', body: JSON.stringify(body) }) }
  delete<T>(path: string): Promise<T> { return this.request<T>(path, { method: 'DELETE' }) }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } })
    if (!response.ok) throw new HttpError(response.status, `HTTP request failed with status ${response.status}`)
    return response.status === 204 ? undefined as T : response.json() as Promise<T>
  }
}
