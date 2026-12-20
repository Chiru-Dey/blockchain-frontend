import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import { ProductsContent } from "./content";

export const instant = false;

export default function ProductsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading products..." className="min-h-[50vh]" />}>
      <ProductsContent />
    </Suspense>
  );
}
