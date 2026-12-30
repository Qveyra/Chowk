import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";

const viewports = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];
const routes = ["/", "/demo-shop", "/admin", "/superadmin"];

for (const viewport of viewports) {
  for (const route of routes) {
    test(`${route} at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      const reportDir = join(process.cwd(), ".responsive-report");
      await mkdir(reportDir, { recursive: true });
      await page.setViewportSize(viewport);
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      const undersized =
        viewport.width < 768
          ? await page.locator("button:visible, a:visible").evaluateAll((nodes) =>
              nodes
                .filter((node) => {
                  const box = node.getBoundingClientRect();
                  return box.width < 44 || box.height < 44;
                })
                .map((node) => {
                  const box = node.getBoundingClientRect();
                  return `${node.tagName}:${node.textContent?.trim()} ${box.width}x${box.height}`;
                }),
            )
          : [];
      expect(overflow, `${route} at ${viewport.width}px overflows`).toBe(false);
      if (viewport.width < 768) {
        expect(
          undersized.length,
          `${route} at ${viewport.width}px has undersized tap targets: ${undersized.join(", ")}`,
        ).toBe(0);
      }
      await page.screenshot({
        path: join(
          reportDir,
          `${route === "/" ? "home" : route.slice(1).replaceAll("/", "-")}-${viewport.width}x${viewport.height}.png`,
        ),
        fullPage: true,
      });
    });
  }
}
