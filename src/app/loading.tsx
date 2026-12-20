import { LoadingState } from "@/components/loading-state";

export default function Loading() {
  return (
    <LoadingState
      label="Loading page..."
      className="min-h-[50vh] w-full"
      iconClassName="h-7 w-7"
    />
  );
}
