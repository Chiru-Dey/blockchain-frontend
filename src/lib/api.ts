import { Product, CustodyEvent, VerifyResult, PaginatedResponse } from "./types";
export type User = { id: string; username: string; role: string };

const REQUEST_TIMEOUT_MS = 60_000;

// In development, route API calls through the Next.js rewrite proxy
// (/api/* -> http://localhost:8085/*) only when NEXT_PUBLIC_API_URL points
// to localhost, so the browser only connects to the same origin, which is
// allowed by CSP connect-src 'self'. Otherwise use NEXT_PUBLIC_API_URL
// directly (e.g. the Render origin, already in the CSP allowlist).
const isDev = process.env.NODE_ENV === "development";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
const isLocalhost = /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(apiUrl);
const BASE = isDev && isLocalhost ? "/api" : apiUrl;

// Join a base URL and a path without producing a double slash.
function joinUrl(base: string, path: string): string {
  return `${base.endsWith("/") ? base.slice(0, -1) : base}${path}`;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(sanitizeErrorMessage(message));
  }
}

export class AuthError extends Error {
  constructor() {
    super("Session expired");
  }
}

// Strip sensitive backend details from user-facing error messages.
// Prevents leaking stack traces, file paths, DB errors, etc.
function sanitizeErrorMessage(message: string): string {
  const sensitivePatterns = [
    /at [^\s]+/g,              // stack traces
    /File "[^"]+"/g,           // Python file paths
    /line \d+/gi,              // line numbers
    /Traceback[\s\S]*/gi,      // Python tracebacks
    /\(pid \d+\)/g,            // process IDs
    /traceback/gi,
  ];
  let sanitized = message;
  sensitivePatterns.forEach((p) => {
    sanitized = sanitized.replace(p, "");
  });
  // Trim whitespace and collapse multiple spaces
  return sanitized.replace(/\s+/g, " ").trim() || "Request failed";
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(input, { ...init, signal: controller.signal, credentials: "include" });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(408, "Request timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  // Note: the JWT is sent via httpOnly cookie (credentials: "include" above),
  // never via JavaScript-readable localStorage or an Authorization header.
  // This prevents XSS theft of the token.

  const res = await fetchWithTimeout(joinUrl(BASE, path), {
    ...init,
    headers,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {}
    if (res.status === 401 && auth) {
      // Signal auth context to handle redirect — keeps api.ts navigation-free
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      throw new AuthError();
    }
    if (res.status === 429) {
      throw new ApiError(
        429,
        typeof detail === "string"
          ? detail || "Too many requests. Please wait and try again."
          : "Too many requests. Please wait and try again.",
      );
    }
    throw new ApiError(
      res.status,
      typeof detail === "string" ? detail : JSON.stringify(detail),
    );
  }

  if (res.status === 204) return {} as T;
  return res.json() as Promise<T>;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) searchParams.set(key, String(value));
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  health: () =>
    request<{ status: string; database: boolean }>("/health", {}, false),
  register: (b: object) =>
    request(
      "/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(b),
      },
      false,
    ),
  login: (username: string, password: string) =>
    request<User>(
      "/auth/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username, password }).toString(),
      },
      false,
    ),
  me: () => request<User>("/auth/me"),
  logout: () => request("/auth/logout", { method: "POST" }, true),
  lookup: async (u: string) => {
    const users = await request<User[]>(`/users${buildQuery({ q: u })}`);
    const match = users.find(
      (user) => user.username.toLowerCase() === u.toLowerCase(),
    );
    if (!match) {
      throw new ApiError(404, "No such user");
    }
    return match;
  },
  listProducts: (page = 1, pageSize = 20) =>
    request<PaginatedResponse<Product>>(`/products${buildQuery({ page, page_size: pageSize })}`),
  createProduct: (b: {
    name: string;
    brand: string;
    attributes: Record<string, string>;
  }) =>
    request<Product>("/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    }),
  getProduct: (id: string) => request<Product>(`/products/${id}`),

  // QR returns a blob (image), not JSON. Auth cookie is sent automatically
  // via credentials: "include" in fetchWithTimeout.
  getQrBlob: async (id: string): Promise<string> => {
    const res = await fetchWithTimeout(joinUrl(BASE, `/products/${id}/qr`), {
      headers: {},
    });

    if (!res.ok) {
      if (res.status === 401) {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
        throw new AuthError();
      }
      let detail = res.statusText;
      try {
        detail = (await res.json()).detail ?? detail;
      } catch {}
      throw new ApiError(
        res.status,
        typeof detail === "string" ? detail : JSON.stringify(detail),
      );
    }
    return URL.createObjectURL(await res.blob());
  },
  transfer: (b: {
    product_id: string;
    action: string;
    to_party_id: string;
    location?: string;
    notes?: string;
  }) =>
    request("/custody/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(b),
    }),
  retryProduct: (id: string) =>
    request<Product>(`/products/${id}/retry`, { method: "POST" }),
  retryCustodyEvent: (eventId: string) =>
    request<CustodyEvent>(`/custody/${eventId}/retry`, { method: "POST" }),
  history: (id: string, page = 1, pageSize = 50) =>
    request<PaginatedResponse<CustodyEvent>>(
      `/custody/${id}/history${buildQuery({ page, page_size: pageSize })}`,
    ),
  verify: (id: string) => request<VerifyResult>(`/verify/${id}`, {}, false),
};
