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
    mockMe.mockClear();
    mockLogin.mockClear();
    mockPush.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restores session from httpOnly cookie on mount", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockMe.mockResolvedValue(userData);

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });
    expect(mockMe).toHaveBeenCalled();
    expect(screen.queryByTestId("loading")).not.toBeInTheDocument();
  });

  it("clears session and shows login when cookie is invalid", async () => {
    mockMe.mockRejectedValue(new Error("Unauthorized"));

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("login")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("loading")).not.toBeInTheDocument();
  });

  it("shows loading state while restoring session", async () => {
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

  it("logs in successfully (token stored in httpOnly cookie, not JS-accessible)", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockLogin.mockResolvedValue(userData);
    mockMe.mockResolvedValue(userData);

    renderAuth();

    fireEvent.click(screen.getByTestId("login"));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("alice", "password");
    });
    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });
  });

  it("logs out and clears session", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockMe.mockResolvedValue(userData);

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });

    fireEvent.click(screen.getByTestId("logout"));

    await waitFor(() => {
      expect(screen.getByTestId("login")).toBeInTheDocument();
    });
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("clears session on 401 from api without redirecting on public pages", async () => {
    const userData = { id: "u1", username: "alice", role: "manufacturer" };
    mockMe.mockResolvedValue(userData);

    renderAuth();

    await waitFor(() => {
      expect(screen.getByTestId("username")).toHaveTextContent("alice");
    });

    // Dispatch unauthorized event — session should clear, but no redirect
    // on public pages (redirects are owned by AppLayout for protected routes).
    window.dispatchEvent(new CustomEvent("auth:unauthorized"));

    await waitFor(() => {
      expect(screen.getByTestId("login")).toBeInTheDocument();
    });
    expect(screen.queryByTestId("username")).not.toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
