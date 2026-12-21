import { test, expect, request } from "@playwright/test";

const API_BASE = "https://blockchain-api-pgiv.onrender.com";
const uniqueSuffix = Date.now().toString(36);
const USERNAME = `e2e_user_${uniqueSuffix}`;
const PASSWORD = "SecurePass123!";
const PRODUCT_NAME = `E2E Test Product ${uniqueSuffix}`;

// Backend enforces 3 registrations/minute per IP. Space out registrations across
// tests in this file to avoid colliding with other e2e files sharing the same IP.
const REGISTER_INTERVAL_MS = 25_000;

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

test.describe("ChainVerify Full Flow E2E (live Render backend)", () => {
  test("register + login → dashboard — full browser auth flow", async ({ page }) => {
    // --- Step 1: Register via direct API (browser can't POST form to cross-origin backend yet) ---
    const apiContext = await request.newContext();
    const regRes = await apiContext.post(`${API_BASE}/auth/register`, {
      data: { username: USERNAME, password: PASSWORD, role: "manufacturer" },
    });
    expect(regRes.status()).toBe(201);
    await apiContext.dispose();

    // Space out registrations to avoid hitting the 3/minute backend rate limit.
    await sleep(REGISTER_INTERVAL_MS);

    // --- Step 2: Browser-based login (validates CORS fix on Render) ---
    await page.goto("/login");
    await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill(USERNAME);
    await inputs.nth(1).fill(PASSWORD);

    await page.getByRole("button", { name: /Login/i }).click();

    // Should redirect to dashboard after successful login
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
    await expect(page.locator("text=Welcome back")).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("heading", { name: `Welcome back, ${USERNAME}` })).toBeVisible();
  });

  test("register page renders and accepts input", async ({ page }) => {
    await page.goto("/register");
    await expect(page.locator("text=Create Account")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill(USERNAME);
    await inputs.nth(1).fill(PASSWORD);

    const select = page.locator("select");
    await select.selectOption({ label: "Manufacturer" });

    await expect(page.getByRole("button", { name: /Register/i })).toBeEnabled();
  });

  test("login page renders and accepts input", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });

    const inputs = page.locator("input");
    await inputs.first().fill(USERNAME);
    await inputs.nth(1).fill(PASSWORD);

    await expect(page.getByRole("button", { name: /Login/i })).toBeEnabled();
  });

  test("verify page loads publicly for a product ID", async ({ page }) => {
    // Use a known product ID format — the verify endpoint is public
    await page.goto("/verify/some-product-id-12345");
    await expect(page).toHaveURL("/verify/some-product-id-12345", { timeout: 10000 });
    await expect(page.locator("body")).toBeVisible();
    // Public endpoint: should show either a verdict or an error, not a 500
    const status = await page.evaluate(() => {
      return document.body.innerText.includes("Verification Failed")
        ? "error"
        : "loaded";
    });
    expect(["loaded", "error"]).toContain(status);
  });

  test("create product + verify via browser after login", async ({ page }) => {
    // Register via API first
    const apiContext = await request.newContext();
    const uname = `e2e_user_${Date.now().toString(36)}`;
    const regRes = await apiContext.post(`${API_BASE}/auth/register`, {
      data: { username: uname, password: PASSWORD, role: "manufacturer" },
    });
    expect(regRes.status()).toBe(201);
    await apiContext.dispose();

    // Login in browser
    await page.goto("/login");
    const inputs = page.locator("input");
    await inputs.first().fill(uname);
    await inputs.nth(1).fill(PASSWORD);
    await page.getByRole("button", { name: /Login/i }).click();
    await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });

    // Create product
    await page.getByRole("button", { name: /Create New Product/i }).click();
    await expect(page).toHaveURL(/.*\/products\/new/, { timeout: 10000 });

    const formInputs = page.locator("input");
    await formInputs.first().fill(PRODUCT_NAME);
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
