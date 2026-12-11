import { test, expect, type Page } from "@playwright/test";
import { PROFILE_A, PROFILE_B, seedState } from "./helpers/app-state";

// Критерії MSH-07 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-07.N — N-й пункт розділу MSH-07.
// Тести працюють через браузер Chromium на сервері npm run dev.

async function expectPlan(
  page: Page,
  expected: { bmr?: number; tdee?: number; adjustment: string; target: number },
  where: string,
) {
  const plan = page.getByTestId("calorie-plan");
  await expect(plan, where).toBeVisible();
  if (expected.bmr !== undefined) {
    await expect(plan.getByTestId("plan-bmr"), where).toHaveText(`${expected.bmr} ккал`);
  }
  if (expected.tdee !== undefined) {
    await expect(plan.getByTestId("plan-tdee"), where).toHaveText(`${expected.tdee} ккал`);
  }
  await expect(plan.getByTestId("plan-adjustment"), where).toHaveText(expected.adjustment);
  await expect(plan.getByTestId("plan-target"), where).toHaveText(`${expected.target} ккал`);
}

test.describe("MSH-07. Показ добової норми", () => {
  test("MSH-07.1: для профілю А на огляді та в профілі видно 1420, 2201, дефіцит і норму 1871 ккал", async ({ page }) => {
    await seedState(page, { profile: PROFILE_A }, "/");
    await expectPlan(page, { bmr: 1420, tdee: 2201, adjustment: "дефіцит", target: 1871 }, "огляд");

    await page.goto("/profile");
    await expectPlan(page, { bmr: 1420, tdee: 2201, adjustment: "дефіцит", target: 1871 }, "профіль");
  });

  test("MSH-07.2: для профілю Б видно режим утримання і норму 2798 ккал", async ({ page }) => {
    await seedState(page, { profile: PROFILE_B }, "/");
    await expectPlan(page, { bmr: 1805, tdee: 2798, adjustment: "утримання", target: 2798 }, "огляд");

    await page.goto("/profile");
    await expectPlan(page, { bmr: 1805, tdee: 2798, adjustment: "утримання", target: 2798 }, "профіль");
  });

  test("MSH-07.3: зміна цілі з 65 на 70 кг у профілі А одразу після збереження дає утримання і 2201 ккал", async ({ page }) => {
    await seedState(page, { profile: PROFILE_A }, "/profile");
    await expectPlan(page, { adjustment: "дефіцит", target: 1871 }, "до зміни");

    await page.getByLabel("Цільова вага, кг").fill("70");
    // До збереження норма не змінюється.
    await expectPlan(page, { adjustment: "дефіцит", target: 1871 }, "до збереження");

    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    // Без перезавантаження й окремої кнопки перерахунку.
    await expectPlan(page, { bmr: 1420, tdee: 2201, adjustment: "утримання", target: 2201 }, "після збереження");

    await page.goto("/");
    await expectPlan(page, { adjustment: "утримання", target: 2201 }, "огляд");
  });

  test("MSH-07.4: без профілю блок норми не показує нулі замість плану", async ({ page }) => {
    for (const path of ["/", "/profile"]) {
      await page.goto(path);
      await expect(page.locator("main"), path).not.toContainText("Завантаження");
      await expect(page.getByTestId("calorie-plan"), path).toHaveCount(0);
      await expect(page.locator("main"), path).not.toContainText(/\b0\b/);
      await expect(page.locator("main"), path).not.toContainText("ккал");
    }
  });
});
