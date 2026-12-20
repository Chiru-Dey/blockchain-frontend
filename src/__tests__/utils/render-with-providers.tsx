import { ReactNode } from "react";
import { render, RenderOptions } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";

// Shared mock factories — imported by each test file for vi.mock factories
export const createMockAuth = () => ({
  user: { id: "user-1", username: "alice", role: "manufacturer" },
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
});

export const createMockRouter = () => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
});

export const createMockToast = () => ({
  success: vi.fn(),
  error: vi.fn(),
});

// Create a query client for tests with no retries
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
      },
    },
  });
}

/**
 * Render a component wrapped in QueryClientProvider only.
 * AuthContext, next/navigation, and sonner are expected to be mocked
 * via vi.mock in each test file using the shared factories above.
 */
export function renderWithProviders(
  ui: ReactNode,
  options?: Omit<RenderOptions, "queries">,
) {
  const queryClient = createTestQueryClient();

  return {
    ...render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
      options,
    ),
    queryClient,
  };
}

export * from "@testing-library/react";
