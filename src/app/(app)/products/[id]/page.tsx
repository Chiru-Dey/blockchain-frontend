import { Suspense } from "react";
import { ProductDetailContent } from "./content";
import { LoadingState } from "@/components/loading-state";

export const instant = false;

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading product..." className="min-h-[50vh]" />}>
      <ProductDetailContent />
    </Suspense>
  );
}