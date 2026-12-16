import { test, expect, type Page } from "@playwright/test";
import { readState } from "./helpers/app-state";

// Регресія: профіль зберігався в localStorage, але сторінки, відкриті до збереження,
// показували старий стан. З cacheComponents Next.js під час переходу ховає сторінку
// разом зі станом React (Activity), а компоненти копіювали дані в useState лише раз.
// Тепер вони читають стан через useAppState() з lib/data.ts.

const TODAY = "2026-12-16";

function nav(page: Page, name: string) {
  return page.getByRole("navigation", { name: "Розділи" }).getByRole("link", { name, exact: true });
}

function invitation(page: Page) {
  return page.getByTestId("profile-invitation").filter({ visible: true });
}

async function fillProfile(page: Page) {
  await page.locator("#displayName").fill("Богдана");
  await page.getByRole("radio", { name: "Жінка" }).check();
  await page.locator("#ageYears").fill("25");
  await page.locator("#heightCm").fill("165");
  await page.locator("#currentWeightKg").fill("65");
  await page.locator("#targetWeightKg").fill("60");
  await page.locator("#activityLevel").selectOption("light");
}

test.describe("Збереження профілю й перехід між розділами", () => {
  test("профіль → щоденник → порція → оновлення сторінки, коли щоденник відкривали до профілю", async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`));
    // Користувачка спершу заглядає в розділи без профілю.
    await page.goto("/");
    await expect(invitation(page)).toHaveCount(1);
    await nav(page, "Щоденник").click();
    await expect(page).toHaveURL(/\/diary$/);
    await expect(invitation(page)).toHaveCount(1);
    await nav(page, "Прогрес").click();
    await expect(invitation(page)).toHaveCount(1);

    // Заповнює й зберігає профіль.
    await nav(page, "Профіль").click();
    await fillProfile(page);
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    expect((await readState(page))?.profile?.displayName).toBe("Богдана");

    // Раніше відкриті розділи бачать профіль без оновлення сторінки.
    await nav(page, "Щоденник").click();
    await expect(page).toHaveURL(/\/diary$/);
    await expect(invitation(page)).toHaveCount(0);
    await expect(page.locator("#entry-grams")).toBeVisible();

    // Додає порцію.
    await page.locator("#entry-mealType").selectOption("lunch");
    await page.locator("#entry-productId").selectOption("catalog-chicken-breast");
    await page.locator("#entry-grams").fill("150");
    await page.getByRole("button", { name: "Додати до щоденника" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText(
      "Додано: Куряче філе варене, 150 г — 248 ккал.",
    );

    await nav(page, "Прогрес").click();
    await expect(invitation(page)).toHaveCount(0);
    await nav(page, "Головна").click();
    await expect(invitation(page)).toHaveCount(0);
    await expect(page.locator("main")).toContainText("Вітаємо, Богдана!");

    // Після оновлення сторінки профіль і запис на місці.
    await page.goto("/diary");
    await page.reload();
    await expect(invitation(page)).toHaveCount(0);
    await expect(page.getByTestId("food-entry")).toHaveCount(1);
    await expect(page.getByTestId("meal-lunch").getByTestId("entry-calories")).toHaveText("248 ккал");

    const saved = await readState(page);
    expect(saved?.profile?.displayName).toBe("Богдана");
    expect(saved?.foodEntries.map((entry) => [entry.productName, entry.grams, entry.calories])).toEqual([
      ["Куряче філе варене", 150, 248],
    ]);
  });

  test("власний продукт із каталогу одразу доступний у раніше відкритому щоденнику", async ({ page }) => {
    await page.goto("/profile");
    await fillProfile(page);
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");

    await nav(page, "Щоденник").click();
    await expect(page).toHaveURL(/\/diary$/);
    await expect(page.locator("#entry-productId")).toBeVisible();
    await expect(page.locator("#entry-productId option", { hasText: "Хумус" })).toHaveCount(0);

    await nav(page, "Каталог").click();
    await page.getByLabel("Назва", { exact: true }).fill("Хумус");
    await page.getByLabel("Калорії на 100 г, ккал").fill("166");
    await page.getByLabel("Білки на 100 г, г").fill("7.9");
    await page.getByLabel("Жири на 100 г, г").fill("9.6");
    await page.getByLabel("Вуглеводи на 100 г, г").fill("14.3");
    await page.getByRole("button", { name: "Додати продукт" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Продукт «Хумус» додано.");

    await nav(page, "Щоденник").click();
    await expect(page).toHaveURL(/\/diary$/);
    await expect(page.locator("#entry-productId option", { hasText: "Хумус" })).toHaveCount(1);
  });

  test("зважування оновлює поточну вагу в раніше відкритій формі профілю, і «Зберегти» її не затирає", async ({ page }) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`));
    await page.goto("/profile");
    await fillProfile(page);
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");

    await nav(page, "Прогрес").click();
    await page.locator("#weight-date").fill(TODAY);
    await page.locator("#weight-weightKg").fill("64.2");
    await page.getByRole("button", { name: "Зберегти зважування" }).click();
    expect((await readState(page))?.profile?.currentWeightKg).toBe(64.2);

    await nav(page, "Профіль").click();
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.locator("#currentWeightKg")).toHaveValue("64.2");
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    expect((await readState(page))?.profile?.currentWeightKg).toBe(64.2);
  });
});
