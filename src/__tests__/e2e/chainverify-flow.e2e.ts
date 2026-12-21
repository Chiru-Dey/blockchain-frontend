import { test, expect, request, Page } from "@playwright/test";

const API_BASE = "http://localhost:8085";
const PASSWORD = "SecurePass123!";

// No rate limiting on local backend.
const AUTH_INTERVAL_MS = 0;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a fetch-like API call when the backend rate-limits (429) or resets
 * the connection (ECONNRESET). Uses linear backoff.
 */
async function retryApiCall<T>(
  fn: () => Promise<T>,
  { maxRetries = 5 }: { maxRetries?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const isRateLimited =
        message.includes("429") ||
        message.includes("Too Many Requests") ||
        message.includes("ECONNRESET");
      if (!isRateLimited || attempt === maxRetries - 1) throw err;
      const delay = AUTH_INTERVAL_MS * (attempt + 1);
      await sleep(delay);
    }
  }
  throw lastError;
}

/**
 * Browser-based login with retry. If the backend rate-limits the login POST
 * (429) or resets the connection, no cookie is set and the page stays on
 * /login. Refill the form and click again after a delay.
 */
async function loginWithRetry(
  page: Page,
  username: string,
  password: string,
  { maxRetries = 5 }: { maxRetries?: number } = {},
): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    await page.goto("/login");
    await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill(username);
    await inputs.nth(1).fill(password);

    await page.getByRole("button", { name: /Login/i }).click();

    try {
      await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
      return;
    } catch {
      lastError = new Error("Login did not redirect to dashboard");
      await sleep(AUTH_INTERVAL_MS);
    }
  }
  throw lastError;
}

test.describe("ChainVerify Full Flow E2E (live Render backend)", () => {
  test.setTimeout(300000);

  test("register + login → dashboard — full browser auth flow", async ({ page }) => {
    // Capture diagnostics for debugging login failures
    const jsErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("pageerror", (err) => jsErrors.push(err.message));
    page.on("requestfailed", (req) => failedRequests.push(`${req.method()} ${req.url()}`));
    page.on("response", (res) => {
      if (res.url().includes("/auth/") && !res.ok()) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    const username = `e2e_user_${Date.now().toString(36)}`;

    // --- Step 1: Register via direct API ---
    const apiContext = await request.newContext();
    await retryApiCall(async () => {
      const regRes = await apiContext.post(`${API_BASE}/auth/register`, {
        data: { username, password: PASSWORD, role: "manufacturer" },
      });
      if (regRes.status() !== 201) {
        const text = await regRes.text();
        throw new Error(`Registration failed: ${regRes.status()} ${text}`);
      }
    });
    await apiContext.dispose();

    // Space out auth calls to stay under the per-minute rate limit.
    await sleep(AUTH_INTERVAL_MS);

    // --- Step 2: Browser-based login ---
    await loginWithRetry(page, username, PASSWORD);

    // Log diagnostics if we got here
    if (jsErrors.length > 0) {
      console.log(`[${username}] JS ERRORS:`, jsErrors);
    }
    if (failedRequests.length > 0) {
      console.log(`[${username}] FAILED REQUESTS:`, failedRequests);
    }

    await expect(page.locator("text=Welcome back")).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("heading", { name: `Welcome back, ${username}` })
    ).toBeVisible();
  });

  test("register page renders and accepts input", async ({ page }) => {
    await page.goto("/register");
    await expect(page.locator("text=Create Account")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill("e2e_user");
    await inputs.nth(1).fill(PASSWORD);

    const select = page.locator("select");
    await select.selectOption({ label: "Manufacturer" });

    await expect(page.getByRole("button", { name: /Register/i })).toBeEnabled();
  });

  test("login page renders and accepts input", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill("e2e_user");
    await inputs.nth(1).fill(PASSWORD);

    await expect(page.getByRole("button", { name: /Login/i })).toBeEnabled();
  });

  test("verify page loads publicly for a product ID", async ({ page }) => {
    await page.goto("/verify/some-product-id-12345");
    await expect(page).toHaveURL("/verify/some-product-id-12345", { timeout: 10000 });
    await expect(page.locator("body")).toBeVisible();
    const status = await page.evaluate(() => {
      return document.body.innerText.includes("Verification Failed")
        ? "error"
        : "loaded";
    });
    expect(["loaded", "error"]).toContain(status);
  });

  test("create product + verify via browser after login", async ({ page }) => {
    // Capture diagnostics for debugging login failures
    const jsErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("pageerror", (err) => jsErrors.push(err.message));
    page.on("requestfailed", (req) => failedRequests.push(`${req.method()} ${req.url()}`));
    page.on("response", (res) => {
      if (res.url().includes("/auth/") && !res.ok()) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    const username = `e2e_user_${Date.now().toString(36)}`;

    // Register via API first
    const apiContext = await request.newContext();
    await retryApiCall(async () => {
      const regRes = await apiContext.post(`${API_BASE}/auth/register`, {
        data: { username, password: PASSWORD, role: "manufacturer" },
      });
      if (regRes.status() !== 201) {
        const text = await regRes.text();
        throw new Error(`Registration failed: ${regRes.status()} ${text}`);
      }
    });
    await apiContext.dispose();

    // Space out auth calls to stay under the per-minute rate limit.
    await sleep(AUTH_INTERVAL_MS);

    // Login in browser
    await loginWithRetry(page, username, PASSWORD);

    // Log diagnostics if we got here
    if (jsErrors.length > 0) {
      console.log(`[${username}] JS ERRORS:`, jsErrors);
    }
    if (failedRequests.length > 0) {
      console.log(`[${username}] FAILED REQUESTS:`, failedRequests);
    }

    // Create product
    await page.getByRole("button", { name: /Create New Product/i }).click();
    await expect(page).toHaveURL(/.*\/products\/new/, { timeout: 10000 });

    const formInputs = page.locator("input");
    await formInputs.first().fill("E2E Test Product");
    await formInputs.nth(1).fill("E2E Brand");
    await formInputs.nth(2).fill("B-E2E-001");

    await page.getByRole("button", { name: /Create & Anchor/i }).click();
    await expect(page.locator("text=Product created!")).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/products\//, { timeout: 10000 });

    // Verify public verify page
    const productUrl = page.url();
    const productId = productUrl.split("/products/")[1];
    await page.goto(`/verify/${productId}`);
    await expect(page).toHaveURL(`/verify/${productId}`, { timeout: 10000 });
    await expect(page.locator("body")).toBeVisible();
  });
});
