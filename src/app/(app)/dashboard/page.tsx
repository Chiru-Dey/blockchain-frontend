import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import { DashboardContent } from "./content";

export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading dashboard..." className="min-h-[50vh]" />}>
      <DashboardContent />
    </Suspense>
  );
}
