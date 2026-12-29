import { expect, test, type BrowserContext, type Page } from "@playwright/test"
import { demoAccounts, demoPassword } from "../lib/demo-accounts"

const origin = "http://localhost:3100"
let viewerCookies: Awaited<ReturnType<BrowserContext["cookies"]>>

async function signIn(
  page: Page,
  role: "Operations Admin" | "Read-only Viewer"
) {
  await page.goto("/sign-in")
  await page.getByRole("button", { name: role }).click()
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Operations overview" })
  ).toBeVisible()
}

test.beforeAll(async ({ browser }) => {
  const session = await browser.newPage({ baseURL: origin })
  try {
    await signIn(session, "Read-only Viewer")
    viewerCookies = await session.context().cookies(origin)
  } finally {
    await session.close()
  }
})

async function openViewerDashboard(page: Page) {
  await page.context().addCookies(viewerCookies)
  await page.goto("/dashboard")
  await expect(
    page.getByRole("heading", { name: "Operations overview" })
  ).toBeVisible()
}

test("admin signs in, reads request coordinates, confirms cancellation, and signs out", async ({
  page,
}) => {
  await signIn(page, "Operations Admin")
  const requestButton = page.getByRole("button", { name: "SR-1040" })
  await requestButton.press("Enter")
  const dialog = page.getByRole("dialog", { name: "Request SR-1040" })
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(requestButton).toBeFocused()

  await requestButton.press("Enter")
  await expect(dialog.getByText("Pickup coordinates")).toBeVisible()
  await expect(dialog.getByText("Destination coordinates")).toBeVisible()
  await dialog.getByRole("button", { name: "Cancel request" }).click()
  await dialog.getByRole("button", { name: "Keep request" }).click()
  await expect(dialog.getByText("Pending", { exact: true })).toBeVisible()
  await dialog.getByRole("button", { name: "Cancel request" }).click()
  const cancellation = "**/api/requests/SR-1040/cancel"
  let releaseRequest!: () => void
  const responseReady = new Promise<void>((resolve) => {
    releaseRequest = resolve
  })
  await page.route(cancellation, async (route) => {
    await responseReady
    await route.fulfill({ status: 503, json: { message: "Test outage" } })
  })
  try {
    await dialog.getByRole("button", { name: "Confirm cancellation" }).click()
    await expect(
      dialog.getByRole("button", { name: "Cancelling…" })
    ).toBeDisabled()
  } finally {
    releaseRequest()
  }
  await expect(dialog.getByRole("alert")).toContainText(
    "temporarily unavailable"
  )
  await page.unroute(cancellation)
  await dialog.getByRole("button", { name: "Confirm cancellation" }).click()
  await expect(dialog.getByRole("status")).toHaveText("Request cancelled.")
  await expect(dialog.getByText("Cancelled", { exact: true })).toBeVisible()
  await dialog.getByRole("button", { name: "Close", exact: true }).click()
  await expect(
    page.getByRole("row").filter({ hasText: "SR-1040" })
  ).toContainText("Cancelled")
  expect(
    (
      await page.request.post("/api/requests/SR-1040/cancel", {
        headers: { Origin: origin },
      })
    ).status()
  ).toBe(409)
  expect(
    (
      await page.request.post("/api/requests/unknown/cancel", {
        headers: { Origin: origin },
      })
    ).status()
  ).toBe(404)
  expect(
    (
      await page.request.post("/api/requests/SR-1038/cancel", {
        headers: { Origin: "https://other.example" },
      })
    ).status()
  ).toBe(403)
  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(
    page.getByRole("heading", { name: "Sign in to Relay" })
  ).toBeVisible()
  expect((await page.request.get("/api/auth/me")).status()).toBe(401)
})

test("viewer can read details and the API forbids cancellation", async ({
  page,
}) => {
  await openViewerDashboard(page)
  await page.getByRole("button", { name: "SR-1039" }).click()
  const dialog = page.getByRole("dialog", { name: "Request SR-1039" })
  await expect(dialog.getByText("Pending", { exact: true })).toBeVisible()
  await expect(
    dialog.getByRole("button", { name: "Cancel request" })
  ).toHaveCount(0)
  const forbidden = await page.request.post("/api/requests/SR-1039/cancel", {
    headers: { Origin: origin },
  })
  expect(forbidden.status()).toBe(403)
  expect(
    (
      await page.request
        .get("/api/requests/SR-1039")
        .then((response) => response.json())
    ).status
  ).toBe("Pending")
})

test("request list recovers from a failed fetch and supports status, sort, pagination, and search", async ({
  page,
}) => {
  const list = "**/api/requests?*"
  await page.route(list, (route) =>
    route.fulfill({ status: 503, json: { message: "Test outage" } })
  )
  await openViewerDashboard(page)
  await expect(
    page.getByRole("alert").filter({ hasText: "temporarily unavailable" })
  ).toBeVisible()
  await page.unroute(list)
  await page.getByRole("button", { name: "Retry requests" }).click()
  await expect(page.getByText("1–8 of 40 requests")).toBeVisible()
  await page.getByRole("button", { name: "Next page" }).click()
  await expect(page.getByText("9–16 of 40 requests")).toBeVisible()
  await page.getByLabel("Filter by status").selectOption("Accepted")
  await expect(page.getByText("1–8 of 8 requests")).toBeVisible()
  await page.getByRole("button", { name: "Request ID", exact: true }).click()
  await expect(
    page.getByRole("columnheader", { name: "Request ID" })
  ).toHaveAttribute("aria-sort", "ascending")
  await page
    .getByRole("searchbox")
    .or(page.getByRole("textbox", { name: "Search requests" }))
    .fill("does-not-exist")
  await expect(page.getByText("No requests found")).toBeVisible()
  await page.getByRole("button", { name: "Clear filters" }).click()
  await expect(page.getByText("1–8 of 40 requests")).toBeVisible()
})

