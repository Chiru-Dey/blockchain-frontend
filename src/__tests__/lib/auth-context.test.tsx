import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, waitFor, screen } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/lib/auth-context";

// Mock api using vi.hoisted
const mockMe = vi.hoisted(() => vi.fn());
const mockLogin = vi.hoisted(() => vi.fn());
const mockRegister = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  api: {
    me: mockMe,
    login: mockLogin,
    register: mockRegister,
  },
}));

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}));

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(window, "localStorage", { value: localStorageMock });

// Test wrapper component
function TestComponent() {
  const { user, isLoading, login, logout } = useAuth();
  return (
    <div>
      {isLoading ? <div data-testid="loading">Loading...</div> : null}
      {user ? (
        <div>
          <span data-testid="username">{user.username}</span>
          <span data-testid="role">{user.role}</span>
          <button data-testid="logout" onClick={() => logout()}>
            Logout
          </button>
        </div>
      ) : (
        <button data-testid="login" onClick={() => login("alice", "password")}>
          Login
        </button>
      )}
    </div>
  );
}

function renderAuth() {
  return render(
    <AuthProvider>
      <TestComponent />
    </AuthProvider>
  );
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
    mockMe.mockClear();
    mockLogin.mockClear();
    mockPush.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restores session from localStorage on mount", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    localStorageMock.setItem("token", "valid-token");
    mockMe.mockResolvedValue(userData);

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });
    expect(mockMe).toHaveBeenCalled();
    expect(screen.queryByTestId("loading")).not.toBeInTheDocument();
  });

  it("clears token and shows login when token is invalid", async () => {
    localStorageMock.setItem("token", "invalid-token");
    mockMe.mockRejectedValue(new Error("Unauthorized"));

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("login")).toBeInTheDocument();
    });
    expect(localStorageMock.getItem("token")).toBeNull();
  });

  it("shows loading state while restoring session", async () => {
    localStorageMock.setItem("token", "valid-token");
    // Delayed resolution to test loading state
    const delayedPromise = new Promise((resolve) => {
      setTimeout(() => resolve({ id: "u1", username: "alice", role: "manufacturer" }), 50);
    });
    mockMe.mockImplementation(() => delayedPromise);

    renderAuth();

    expect(screen.getByTestId("loading")).toBeInTheDocument();

    await delayedPromise;
    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });
  });

  it("logs in successfully and stores token", async () => {
    const tokenData = { access_token: "token-123" };
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockLogin.mockResolvedValue(tokenData);
    mockMe.mockResolvedValue(userData);

    renderAuth();

    fireEvent.click(screen.getByTestId("login"));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("alice", "password");
    });
    await waitFor(() => {
      expect(localStorageMock.getItem("token")).toBe("token-123");
    });
    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });
  });

  it("logs out and clears token", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockMe.mockResolvedValue(userData);
    localStorageMock.setItem("token", "valid-token");

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });

    fireEvent.click(screen.getByTestId("logout"));

    await waitFor(() => {
      expect(localStorageMock.getItem("token")).toBeNull();
    });
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("redirects to login on 401 from api", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockMe.mockResolvedValue(userData);
    localStorageMock.setItem("token", "valid-token");

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });

    // Dispatch unauthorized event
    window.dispatchEvent(new CustomEvent("auth:unauthorized"));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });
});
