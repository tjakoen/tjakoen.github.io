// At phone width the mailbox shows the list or one message, never both, and a message opens with a
// Back control and its reasons to write on screen without scrolling the letter.
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("the list owns the screen until a message is opened", async ({ page }) => {
  await page.goto("/mail");
  const box = page.locator("[data-mailbox]");
  await expect(box).toHaveAttribute("data-view", "list");
  await expect(page.locator(".mailbox__list")).toBeVisible();
  await expect(page.locator(".mailbox__pane")).toBeHidden();
});

test("a message opens full height with Back, and the reasons are above the fold", async ({ page }) => {
  await page.goto("/mail");
  await page.locator(".mailbox__item").first().click();
  const box = page.locator("[data-mailbox]");
  await expect(box).toHaveAttribute("data-view", "read");
  await expect(page.locator(".mailbox__list")).toBeHidden();
  await expect(page.locator(".mailfoot")).toBeHidden();
  const hiring = page.getByRole("link", { name: /I.m hiring/ });
  await expect(hiring).toBeVisible();
  const bottom = await hiring.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(bottom, "the first reason sits inside the 812px viewport").toBeLessThan(700);
  await page.locator("[data-mail-back]").click();
  await expect(box).toHaveAttribute("data-view", "list");
  await expect(page.locator(".mailbox__list")).toBeVisible();
});

test("a desktop window still shows the panes side by side with no Back control", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/mail");
  await expect(page.locator(".mailbox__list")).toBeVisible();
  await expect(page.locator(".mailbox__pane")).toBeVisible();
  await expect(page.locator("[data-mail-back]")).toBeHidden();
});
