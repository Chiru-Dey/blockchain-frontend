import { describe, it, expect } from "vitest";
import { screen, renderWithProviders } from "@/__tests__/utils/test-utils";
import { VerdictBadge, type VerdictBadgeProps } from "@/components/verdict-badge";

describe("VerdictBadge", () => {
  it("renders GENUINE with emerald styling", () => {
    renderWithProviders(<VerdictBadge status="GENUINE" />);

    expect(screen.getByText("Genuine Product")).toBeInTheDocument();
    expect(screen.getByText("Genuine Product")).toHaveClass("text-emerald-800");
  });

  it("renders TAMPERED with red styling", () => {
    renderWithProviders(<VerdictBadge status="TAMPERED" />);

    expect(screen.getByText("Tamper Detected")).toBeInTheDocument();
    expect(screen.getByText("Tamper Detected")).toHaveClass("text-red-800");
  });

  it("renders SUSPICIOUS with amber styling", () => {
    renderWithProviders(<VerdictBadge status="SUSPICIOUS" />);

    expect(screen.getByText("Suspicious Activity")).toBeInTheDocument();
    expect(screen.getByText("Suspicious Activity")).toHaveClass("text-amber-800");
  });

  it("renders UNKNOWN with slate styling", () => {
    renderWithProviders(<VerdictBadge status="UNKNOWN" />);

    expect(screen.getByText("Verification Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Verification Unavailable")).toHaveClass("text-slate-800");
  });

  it("falls back to UNKNOWN styling for invalid status", () => {
    const invalidStatus = "INVALID" as VerdictBadgeProps["status"];
    renderWithProviders(<VerdictBadge status={invalidStatus} />);

    expect(screen.getByText("Verification Unavailable")).toBeInTheDocument();
  });
});
