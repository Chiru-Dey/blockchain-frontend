import { describe, it, expect } from "vitest";
import { screen, renderWithProviders } from "@/__tests__/utils/test-utils";
import { CustodyTimeline } from "@/components/custody-timeline";
import type { CustodyEvent } from "@/lib/types";

const baseEvent: CustodyEvent = {
  id: "evt-1",
  product_id: "prod-1",
  action: "SHIPPED",
  actor_id: "user-1",
  actor_role: "manufacturer",
  location: "Mumbai Warehouse",
  notes: "Shipped via FedEx",
  event_hash: "0x" + "a".repeat(64),
  tx_hash: "0x" + "b".repeat(64),
  tx_status: "confirmed",
  created_at: "2026-12-20T10:00:00Z",
};

describe("CustodyTimeline", () => {
  it("shows 'No custody events yet' when empty", () => {
    renderWithProviders(<CustodyTimeline events={[]} />);

    expect(screen.getByText("No custody events yet.")).toBeInTheDocument();
  });

  it("renders custody events with action, actor, location, notes, and timestamp", () => {
    renderWithProviders(<CustodyTimeline events={[baseEvent]} />);

    expect(screen.getByText("SHIPPED")).toBeInTheDocument();
    expect(screen.getByText("by manufacturer")).toBeInTheDocument();
    expect(screen.getByText("📍 Mumbai Warehouse")).toBeInTheDocument();
    expect(screen.getByText('"Shipped via FedEx"')).toBeInTheDocument();
    expect(screen.getByText(/20\/12\/2026/)).toBeInTheDocument();
  });

  it("shows check icon for confirmed events", () => {
    renderWithProviders(<CustodyTimeline events={[baseEvent]} />);

    const checkIcon = document.querySelector("svg.lucide-check-circle-2");
    expect(checkIcon).toHaveClass("text-green-600");
  });

  it("shows alert icon for failed events", () => {
    renderWithProviders(
      <CustodyTimeline events={[...[baseEvent], { ...baseEvent, id: "evt-2", tx_status: "failed" }]} />,
    );

    expect(screen.getAllByText("SHIPPED")).toHaveLength(2);
    const failedIcon = document.querySelector("svg.lucide-alert-circle");
    expect(failedIcon).toHaveClass("text-red-600");
  });

  it("shows clock icon for pending events", () => {
    renderWithProviders(
      <CustodyTimeline events={[...[baseEvent], { ...baseEvent, id: "evt-2", tx_status: "pending" }]} />,
    );

    const pendingIcon = document.querySelector("svg.lucide-clock");
    expect(pendingIcon).toHaveClass("text-yellow-600");
  });

  it("shows 'Updating...' when isFetching and pending events exist", () => {
    const pendingEvent: CustodyEvent = { ...baseEvent, tx_status: "pending" };
    renderWithProviders(
      <CustodyTimeline events={[pendingEvent]} isFetching={true} />,
    );

    expect(screen.getByText(/Updating\.\.\./)).toBeInTheDocument();
  });

  it("does not show 'Updating...' when no pending events even if fetching", () => {
    const confirmedEvent: CustodyEvent = { ...baseEvent, tx_status: "confirmed" };
    renderWithProviders(<CustodyTimeline events={[confirmedEvent]} isFetching={true} />);

    expect(screen.queryByText("Updating...")).not.toBeInTheDocument();
  });
});
