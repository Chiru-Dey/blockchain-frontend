import { Suspense } from "react";
import { ProductDetailContent } from "./content";
import { Loader2 } from "lucide-react";

export const instant = false;

export default function ProductDetailPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <ProductDetailContent />
    </Suspense>
  );
}