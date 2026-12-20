import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  fireEvent,
  waitFor,
} from "@/__tests__/utils/test-utils";
import { ProductDetailContent } from "@/app/(app)/products/[id]/content";

// Mock api using vi.hoisted
const mockGetProduct = vi.hoisted(() => vi.fn());
const mockHistory = vi.hoisted(() => vi.fn());
const mockGetQrBlob = vi.hoisted(() => vi.fn());
const mockTransfer = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  api: {
    getProduct: mockGetProduct,
    history: mockHistory,
    getQrBlob: mockGetQrBlob,
    transfer: mockTransfer,
  },
}));

// Mock useAuth
const mockUser = vi.hoisted(() => ({
  id: "user-1",
  username: "alice",
  role: "manufacturer",
}));
const mockUseAuth = vi.hoisted(() => vi.fn(() => ({ user: mockUser })));

vi.mock("@/lib/auth-context", () => ({
  useAuth: mockUseAuth,
}));

// Mock next/navigation
const mockPush = vi.fn();
const mockParams = vi.hoisted(() => ({ id: "prod-123" }));

vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
  useParams: vi.fn(() => mockParams),
}));

// Mock sonner
const mockToast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: mockToast }));

const renderProductDetail = () => {
  return renderWithQuery(<ProductDetailContent />);
};

const confirmedProduct = {
  id: "prod-123",
  product_id_hash: "0xabc123",
  name: "Paracetamol 500mg",
  brand: "Acme Pharma",
  attributes: { batch: "B-2026-11" },
  owner_id: "user-1",
  data_hash: "0x1111",
  tx_hash: "0xtx123",
  tx_status: "confirmed",
  created_at: "2026-12-20T10:00:00Z",
  last_action: "RECEIVED",
  last_tx_status: "confirmed",
};

const pendingProduct = {
  ...confirmedProduct,
  tx_status: "pending",
  tx_hash: null,
};