test("protected routes redirect and an expired session returns to sign-in", async ({
  page,
}) => {
  for (const path of ["/dashboard", "/providers", "/providers/map"]) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/sign-in$/)
  }
  expect((await page.request.get("/api/requests")).status()).toBe(401)
  await openViewerDashboard(page)
  await expect(page.getByText("Live updates", { exact: true })).toBeVisible()
  await page.context().clearCookies()
  await expect(
    page.getByText("Your session expired. Sign in again to continue.")
  ).toBeVisible({ timeout: 12_000 })
})

test("the overview opens with the map and provider links still open the dedicated map", async ({
  page,
}) => {
  await page.context().addCookies(viewerCookies)
  await page.goto("/")
  await expect(page).toHaveURL(/\/dashboard$/)
  const overviewMap = page.getByRole("region", {
    name: /Interactive street map/,
  })
  await expect(
    overviewMap.getByRole("button", { name: "Locate Jordan Lee" })
  ).toBeVisible()
  const requests = page.getByRole("table", { name: "Service requests" })
  await expect(requests).toBeVisible()
  const [mapBounds, requestBounds] = await Promise.all([
    overviewMap.boundingBox(),
    requests.boundingBox(),
  ])
  expect(mapBounds!.y + mapBounds!.height).toBeLessThan(requestBounds!.y)

  await page.getByRole("link", { name: "Providers", exact: true }).click()
  await expect(page).toHaveURL(/\/providers$/)
  const table = page.getByRole("table", { name: "All providers" })
  const totals = page.getByRole("region", { name: "Provider status overview" })
  await expect(totals).toContainText(/Available\s*3/)
  await expect(totals).toContainText(/In service\s*2/)
  await expect(totals).toContainText(/Offline\s*1/)
  await expect(totals).toContainText(/Stale locations\s*1/)
  await expect(page.getByText("Demo workspace", { exact: true })).toHaveCount(0)
  await expect(table.getByRole("row")).toHaveCount(7)
  await expect(
    table.getByRole("row").filter({ hasText: "Jamie Cole" })
  ).toContainText("Stale")
  await expect(
    page.getByRole("link", { name: "Providers", exact: true })
  ).toHaveAttribute("aria-current", "page")
  await table.getByRole("link", { name: "Show Jordan Lee on map" }).click()
  await expect(page).toHaveURL(/\/providers\/map\?provider=P-1$/)
  await expect(
    page.getByRole("heading", { name: "Provider map", level: 1 })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Locate Jordan Lee" })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator(".map-selection")).toContainText("Linda Street")
  await expect(
    page.getByRole("link", { name: /OpenStreetMap contributors/ })
  ).toBeVisible()
  const canvas = page
    .getByRole("region", { name: /Interactive street map/ })
    .locator("canvas")
  await expect
    .poll(() =>
      canvas.evaluate((surface: HTMLCanvasElement) => {
        const pixels = surface
          .getContext("2d")!
          .getImageData(0, 0, surface.width, surface.height).data
        const colors = new Set<number>()
        for (let offset = 0; offset < pixels.length; offset += 109 * 4) {
          colors.add(
            (pixels[offset] << 16) |
              (pixels[offset + 1] << 8) |
              pixels[offset + 2]
          )
          if (colors.size > 10) return true
        }
        return false
      })
    )
    .toBe(true)
  await expect(table).toHaveCount(0)
  await page.getByRole("button", { name: "Reset map view" }).click()
  await expect(
    page
      .getByRole("region", { name: /Interactive street map/ })
      .getByRole("button", { name: /^Locate / })
  ).toHaveCount(6)
})

test("mobile provider map reports stale locations and reconnects to an updated API snapshot", async ({
  page,
  playwright,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openViewerDashboard(page)
  await page.getByRole("link", { name: "Provider map", exact: true }).click()
  await expect(page).toHaveURL(/\/providers\/map$/)
  await expect(page.getByText("Live updates", { exact: true })).toBeVisible()
  await expect(
    page.getByRole("button", { name: /^6 Jamie Cole/ })
  ).toContainText("Stale")
  const staleMarker = page.getByRole("button", { name: "Locate Jamie Cole" })
  await expect(staleMarker).toHaveClass(/\boffline\b/)
  await expect(staleMarker).toHaveClass(/\bstale\b/)
  await page.getByRole("button", { name: "Locate Jordan Lee" }).click()
  await expect(page.locator(".map-selection")).toContainText("Jordan Lee")
  await page.getByRole("button", { name: "Zoom in" }).click()
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeEnabled()

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )
  await page.getByRole("link", { name: "Overview", exact: true }).click()
  await expect(
    page.getByRole("heading", { name: "Operations overview" })
  ).toBeVisible()

  const feed = "**/api/events?*"
  await page.route(feed, (route) => route.abort())
  await expect(page.getByText("Reconnecting", { exact: true })).toBeVisible({
    timeout: 12_000,
  })
  const admin = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  })
  try {
    const login = await admin.post("/api/auth/login", {
      data: { email: demoAccounts[0].email, password: demoPassword },
    })
    expect(login.status()).toBe(200)
    expect((await admin.post("/api/requests/SR-1037/cancel")).status()).toBe(
      200
    )
    await expect(
      page.getByRole("row").filter({ hasText: "SR-1037" })
    ).toContainText("Pending")
  } finally {
    await admin.dispose()
  }
  await page.unroute(feed)
  await expect(page.getByText("Live updates", { exact: true })).toBeVisible({
    timeout: 12_000,
  })
  await expect(
    page.getByRole("row").filter({ hasText: "SR-1037" })
  ).toContainText("Cancelled")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )
})
