"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: {
          onError: (error, query) => {
            console.error(
              `[QueryError] ${query.queryHash}:`,
              error instanceof Error ? error.message : String(error),
            );
            toast.error("A request failed. Please try again.");
          },
        },
        mutationCache: {
          onError: (error, mutation) => {
            console.error(
              `[MutationError] ${mutation.mutationKey?.[0] ?? "unknown"}:`,
              error instanceof Error ? error.message : String(error),
            );
            toast.error("An action failed. Please try again.");
          },
        },
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5,
            retry: 1,
          },
          mutations: {
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}