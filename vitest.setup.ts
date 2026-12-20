import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Auto-cleanup after each test
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Mock localStorage (jsdom provides it, but ensure clean state)
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

// Suppress console.error for expected error boundary tests
const originalError = console.error;
beforeEach(() => {
  console.error = (...args: unknown[]) => {
    // Filter out React testing library warnings about act()
    if (
      typeof args[0] === "string" &&
      (args[0] as string).includes("Warning: An update to")
    ) {
      return;
    }
    originalError(...args);
  };
});

afterEach(() => {
  console.error = originalError;
});
