import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  fireEvent,
  waitFor,
} from "@/__tests__/utils/test-utils";
import { TransferDialog } from "@/components/transfer-dialog";

// Mock the api module using vi.hoisted to avoid temporal dead zone
const mockLookup = vi.hoisted(() => vi.fn());
const mockTransfer = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      lookup: mockLookup,
      transfer: mockTransfer,
    },
  };
});

const mockToast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: mockToast,
}));

const PRODUCT_ID = "prod-123";

const renderDialog = () => {
  return renderWithQuery(
    <TransferDialog productId={PRODUCT_ID} onTransferComplete={vi.fn()} />,
  );
};

describe("TransferDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockToast.success.mockClear();
    mockToast.error.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the Ship Product form", () => {
    renderDialog();

    expect(screen.getByText(/Ship Product/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. dist_\d+/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Mumbai Warehouse/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Shipped via FedEx/i)).toBeInTheDocument();
    // Initial state: no recipient selected, button shows "Select a Recipient"
    expect(screen.getByRole("button", { name: /Select a Recipient/i })).toBeInTheDocument();
  });

  it("disables submit button until recipient is found", () => {
    renderDialog();

    const submitBtn = screen.getByRole("button", { name: /Select a Recipient/i });
    expect(submitBtn).toBeDisabled();
  });

  it("shows 'Ship to Recipient' button after recipient is found", async () => {
    mockLookup.mockResolvedValue({
      id: "user-1",
      username: "dist_123",
      role: "distributor",
    });

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_123" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(mockLookup).toHaveBeenCalledWith("dist_123");
    });

    await waitFor(() => {
      expect(screen.getByText("Found:")).toBeInTheDocument();
      expect(screen.getByText("dist_123")).toBeInTheDocument();
    });

    // After finding a recipient, the "Ship to Recipient" button appears
    expect(screen.getByRole("button", { name: /Ship to Recipient/i })).toBeInTheDocument();
  });

  it("shows confirmation dialog when Ship to Recipient is clicked", async () => {
    mockLookup.mockResolvedValue({
      id: "user-1",
      username: "dist_123",
      role: "distributor",
    });

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_123" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Ship to Recipient/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Ship to Recipient/i }));

    // Confirmation dialog should appear
    await waitFor(() => {
      expect(screen.getByText(/Confirm shipment/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Confirm Ship/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cancel/i })).toBeInTheDocument();
  });

  it("looks up recipient when search button is clicked", async () => {
    mockLookup.mockResolvedValue({
      id: "user-1",
      username: "dist_123",
      role: "distributor",
    });

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_123" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(mockLookup).toHaveBeenCalledWith("dist_123");
    });

    await waitFor(() => {
      expect(screen.getByText("Found:")).toBeInTheDocument();
      expect(screen.getByText("dist_123")).toBeInTheDocument();
    });
  });

  it("shows error toast when lookup fails", async () => {
    mockLookup.mockRejectedValue(new Error("User not found"));

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "nonexistent" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("User not found");
    });
  });

  it("submits transfer with correct payload after confirmation", async () => {
    mockLookup.mockResolvedValue({
      id: "user-2",
      username: "dist_456",
      role: "distributor",
    });
    mockTransfer.mockResolvedValue(undefined);

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_456" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByText("dist_456")).toBeInTheDocument();
    });

    const locationInput = screen.getByPlaceholderText(/e\.g\. Mumbai Warehouse/i);
    fireEvent.change(locationInput, { target: { value: "Mumbai Warehouse" } });

    const notesInput = screen.getByPlaceholderText(/e\.g\. Shipped via FedEx/i);
    fireEvent.change(notesInput, { target: { value: "Via FedEx" } });

    // Click "Ship to Recipient" to show confirmation
    fireEvent.click(screen.getByRole("button", { name: /Ship to Recipient/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Confirm Ship/i })).toBeInTheDocument();
    });

    // Click "Confirm Ship" to actually submit
    fireEvent.click(screen.getByRole("button", { name: /Confirm Ship/i }));

    await waitFor(() => {
      expect(mockTransfer).toHaveBeenCalledWith({
        product_id: PRODUCT_ID,
        action: "SHIPPED",
        to_party_id: "user-2",
        location: "Mumbai Warehouse",
        notes: "Via FedEx",
      });
    });

    expect(mockToast.success).toHaveBeenCalledWith("Shipped to dist_456!");
  });

  it("shows error toast when transfer fails after confirmation", async () => {
    mockLookup.mockResolvedValue({
      id: "user-2",
      username: "dist_456",
      role: "distributor",
    });
    mockTransfer.mockRejectedValue(new Error("Insufficient funds"));

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_456" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByText("dist_456")).toBeInTheDocument();
    });

    // Click "Ship to Recipient" to show confirmation
    fireEvent.click(screen.getByRole("button", { name: /Ship to Recipient/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Confirm Ship/i })).toBeInTheDocument();
    });

    // Click "Confirm Ship" to actually submit
    fireEvent.click(screen.getByRole("button", { name: /Confirm Ship/i }));

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Insufficient funds");
    });
  });

  it("clears form after successful transfer", async () => {
    mockLookup.mockResolvedValue({
      id: "user-2",
      username: "dist_456",
      role: "distributor",
    });
    mockTransfer.mockResolvedValue(undefined);

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_456" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByText("dist_456")).toBeInTheDocument();
    });

    // Click "Ship to Recipient" to show confirmation
    fireEvent.click(screen.getByRole("button", { name: /Ship to Recipient/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Confirm Ship/i })).toBeInTheDocument();
    });

    // Click "Confirm Ship" to actually submit
    fireEvent.click(screen.getByRole("button", { name: /Confirm Ship/i }));

    await waitFor(() => {
      expect((input as HTMLInputElement).value).toBe("");
    });
  });

  it("cancels confirmation when Cancel is clicked", async () => {
    mockLookup.mockResolvedValue({
      id: "user-2",
      username: "dist_456",
      role: "distributor",
    });
    mockTransfer.mockResolvedValue(undefined);

    renderDialog();

    const input = screen.getByPlaceholderText(/e\.g\. dist_\d+/i);
    fireEvent.change(input, { target: { value: "dist_456" } });

    const searchBtn = screen.getAllByRole("button").find((b) => b.querySelector("svg.lucide-search"))!;
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Ship to Recipient/i })).toBeInTheDocument();
    });

    // Click "Ship to Recipient" to show confirmation
    fireEvent.click(screen.getByRole("button", { name: /Ship to Recipient/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Confirm Ship/i })).toBeInTheDocument();
    });

    // Click "Cancel" to dismiss confirmation
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));

    // Confirmation should be dismissed, back to "Ship to Recipient"
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Ship to Recipient/i })).toBeInTheDocument();
    });
    expect(mockTransfer).not.toHaveBeenCalled();
  });
});
