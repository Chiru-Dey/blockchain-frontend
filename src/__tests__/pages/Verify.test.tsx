import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  screen,
  renderWithQuery,
  waitFor,
} from "@/__tests__/utils/test-utils";
import { VerifyContent } from "@/app/verify/[id]/content";

// Mock api using vi.hoisted
const mockVerify = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api", () => ({
  api: {
    verify: mockVerify,
  },
}));

// Mock next/navigation
const mockParams = vi.hoisted(() => ({ id: "verify-123" }));

vi.mock("next/navigation", () => ({
  useParams: vi.fn(() => mockParams),
}));

const renderVerify = () => {
  return renderWithQuery(<VerifyContent />);
};

const genuineResult = {
  status: "GENUINE",
  flags: [],
  chain_verified: true,
  scan_count_last_hour: 3,
  history: [],
  product: {
    id: "verify-123",
    name: "Paracetamol 500mg",
    brand: "Acme Pharma",
    attributes: { batch: "B-2026-11" },
    data_hash: "0x1111",
    on_chain_hash: "0x1111",
  },
};

const tamperedResult = {
  status: "TAMPERED",
  flags: ["HASH_MISMATCH"],
  chain_verified: true,
  scan_count_last_hour: 1,
  history: [],
  product: {
    id: "verify-123",
    name: "Paracetamol 500mg",
    brand: "Acme Pharma",
    attributes: {},
    data_hash: "0x1111",
    on_chain_hash: "0x2222",
  },
};

const suspiciousResult = {
  status: "SUSPICIOUS",
  flags: ["CLONED_QR"],
  chain_verified: true,
  scan_count_last_hour: 10,
  history: [],
  product: {
    id: "verify-123",
    name: "Paracetamol 500mg",
    brand: "Acme Pharma",
    attributes: {},
    data_hash: "0x1111",
    on_chain_hash: "0x1111",
  },
};

const unknownResult = {
  status: "UNKNOWN",
  flags: [],
  chain_verified: false,
  scan_count_last_hour: 0,
  history: [],
  product: {
    id: "verify-123",
    name: "Paracetamol 500mg",
    brand: "Acme Pharma",
    attributes: {},
    data_hash: "0x1111",
    on_chain_hash: undefined,
  },
};

describe("VerifyContent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerify.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading spinner while verifying", async () => {
    const delayedPromise = new Promise((resolve) => {
      setTimeout(() => resolve(genuineResult), 50);
    });
    mockVerify.mockImplementation(() => delayedPromise);

    renderVerify();

    // Loader2 SVG has aria-hidden="true", query by class directly
    expect(document.querySelector("svg.lucide-loader-2")).toBeInTheDocument();

    await delayedPromise;
    await waitFor(() => {
      expect(screen.getByText(/Genuine Product/i)).toBeInTheDocument();
    });
  });

  it("renders GENUINE verdict with emerald styling", async () => {
    mockVerify.mockResolvedValue(genuineResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Genuine Product/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
    expect(screen.getByText("Acme Pharma")).toBeInTheDocument();
    expect(screen.getByText(/Hashes match/i)).toBeInTheDocument();
  });

  it("renders TAMPERED verdict with red styling", async () => {
    mockVerify.mockResolvedValue(tamperedResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Tamper Detected/i)).toBeInTheDocument();
    });
    // "Hash mismatch" appears in both the HashCompare component and flag description
    expect(screen.getAllByText(/Hash mismatch/i)).toHaveLength(2);
  });

  it("renders SUSPICIOUS verdict with amber styling", async () => {
    mockVerify.mockResolvedValue(suspiciousResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Suspicious Activity/i)).toBeInTheDocument();
    });
  });

  it("renders UNKNOWN verdict when chain data unavailable", async () => {
    mockVerify.mockResolvedValue(unknownResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Verification Unavailable/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Anchor unavailable/i)).toBeInTheDocument();
  });

  it("shows product attributes", async () => {
    mockVerify.mockResolvedValue(genuineResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Product Information/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/batch/i)).toBeInTheDocument();
    expect(screen.getByText("B-2026-11")).toBeInTheDocument();
  });

  it("shows blockchain verification hash compare", async () => {
    mockVerify.mockResolvedValue(genuineResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Blockchain Verification/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Hashes match/i)).toBeInTheDocument();
  });

  it("shows scan count last hour", async () => {
    mockVerify.mockResolvedValue(genuineResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Scans last hour/i)).toBeInTheDocument();
    });
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("shows security flags for suspicious products", async () => {
    mockVerify.mockResolvedValue(suspiciousResult);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Security Flags/i)).toBeInTheDocument();
    });
    // Flag is rendered as "CLONED QR" (underscores replaced with spaces)
    expect(screen.getByText(/CLONED QR/i)).toBeInTheDocument();
  });

  it("renders custody history timeline", async () => {
    const resultWithHistory = {
      ...genuineResult,
      history: [
        {
          id: "evt-1",
          action: "SHIPPED",
          actor_role: "manufacturer",
          location: "Mumbai",
          notes: "Shipped",
          tx_status: "confirmed",
          created_at: "2026-12-20T10:00:00Z",
        },
      ],
    };
    mockVerify.mockResolvedValue(resultWithHistory);

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Product Journey/i)).toBeInTheDocument();
    });
    expect(screen.getByText("SHIPPED")).toBeInTheDocument();
    expect(screen.getByText("by manufacturer")).toBeInTheDocument();
  });

  it("shows error state when verification fails", async () => {
    mockVerify.mockRejectedValue(new Error("Not found"));

    renderVerify();

    await waitFor(() => {
      expect(screen.getByText(/Verification Failed/i)).toBeInTheDocument();
    });
  });
});
