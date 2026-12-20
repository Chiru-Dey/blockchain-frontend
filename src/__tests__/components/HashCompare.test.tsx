import { describe, it, expect } from "vitest";
import { screen, renderWithProviders, within } from "@/__tests__/utils/test-utils";
import { HashCompare } from "@/components/hash-compare";

describe("HashCompare", () => {
  it("shows 'Anchor unavailable' when hashes are missing", () => {
    renderWithProviders(<HashCompare />);

    expect(screen.getByText("Anchor unavailable")).toBeInTheDocument();
  });

  it("shows 'Hashes match' when stored and on-chain hashes match", () => {
    const stored = "0xABC123DEF456";
    const onChain = "abc123def456";

    renderWithProviders(<HashCompare stored={stored} onChain={onChain} />);

    expect(screen.getByText("Hashes match")).toBeInTheDocument();
  });

  it("shows 'Hash mismatch' when stored and on-chain hashes differ", () => {
    renderWithProviders(
      <HashCompare stored="0xAAA111" onChain="0xBBB222" />,
    );

    expect(screen.getByText("Hash mismatch")).toBeInTheDocument();
  });

  it("normalizes case and 0x prefix when comparing", () => {
    renderWithProviders(
      <HashCompare stored="0XAbC123" onChain="abc123" />,
    );

    expect(screen.getByText("Hashes match")).toBeInTheDocument();
  });

  it("renders both hash values in the compare grid", () => {
    const stored = "0x1111";
    const onChain = "0x2222";

    renderWithProviders(<HashCompare stored={stored} onChain={onChain} />);

    const { getByText } = screen;
    getByText("Database Record");
    getByText("On-Chain Anchor");
    // The hash values are rendered in truncate spans inside the compare grid
    expect(screen.getByText(stored)).toBeInTheDocument();
    expect(screen.getByText(onChain)).toBeInTheDocument();
  });

  it("shows placeholder dashes when hash values are unavailable", () => {
    renderWithProviders(<HashCompare stored={undefined} onChain={undefined} />);

    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
  });
});
