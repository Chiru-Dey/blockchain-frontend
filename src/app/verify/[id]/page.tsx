import { Suspense } from "react";
import { VerifyContent } from "./content";
import { LoadingState } from "@/components/loading-state";

export const instant = false;

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <LoadingState
        label="Verifying product..."
        className="min-h-screen bg-slate-50"
        iconClassName="h-7 w-7"
      />
    }>
      <VerifyContent />
    </Suspense>
  );
}