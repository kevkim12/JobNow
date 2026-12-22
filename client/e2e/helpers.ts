import { expect, type Page } from "@playwright/test";

export const PASSWORD = "Test-pass1!";

/** Short, unique names, so runs do not collide. */
export const unique = (prefix: string) =>
  `${prefix}${Date.now().toString(36).slice(-6)}`;

export async function signUp(page: Page, name: string) {
  const email = `${name.toLowerCase()}@example.test`;
  await page.goto("/signup");
  await page.getByPlaceholder("Name").fill(name);
  await page.getByPlaceholder("you@example.com").fill(email);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByText("Registration successful.")).toBeVisible();

  await page.goto("/login");
  await page.getByPlaceholder("you@example.com").fill(email);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: /Login/ }).click();
  await expect(page.getByTitle("Your profile")).toContainText(name);
}

export async function deleteAccount(page: Page) {
  await page.goto("/profile");
  await page.getByLabel("Your password, to confirm").fill(PASSWORD);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Your account was deleted.")).toBeVisible();
}
