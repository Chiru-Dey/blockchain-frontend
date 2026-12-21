
import { Product, CustodyEvent, VerifyResult, PaginatedResponse } from "./types";

export type User = { id: string; username: string; role: string };

const BASE = process.env.NEXT_PUBLIC_API_URL!;
const REQUEST_TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export class AuthError extends Error {
  constructor() {
    super("Session expired");
  }
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(input, {
      ...init,
      credentials: "include",
      signal: controller.signal,
    });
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

  const res = await fetchWithTimeout(`${BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let detail = res.statusText;

    try {
      detail = (await res.json()).detail ?? detail;
    } catch {}

    if (res.status === 401 && auth) {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      throw new AuthError();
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
    request<User>(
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

  logout: () =>
    request<void>("/auth/logout", {
      method: "POST",
    }),

  listUsers: () => request<User[]>("/users"),

  lookup: async (query: string): Promise<User> => {
    const users = await request<User[]>("/users");
    const normalized = query.trim().toLowerCase();

    const user = users.find(
      (u) =>
        u.username.toLowerCase() === normalized ||
        u.id.toLowerCase() === normalized,
    );

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    return user;
  },

  listProducts: (page = 1, pageSize = 20) =>
    request<PaginatedResponse<Product>>(
      `/products${buildQuery({ page, page_size: pageSize })}`,
    ),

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

  getQrBlob: async (id: string): Promise<string> => {
    const res = await fetchWithTimeout(`${BASE}/products/${id}/qr`);

    if (!res.ok) throw new Error("Failed to fetch QR");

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

  history: (id: string, page = 1, pageSize = 50) =>
    request<PaginatedResponse<CustodyEvent>>(
      `/custody/${id}/history${buildQuery({ page, page_size: pageSize })}`,
    ),

  verify: (id: string) => request<VerifyResult>(`/verify/${id}`, {}, false),
};