describe("ProductDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetProduct.mockClear();
    mockHistory.mockClear();
    mockGetQrBlob.mockClear();
    mockTransfer.mockClear();
    mockPush.mockClear();
    mockToast.success.mockClear();
    mockToast.error.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders product details when product is confirmed", async () => {
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });
    mockGetQrBlob.mockResolvedValue("blob:mock-qr-url");

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
    });

    expect(screen.getByText("Acme Pharma")).toBeInTheDocument();
    expect(screen.getByText(/Confirmed on Sepolia/i)).toBeInTheDocument();
    expect(screen.getByText(/Batch Number/i)).toBeInTheDocument();
    expect(screen.getByText("B-2026-11")).toBeInTheDocument();
    expect(screen.getByText(/Product ID/i)).toBeInTheDocument();
    expect(screen.getByText("prod-123")).toBeInTheDocument();
    expect(screen.getByText(/Transaction Hash/i)).toBeInTheDocument();
  });

  it("shows loading state while product is fetching", async () => {
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    // Resolve after a delay to test loading state
    const delayedResolve = new Promise<void>((resolve) => {
      setTimeout(() => resolve(), 100);
    });
    mockGetProduct.mockImplementation(() => delayedResolve.then(() => confirmedProduct));

    renderProductDetail();

    // Loader2 SVG has aria-hidden="true", query by class directly
    expect(document.querySelector("svg.lucide-loader-2")).toBeInTheDocument();

    await delayedResolve;
    await waitFor(() => {
      expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
    });
  });

  it("shows 'Product not found' when product does not exist", async () => {
    mockGetProduct.mockResolvedValue(null);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Product not found/i)).toBeInTheDocument();
    });
  });

  it("shows pending status with 'Anchoring to Blockchain' text", async () => {
    mockGetProduct.mockResolvedValue(pendingProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Anchoring to Blockchain/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Confirmed on Sepolia/i)).not.toBeInTheDocument();
  });

  it("fetches QR code blob when product is confirmed", async () => {
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });
    mockGetQrBlob.mockResolvedValue("blob:mock-qr-url");

    renderProductDetail();

    await waitFor(() => {
      expect(mockGetQrBlob).toHaveBeenCalledWith("prod-123");
    });
    expect(screen.getByAltText(/Product QR/i)).toBeInTheDocument();
  });

  it("shows QR locked state when product is pending", async () => {
    mockGetProduct.mockResolvedValue(pendingProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Locked until confirmed/i)).toBeInTheDocument();
    });
  });

  it("shows TransferDialog gating - transfer available for owner with confirmed product", async () => {
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Transfer Ownership/i)).toBeInTheDocument();
    });
  });

  it("does not show TransferDialog when user is not the owner", async () => {
    const notOwnerProduct = { ...confirmedProduct, owner_id: "other-user" };
    mockGetProduct.mockResolvedValue(notOwnerProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
    });
    expect(screen.queryByText(/Transfer Ownership/i)).not.toBeInTheDocument();
  });

  it("does not show TransferDialog when product is not confirmed", async () => {
    mockGetProduct.mockResolvedValue(pendingProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Anchoring to Blockchain/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Transfer Ownership/i)).not.toBeInTheDocument();
  });

  it("shows 'Action Required' when product is shipped to current user", async () => {
    const shippedToMeProduct = {
      ...confirmedProduct,
      last_action: "SHIPPED",
      last_tx_status: "confirmed",
      owner_id: "user-1",
    };
    mockGetProduct.mockResolvedValue(shippedToMeProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/Action Required/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Mark as Received/i })).toBeInTheDocument();
  });

  it("calls transfer API when Mark as Received is clicked", async () => {
    const shippedToMeProduct = {
      ...confirmedProduct,
      last_action: "SHIPPED",
      last_tx_status: "confirmed",
      owner_id: "user-1",
    };
    mockGetProduct.mockResolvedValue(shippedToMeProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });
    mockTransfer.mockResolvedValue(undefined);

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Mark as Received/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Mark as Received/i }));

    await waitFor(() => {
      expect(mockTransfer).toHaveBeenCalledWith({
        product_id: "prod-123",
        action: "RECEIVED",
        to_party_id: "user-1",
        location: undefined,
        notes: undefined,
      });
    });
    expect(mockToast.success).toHaveBeenCalledWith("Product marked as received!");
  });

  it("shows error toast when transfer fails", async () => {
    const shippedToMeProduct = {
      ...confirmedProduct,
      last_action: "SHIPPED",
      last_tx_status: "confirmed",
      owner_id: "user-1",
    };
    mockGetProduct.mockResolvedValue(shippedToMeProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });
    mockTransfer.mockRejectedValue(new Error("Transfer failed"));

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Mark as Received/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Mark as Received/i }));

    // Component catches error and shows "Failed to mark as received"
    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Failed to mark as received");
    });
  });

  it("renders custody history events", async () => {
    const historyEvents = [
      {
        id: "evt-1",
        product_id: "prod-123",
        action: "SHIPPED",
        actor_role: "manufacturer",
        location: "Mumbai Warehouse",
        notes: "First shipment",
        tx_status: "confirmed",
        created_at: "2026-12-20T10:00:00Z",
      },
      {
        id: "evt-2",
        product_id: "prod-123",
        action: "RECEIVED",
        actor_role: "distributor",
        location: "Delhi Warehouse",
        notes: "Received in good condition",
        tx_status: "confirmed",
        created_at: "2026-12-20T11:00:00Z",
      },
    ];
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: historyEvents,
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText("SHIPPED")).toBeInTheDocument();
      expect(screen.getByText("RECEIVED")).toBeInTheDocument();
      // Location is rendered with emoji prefix "📍 Mumbai Warehouse"
      expect(screen.getByText(/Mumbai Warehouse/i)).toBeInTheDocument();
      expect(screen.getByText(/Delhi Warehouse/i)).toBeInTheDocument();
    });
  });

  it("renders Etherscan link when tx_hash exists and confirmed", async () => {
    mockGetProduct.mockResolvedValue(confirmedProduct);
    mockHistory.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 50,
      has_more: false,
    });

    renderProductDetail();

    await waitFor(() => {
      expect(screen.getByText(/View on Etherscan/i)).toBeInTheDocument();
    });
    const link = screen.getByText(/View on Etherscan/i, { selector: "a" });
    expect(link).toHaveAttribute("href", "https://sepolia.etherscan.io/tx/0xtx123");
  });
});
