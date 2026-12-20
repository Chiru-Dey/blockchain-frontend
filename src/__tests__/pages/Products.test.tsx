import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  fireEvent,
  waitFor,
} from "@/__tests__/utils/test-utils";
import ProductsPage from "@/app/(app)/products/page";

// Mock api using vi.hoisted
const mockListProducts = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  api: {
    listProducts: mockListProducts,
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
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({ push: mockPush })),
}));

// Mock sonner
const mockToast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: mockToast }));

const renderProducts = () => {
  return renderWithQuery(<ProductsPage />);
};

const baseProductList = {
  items: [
    {
      id: "p1",
      product_id_hash: "0xabc",
      name: "Paracetamol 500mg",
      brand: "Acme Pharma",
      attributes: { batch: "B-2026-11" },
      owner_id: "user-1",
      data_hash: "0x1111",
      tx_hash: "0xtx1",
      tx_status: "confirmed",
      created_at: "2026-12-20T10:00:00Z",
    },
    {
      id: "p2",
      product_id_hash: "0xdef",
      name: "Amoxicillin 250mg",
      brand: "MediCorp",
      attributes: { batch: "B-2026-12" },
      owner_id: "user-1",
      data_hash: "0x2222",
      tx_hash: null,
      tx_status: "pending",
      created_at: "2026-12-20T11:00:00Z",
    },
  ],
  page: 1,
  page_size: 20,
  has_more: false,
};

describe("ProductsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks(); // reset implementations AND clear calls to avoid queue leaks
    mockListProducts.mockClear();
    mockPush.mockClear();
    mockUser.role = "manufacturer";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders product list with cards", async () => {
    mockListProducts.mockResolvedValue(baseProductList);

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/Products/i)).toBeInTheDocument();
      expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
      expect(screen.getByText("Amoxicillin 250mg")).toBeInTheDocument();
      expect(screen.getByText("Acme Pharma")).toBeInTheDocument();
      expect(screen.getByText("MediCorp")).toBeInTheDocument();
    });
  });

  it("shows status badges for each product", async () => {
    mockListProducts.mockResolvedValue(baseProductList);

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
      expect(screen.getByText(/pending/i)).toBeInTheDocument();
    });
  });

  it("shows 'New Product' button for manufacturer role", async () => {
    mockListProducts.mockResolvedValue(baseProductList);

    renderProducts();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /New Product/i })).toBeInTheDocument();
    });
  });

  it("shows empty state when no products", async () => {
    mockListProducts.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 20,
      has_more: false,
    });

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/No products found/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Create your first product/i)).toBeInTheDocument();
  });

  it("shows different empty state for non-manufacturer", async () => {
    mockUser.role = "customer";
    mockListProducts.mockResolvedValue({
      items: [],
      page: 1,
      page_size: 20,
      has_more: false,
    });

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/No products in your custody yet/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: /New Product/i })).not.toBeInTheDocument();
  });

  it("paginates products when clicking Next", async () => {
    // First page must have has_more: true for pagination controls to render
    mockListProducts
      .mockResolvedValueOnce({ ...baseProductList, has_more: true }) // page 1
      .mockResolvedValueOnce({ ...baseProductList, page: 2, items: [], has_more: false }); // page 2

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/Page 1/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByRole("button", { name: /Next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(mockListProducts).toHaveBeenCalledWith(2, 20);
    });
    await waitFor(() => {
      expect(screen.getByText(/Page 2/i)).toBeInTheDocument();
    });
  });

  it("disables Previous button on page 1", async () => {
    // has_more: true so pagination controls render even on page 1
    mockListProducts.mockResolvedValue({
      ...baseProductList,
      has_more: true,
    });

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/Page 1/i)).toBeInTheDocument();
    });

    const prevButton = screen.getByRole("button", { name: /Previous/i });
    expect(prevButton).toBeDisabled();
  });

  it("disables Next button when has_more is false on page 2", async () => {
    // First call (page 1): has_more: true so pagination renders
    // Clicking Next advances React page state to 2
    // Second call (page 2): has_more: false so Next is disabled
    mockListProducts
      .mockResolvedValueOnce({ ...baseProductList, has_more: true })
      .mockResolvedValueOnce({ ...baseProductList, page: 2, items: [], has_more: false });

    renderProducts();

    await waitFor(() => {
      expect(screen.getByText(/Page 1/i)).toBeInTheDocument();
    });

    const nextButton = screen.getByRole("button", { name: /Next/i });
    fireEvent.click(nextButton);

    await waitFor(() => {
      expect(screen.getByText(/Page 2/i)).toBeInTheDocument();
    });

    // Next should now be disabled because has_more is false
    // (may need a second waitFor due to React Query placeholderData)
    await waitFor(() => {
      const nextBtn = screen.getByRole("button", { name: /Next/i });
      expect(nextBtn).toBeDisabled();
    });
  });
});
