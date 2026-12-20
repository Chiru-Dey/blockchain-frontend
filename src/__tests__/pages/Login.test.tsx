import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  fireEvent,
  waitFor,
} from "@/__tests__/utils/test-utils";
import LoginPage from "@/app/(auth)/login/page";

// Mock useAuth
const mockLogin = vi.fn();
const mockUseAuth = vi.hoisted(() => vi.fn(() => ({ login: mockLogin })));

vi.mock("@/lib/auth-context", () => ({
  useAuth: mockUseAuth,
}));

// Mock next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}));

// Mock sonner
const mockToast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: mockToast,
}));

const renderLogin = () => {
  return renderWithQuery(<LoginPage />);
};

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockClear();
    mockPush.mockClear();
    mockToast.success.mockClear();
    mockToast.error.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders login form with username and password fields", () => {
    renderLogin();

    expect(document.getElementById("username")).toBeInTheDocument();
    expect(document.getElementById("password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Login/i })).toBeInTheDocument();
    expect(screen.getByText(/Sign In/i)).toBeInTheDocument();
  });

  it("links to register page", () => {
    renderLogin();

    expect(screen.getByText(/No account\?/i)).toBeInTheDocument();
    const link = screen.getByText(/Register/i, { selector: "a" });
    expect(link).toHaveAttribute("href", "/register");
  });

  it("calls login with username and password on submit", async () => {
    mockLogin.mockResolvedValue(undefined);

    renderLogin();

    const usernameInput = document.getElementById("username") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });

    const form = document.querySelector("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("alice", "password123");
    });
  });

  it("redirects to dashboard on successful login", async () => {
    mockLogin.mockResolvedValue(undefined);

    renderLogin();

    const usernameInput = document.getElementById("username") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });

    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    });
    expect(mockToast.success).toHaveBeenCalledWith("Logged in successfully");
  });

  it("shows error toast when login fails", async () => {
    mockLogin.mockRejectedValue(new Error("Invalid credentials"));

    renderLogin();

    const usernameInput = document.getElementById("username") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "wrong" } });

    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Invalid credentials");
    });
  });

  it("has required attribute on username and password inputs", () => {
    renderLogin();

    const usernameInput = document.getElementById("username") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    expect(usernameInput.required).toBe(true);
    expect(passwordInput.required).toBe(true);
  });
});
