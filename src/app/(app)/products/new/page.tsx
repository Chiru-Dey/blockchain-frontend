import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { NewProductContent } from "./content";

export const instant = false;

export default function NewProductPage() {
  return (
    <Suspense fallback={<div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <NewProductContent />
    </Suspense>
  );
}
