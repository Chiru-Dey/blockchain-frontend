const BASE = process.env.NEXT_PUBLIC_API_URL!;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (auth) {
    const t = localStorage.getItem("token");
    if (t) headers.set("Authorization", `Bearer ${t}`);
  }
  
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail ?? detail; } catch {}
    if (res.status === 401 && auth) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    throw new ApiError(res.status, typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  
  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request("/health", {}, false),
  register: (b: object) => request("/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b),
  }, false),
  // CRITICAL: Form-encoded, NOT JSON
  login: (username: string, password: string) => request<{ access_token: string }>(
    "/auth/login",
    { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ username, password }).toString() },
    false,
  ),
  me: () => request("/auth/me"),
  lookup: (u: string) => request(`/users/lookup?username=${encodeURIComponent(u)}`),
};