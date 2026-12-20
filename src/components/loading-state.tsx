import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  className?: string;
  iconClassName?: string;
}

export function LoadingState({
  label = "Loading...",
  className,
  iconClassName,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-center gap-2 text-sm text-muted-foreground",
        className,
      )}
    >
      <Loader2
        aria-hidden="true"
        className={cn("h-5 w-5 animate-spin", iconClassName)}
      />
      <span>{label}</span>
    </div>
  );
}
