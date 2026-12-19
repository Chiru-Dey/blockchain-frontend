import { Suspense } from "react";
import { VerifyContent } from "./content";
import { Loader2 } from "lucide-react";

export const instant = false;

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    }>
      <VerifyContent />
    </Suspense>
  );
}