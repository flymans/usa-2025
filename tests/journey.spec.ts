import { expect, test, type Page } from "@playwright/test";

async function openJourney(page: Page) {
  const routeResponse = await page.request.get("/usa/data/route-2025.json");
  expect(routeResponse.status()).toBe(200);
  await page.goto("/usa/");
  await expect(page.locator(".route")).toHaveCount(1);
}

test("loads the route without SVG or console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await openJourney(page);

  await expect(page.getByRole("heading", { level: 1, name: "Америка" })).toBeVisible();
  await expect(page.getByRole("button", { name: "01. Старт · Нью-Йорк" })).toBeVisible();
  await expect(page.locator(".route")).toHaveAttribute("d", /^M -?\d/);
  expect(errors).toEqual([]);
});

test("keeps stops clickable after zooming", async ({ page }) => {
  await openJourney(page);

  await page.getByRole("button", { name: "Приблизить карту" }).click();
  await page.getByRole("button", { name: "04. Чикаго" }).click();

  await expect(page.locator(".storyCard h2")).toHaveText("Чикаго");
  await expect(page.getByRole("button", { name: "04. Чикаго" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("disables zoom controls at their limits and resets the map", async ({ page }) => {
  await openJourney(page);

  const zoomIn = page.getByRole("button", { name: "Приблизить карту" });
  const zoomOut = page.getByRole("button", { name: "Отдалить карту" });
  const reset = page.getByRole("button", { name: "Сбросить масштаб" });

  await expect(zoomOut).toBeDisabled();
  await expect(reset).toBeDisabled();

  while (await zoomIn.isEnabled()) await zoomIn.click();
  await expect(zoomIn).toBeDisabled();
  await expect(zoomOut).toBeEnabled();

  await reset.click();
  await expect(zoomOut).toBeDisabled();
  await expect(reset).toBeDisabled();
  await expect(page.locator(".mapViewport")).toHaveAttribute(
    "transform",
    "translate(0 0) scale(1)",
  );
});

test("zooms around the double-clicked point", async ({ page }) => {
  await openJourney(page);
  const viewport = page.locator(".mapViewport");
  const before = await viewport.getAttribute("transform");

  await page.locator(".mapSvg").dblclick({ position: { x: 500, y: 250 } });

  await expect(viewport).not.toHaveAttribute("transform", before ?? "");
  await expect(page.getByRole("button", { name: "Отдалить карту" })).toBeEnabled();
});

test.describe("responsive marker sizing", () => {
  test("keeps desktop markers at a constant screen size", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openJourney(page);
    const marker = page.locator('.stop[aria-label="04. Чикаго"] circle');
    const before = await marker.boundingBox();

    await page.getByRole("button", { name: "Приблизить карту" }).click();
    await page.waitForTimeout(250);
    const after = await marker.boundingBox();

    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(Math.abs(after!.width - before!.width)).toBeLessThan(1);
  });

  test("enlarges markers and uses more space on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openJourney(page);
    await page.waitForTimeout(250);
    const marker = page.locator('.stop[aria-label="04. Чикаго"] circle');
    const before = await marker.boundingBox();

    await page.getByRole("button", { name: "Приблизить карту" }).click();
    await page.waitForTimeout(250);
    const after = await marker.boundingBox();
    const layout = await page.evaluate(() => ({
      viewportHeight: window.innerHeight,
      pageHeight: document.body.scrollHeight,
      mapHeight: document.querySelector(".mapSvg")?.getBoundingClientRect().height ?? 0,
    }));

    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    expect(after!.width).toBeGreaterThan(before!.width * 1.1);
    expect(layout.mapHeight).toBeGreaterThanOrEqual(360);
    expect(layout.mapHeight).toBeLessThanOrEqual(440);
    expect(layout.pageHeight).toBeGreaterThanOrEqual(layout.viewportHeight);
  });
});
