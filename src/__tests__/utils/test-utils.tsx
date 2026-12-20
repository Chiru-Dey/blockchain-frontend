import { ReactNode } from "react";
import { render, RenderOptions } from "@testing-library/react";
import { renderWithProviders } from "./render-with-providers";

// Re-export shared mock factories so test files can import from one path
export {
  createMockAuth,
  createMockRouter,
  createMockToast,
  renderWithProviders,
} from "./render-with-providers";

/**
 * Render a component wrapped in QueryClientProvider.
 * @deprecated Use renderWithProviders instead.
 */
export function renderWithQuery(
  ui: ReactNode,
  options?: Omit<RenderOptions, "queries">,
) {
  return renderWithProviders(ui, options);
}

export * from "@testing-library/react";
