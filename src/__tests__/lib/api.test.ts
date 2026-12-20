import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { api, ApiError, AuthError } from "@/lib/api";

// Store original fetch
const originalFetch = global.fetch;

// Reference to the current fetch mock, set by mockFetch()
let mockFetchFn: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

function mockFetch(response: unknown, status = 200, ok = true) {
  const mockRes = {
    ok,
    status,
    statusText: ok ? "OK" : "Error",
    json: async () => response,
    text: async () => JSON.stringify(response),
    headers: new Headers({ "Content-Type": "application/json" }),
    url: `${process.env.NEXT_PUBLIC_API_URL}/mock`,
  } as unknown as Response;
  const fn = vi.fn(() => Promise.resolve(mockRes));
  vi.stubGlobal("fetch", fn);
  mockFetchFn = fn;
  return mockRes;
}

describe("api module", () => {
  describe("health", () => {
    it("calls /health without auth header", async () => {
      mockFetch({ status: "ok", database: true });
      await api.health();
      expect(mockFetchFn).toHaveBeenCalledWith(
        expect.stringContaining("/health"),
        expect.objectContaining({ headers: expect.any(Headers) }),
      );
      // No Authorization header for health
      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.headers).not.toHaveProperty("authorization");
      expect(init?.headers).not.toHaveProperty("Authorization");
    });
  });

  describe("login", () => {
    it("posts form-encoded credentials and returns token", async () => {
      mockFetch({ access_token: "abc-123" });

      const data = await api.login("alice", "password");
      expect(data.access_token).toBe("abc-123");

      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.method).toBe("POST");
      expect(init?.headers?.get("Content-Type")).toBe("application/x-www-form-urlencoded");
      const body = init?.body as string;
      expect(body).toContain("username=alice");
      expect(body).toContain("password=password");
    });
  });

  describe("register", () => {
    it("posts JSON registration payload", async () => {
      mockFetch({});

      await api.register({ username: "bob", password: "pass", role: "retailer" });

      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.method).toBe("POST");
      const body = JSON.parse(init?.body as string);
      expect(body).toEqual({ username: "bob", password: "pass", role: "retailer" });
    });
  });

  describe("me", () => {
    it("includes Authorization header when token exists", async () => {
      localStorage.setItem("token", "test-token-123");
      mockFetch({ id: "u1", username: "alice", role: "manufacturer" });

      await api.me();

      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.headers?.get("Authorization")).toBe("Bearer test-token-123");
    });

    it("does not include Authorization when no token", async () => {
      mockFetch({ id: "u1", username: "alice", role: "customer" });

      await api.me();

      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.headers?.get("Authorization")).toBeNull();
    });
  });

  describe("listProducts", () => {
    it("builds query string with page and page_size", async () => {
      mockFetch({ items: [], page: 1, page_size: 20, has_more: false });

      await api.listProducts(2, 10);

      const url = mockFetchFn.mock.calls[0]?.[0] as string;
      expect(url).toContain("page=2");
      expect(url).toContain("page_size=10");
    });
  });

  describe("createProduct", () => {
    it("posts JSON product payload", async () => {
      mockFetch({
        id: "p1",
        product_id_hash: "hash",
        name: "Test Product",
        brand: "Test Brand",
        attributes: {},
        owner_id: "u1",
        data_hash: "hash",
        tx_hash: null,
        tx_status: "pending",
        created_at: "2026-12-20T10:00:00Z",
      });

      await api.createProduct({
        name: "Test Product",
        brand: "Test Brand",
        attributes: { batch: "B-001" },
      });

      const init = mockFetchFn.mock.calls[0]?.[1];
      expect(init?.method).toBe("POST");
      const body = JSON.parse(init?.body as string);
      expect(body.attributes).toEqual({ batch: "B-001" });
    });
  });

  describe("getProduct", () => {
    it("fetches single product by id", async () => {
      mockFetch({
        id: "p1",
        product_id_hash: "hash",
        name: "Test",
        brand: "Brand",
        attributes: {},
        owner_id: "u1",
        data_hash: "hash",
        tx_hash: null,
        tx_status: "confirmed",
        created_at: "2026-12-20T10:00:00Z",
      });

      await api.getProduct("p1");

      const url = mockFetchFn.mock.calls[0]?.[0] as string;
      expect(url).toContain("/products/p1");
    });
  });

  describe("verify", () => {
    it("calls /verify/{id} without auth", async () => {
      mockFetch({
        status: "GENUINE",
        flags: [],
        chain_verified: true,
        scan_count_last_hour: 5,
        history: [],
        product: {
          id: "p1",
          name: "Test",
          brand: "Brand",
          attributes: {},
          data_hash: "hash",
        },
      }, 200, true);

      await api.verify("p1");

      const url = mockFetchFn.mock.calls[0]?.[0] as string;
      expect(url).toContain("/verify/p1");
    });
  });

  describe("error handling", () => {
    it("throws ApiError on non-ok response", async () => {
      const mockRes = {
        ok: false,
        status: 404,
        statusText: "Not Found",
        json: async () => ({ detail: "Not found" }),
        text: async () => JSON.stringify({ detail: "Not found" }),
        headers: new Headers({ "Content-Type": "application/json" }),
      } as unknown as Response;
      vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(mockRes)));

      await expect(api.health()).rejects.toBeInstanceOf(ApiError);
    });

    it("throws AuthError on 401 and dispatches auth:unauthorized", async () => {
      const dispatchSpy = vi.spyOn(window, "dispatchEvent");
      const mockRes = {
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({ detail: "Unauthorized" }),
        text: async () => JSON.stringify({ detail: "Unauthorized" }),
        headers: new Headers({ "Content-Type": "application/json" }),
      } as unknown as Response;
      vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(mockRes)));

      localStorage.setItem("token", "expired-token");

      await expect(api.me()).rejects.toBeInstanceOf(AuthError);
      expect(dispatchSpy).toHaveBeenCalledWith(
        expect.any(CustomEvent),
      );
      expect(localStorage.getItem("token")).toBeNull();
    });
  });

  describe("ApiError and AuthError classes", () => {
    it("ApiError has status and message", () => {
      const err = new ApiError(500, "Internal Server Error");
      expect(err.status).toBe(500);
      expect(err.message).toBe("Internal Server Error");
    });

    it("AuthError has message 'Session expired'", () => {
      const err = new AuthError();
      expect(err.message).toBe("Session expired");
    });
  });
});
