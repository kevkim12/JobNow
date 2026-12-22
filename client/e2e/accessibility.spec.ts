import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { deleteAccount, signUp, unique } from "./helpers";

async function problems(page: Page) {
  // Entry animations fade text in, which would read as low contrast.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  return violations.flatMap((violation) =>
    violation.nodes.map(
      (node) =>
        `${violation.id} ${node.target.join(" ")} ${node.any[0]?.message ?? ""}`
    )
  );
}

for (const theme of ["light", "dark"] as const) {
  test(`pages have no detectable problems in ${theme} mode`, async ({ page }) => {
    await page.addInitScript(
      (value) => window.localStorage.setItem("theme", value),
      theme
    );
    const found: string[] = [];
    const check = async (path: string) => {
      await page.goto(path);
      found.push(...(await problems(page)).map((item) => `${path}: ${item}`));
    };

    for (const path of ["/", "/gigs", "/jobs", "/login", "/signup"]) {
      await check(path);
    }
    await signUp(page, unique("Axe"));
    for (const path of ["/profile", "/messages", "/activity", "/my-gigs", "/saved"]) {
      await check(path);
    }
    await deleteAccount(page);
    expect(found).toEqual([]);
  });
}
