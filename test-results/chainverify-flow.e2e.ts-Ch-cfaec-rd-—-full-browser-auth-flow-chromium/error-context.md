# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: chainverify-flow.e2e.ts >> ChainVerify Full Flow E2E (live Render backend) >> register + login → dashboard — full browser auth flow
- Location: ..\..\blockchain-frontend\src\__tests__\e2e\chainverify-flow.e2e.ts:78:3

# Error details

```
Error: page.goto: Target page, context or browser has been closed
```

# Test source

```ts
  1   | import { test, expect, request, Page } from "@playwright/test";
  2   | 
  3   | const API_BASE = "https://blockchain-api-pgiv.onrender.com";
  4   | const PASSWORD = "SecurePass123!";
  5   | 
  6   | // Backend enforces 3 registrations/minute and 5 logins/minute per IP (slowapi).
  7   | // Space out state-changing auth calls to avoid colliding with other e2e files
  8   | // that share the same egress IP.
  9   | const AUTH_INTERVAL_MS = 25_000;
  10  | 
  11  | async function sleep(ms: number): Promise<void> {
  12  |   await new Promise((resolve) => setTimeout(resolve, ms));
  13  | }
  14  | 
  15  | /**
  16  |  * Retry a fetch-like API call when the backend rate-limits (429) or resets
  17  |  * the connection (ECONNRESET). Uses linear backoff.
  18  |  */
  19  | async function retryApiCall<T>(
  20  |   fn: () => Promise<T>,
  21  |   { maxRetries = 5 }: { maxRetries?: number } = {},
  22  | ): Promise<T> {
  23  |   let lastError: unknown;
  24  |   for (let attempt = 0; attempt < maxRetries; attempt++) {
  25  |     try {
  26  |       return await fn();
  27  |     } catch (err) {
  28  |       lastError = err;
  29  |       const message = err instanceof Error ? err.message : String(err);
  30  |       const isRateLimited =
  31  |         message.includes("429") ||
  32  |         message.includes("Too Many Requests") ||
  33  |         message.includes("ECONNRESET");
  34  |       if (!isRateLimited || attempt === maxRetries - 1) throw err;
  35  |       const delay = AUTH_INTERVAL_MS * (attempt + 1);
  36  |       await sleep(delay);
  37  |     }
  38  |   }
  39  |   throw lastError;
  40  | }
  41  | 
  42  | /**
  43  |  * Browser-based login with retry. If the backend rate-limits the login POST
  44  |  * (429) or resets the connection, no cookie is set and the page stays on
  45  |  * /login. Refill the form and click again after a delay.
  46  |  */
  47  | async function loginWithRetry(
  48  |   page: Page,
  49  |   username: string,
  50  |   password: string,
  51  |   { maxRetries = 5 }: { maxRetries?: number } = {},
  52  | ): Promise<void> {
  53  |   let lastError: unknown;
  54  |   for (let attempt = 0; attempt < maxRetries; attempt++) {
> 55  |     await page.goto("/login");
      |                ^ Error: page.goto: Target page, context or browser has been closed
  56  |     await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });
  57  | 
  58  |     const inputs = page.locator("input");
  59  |     await inputs.first().fill(username);
  60  |     await inputs.nth(1).fill(password);
  61  | 
  62  |     await page.getByRole("button", { name: /Login/i }).click();
  63  | 
  64  |     try {
  65  |       await expect(page).toHaveURL(/.*\/dashboard/, { timeout: 15000 });
  66  |       return;
  67  |     } catch {
  68  |       lastError = new Error("Login did not redirect to dashboard");
  69  |       await sleep(AUTH_INTERVAL_MS);
  70  |     }
  71  |   }
  72  |   throw lastError;
  73  | }
  74  | 
  75  | test.describe("ChainVerify Full Flow E2E (live Render backend)", () => {
  76  |   test.setTimeout(300000);
  77  | 
  78  |   test("register + login → dashboard — full browser auth flow", async ({ page }) => {
  79  |     // Capture diagnostics for debugging login failures
  80  |     const jsErrors: string[] = [];
  81  |     const failedRequests: string[] = [];
  82  |     page.on("pageerror", (err) => jsErrors.push(err.message));
  83  |     page.on("requestfailed", (req) => failedRequests.push(`${req.method()} ${req.url()}`));
  84  |     page.on("response", (res) => {
  85  |       if (res.url().includes("/auth/") && !res.ok()) {
  86  |         failedRequests.push(`${res.status()} ${res.url()}`);
  87  |       }
  88  |     });
  89  | 
  90  |     const username = `e2e_user_${Date.now().toString(36)}`;
  91  | 
  92  |     // --- Step 1: Register via direct API ---
  93  |     const apiContext = await request.newContext();
  94  |     await retryApiCall(async () => {
  95  |       const regRes = await apiContext.post(`${API_BASE}/auth/register`, {
  96  |         data: { username, password: PASSWORD, role: "manufacturer" },
  97  |       });
  98  |       if (regRes.status() !== 201) {
  99  |         const text = await regRes.text();
  100 |         throw new Error(`Registration failed: ${regRes.status()} ${text}`);
  101 |       }
  102 |     });
  103 |     await apiContext.dispose();
  104 | 
  105 |     // Space out auth calls to stay under the per-minute rate limit.
  106 |     await sleep(AUTH_INTERVAL_MS);
  107 | 
  108 |     // --- Step 2: Browser-based login ---
  109 |     await loginWithRetry(page, username, PASSWORD);
  110 | 
  111 |     // Log diagnostics if we got here
  112 |     if (jsErrors.length > 0) {
  113 |       console.log(`[${username}] JS ERRORS:`, jsErrors);
  114 |     }
  115 |     if (failedRequests.length > 0) {
  116 |       console.log(`[${username}] FAILED REQUESTS:`, failedRequests);
  117 |     }
  118 | 
  119 |     await expect(page.locator("text=Welcome back")).toBeVisible({ timeout: 5000 });
  120 |     await expect(
  121 |       page.getByRole("heading", { name: `Welcome back, ${username}` })
  122 |     ).toBeVisible();
  123 |   });
  124 | 
  125 |   test("register page renders and accepts input", async ({ page }) => {
  126 |     await page.goto("/register");
  127 |     await expect(page.locator("text=Create Account")).toBeVisible({ timeout: 10000 });
  128 | 
  129 |     const inputs = page.locator("input");
  130 |     await inputs.first().fill("e2e_user");
  131 |     await inputs.nth(1).fill(PASSWORD);
  132 | 
  133 |     const select = page.locator("select");
  134 |     await select.selectOption({ label: "Manufacturer" });
  135 | 
  136 |     await expect(page.getByRole("button", { name: /Register/i })).toBeEnabled();
  137 |   });
  138 | 
  139 |   test("login page renders and accepts input", async ({ page }) => {
  140 |     await page.goto("/login");
  141 |     await expect(page.locator("text=Sign In")).toBeVisible({ timeout: 10000 });
  142 | 
  143 |     const inputs = page.locator("input");
  144 |     await inputs.first().fill("e2e_user");
  145 |     await inputs.nth(1).fill(PASSWORD);
  146 | 
  147 |     await expect(page.getByRole("button", { name: /Login/i })).toBeEnabled();
  148 |   });
  149 | 
  150 |   test("verify page loads publicly for a product ID", async ({ page }) => {
  151 |     await page.goto("/verify/some-product-id-12345");
  152 |     await expect(page).toHaveURL("/verify/some-product-id-12345", { timeout: 10000 });
  153 |     await expect(page.locator("body")).toBeVisible();
  154 |     const status = await page.evaluate(() => {
  155 |       return document.body.innerText.includes("Verification Failed")
```