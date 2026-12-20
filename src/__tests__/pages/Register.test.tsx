import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  fireEvent,
  waitFor,
} from "@/__tests__/utils/test-utils";
import RegisterPage from "@/app/(auth)/register/page";

// Mock useAuth
const mockRegister = vi.fn();
const mockUseAuth = vi.hoisted(() => vi.fn(() => ({ register: mockRegister })));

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

const renderRegister = () => {
  return renderWithQuery(<RegisterPage />);
};

describe("RegisterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegister.mockClear();
    mockPush.mockClear();
    mockToast.success.mockClear();
    mockToast.error.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders registration form with username, password, role fields", () => {
    renderRegister();

    const inputs = document.querySelectorAll("input");
    expect(inputs).toHaveLength(2);
    expect(screen.getByText(/Create Account/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Register/i })).toBeInTheDocument();
  });

  it("renders role options: manufacturer, distributor, wholesaler, retailer, customer", () => {
    renderRegister();

    const options = ["Manufacturer", "Distributor", "Wholesaler", "Retailer", "Customer"];
    options.forEach((opt) => {
      expect(screen.getByText(opt, { selector: "option" })).toBeInTheDocument();
    });
  });

  it("links to login page", () => {
    renderRegister();

    expect(screen.getByText(/Have an account\?/i)).toBeInTheDocument();
    const link = screen.getByText(/Login/i, { selector: "a" });
    expect(link).toHaveAttribute("href", "/login");
  });

  it("calls register with username, password, and role on submit", async () => {
    mockRegister.mockResolvedValue(undefined);

    renderRegister();

    const inputs = document.querySelectorAll("input");
    const usernameInput = inputs[0] as HTMLInputElement;
    const passwordInput = inputs[1] as HTMLInputElement;
    const roleSelect = document.querySelector("select") as HTMLSelectElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "securePass123" } });
    fireEvent.change(roleSelect, { target: { value: "distributor" } });

    const form = document.querySelector("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith("alice", "securePass123", "distributor");
    });
  });

  it("redirects to login on successful registration", async () => {
    mockRegister.mockResolvedValue(undefined);

    renderRegister();

    const inputs = document.querySelectorAll("input");
    const usernameInput = inputs[0] as HTMLInputElement;
    const passwordInput = inputs[1] as HTMLInputElement;
    const roleSelect = document.querySelector("select") as HTMLSelectElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "securePass123" } });
    fireEvent.change(roleSelect, { target: { value: "manufacturer" } });

    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
    expect(mockToast.success).toHaveBeenCalledWith("Registered! Please log in.");
  });

  it("shows error toast when registration fails", async () => {
    mockRegister.mockRejectedValue(new Error("Username already exists"));

    renderRegister();

    const inputs = document.querySelectorAll("input");
    const usernameInput = inputs[0] as HTMLInputElement;
    const passwordInput = inputs[1] as HTMLInputElement;
    const roleSelect = document.querySelector("select") as HTMLSelectElement;

    fireEvent.change(usernameInput, { target: { value: "alice" } });
    fireEvent.change(passwordInput, { target: { value: "short" } });
    fireEvent.change(roleSelect, { target: { value: "customer" } });

    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Username already exists");
    });
  });
});
