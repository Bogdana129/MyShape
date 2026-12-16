import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import {
  FOOD_ENTRY_ERROR_MESSAGES,
  FOOD_ENTRY_SAVE_ERROR_MESSAGE,
  validateFoodEntryForm,
} from "../src/lib/diary";
import { CATALOG_PRODUCTS } from "../src/lib/catalog";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Критерії MSH-19 — розділ «Критерії перевірки» в docs/FORMS.md.
// Номер MSH-19.N — N-й пункт того розділу.

const TODAY = "2026-12-16";
const CHICKEN = "catalog-chicken-breast"; // 165 ккал/100 г

async function openDiary(page: Page) {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`));
  await seedState(page, { profile: PROFILE_A }, "/diary");
  await expect(submitButton(page)).toBeVisible();
}

function submitButton(page: Page) {
  return page.locator('form button[type="submit"]').first();
}

function field(page: Page, name: "date" | "mealType" | "productId" | "grams") {
  return page.locator(`#entry-${name}`);
}

function entries(page: Page) {
  return page.getByTestId("food-entry");
}

async function fillValid(page: Page, grams = "150") {
  await field(page, "mealType").selectOption("lunch");
  await field(page, "productId").selectOption(CHICKEN);
  await field(page, "grams").fill(grams);
}

test.describe("MSH-19. Специфікація форми «Додати порцію»", () => {
  test("тексти помилок збігаються з таблицею docs/FORMS.md", () => {
    const spec = readFileSync("docs/FORMS.md", "utf8");
    for (const message of [...Object.values(FOOD_ENTRY_ERROR_MESSAGES), FOOD_ENTRY_SAVE_ERROR_MESSAGE]) {
      expect(spec).toContain(`«${message}»`);
    }
  });

  test("MSH-19.1: порожня форма показує помилки під полями й переводить фокус на «Продукт»", async ({ page }) => {
    await openDiary(page);
    await submitButton(page).click();

    await expect(page.locator("#entry-productId-error")).toHaveText(FOOD_ENTRY_ERROR_MESSAGES.productId);
    await expect(page.locator("#entry-grams-error")).toHaveText(FOOD_ENTRY_ERROR_MESSAGES.grams);
    // Помилка стоїть одразу під своїм полем.
    await expect(page.locator("#entry-productId + #entry-productId-error")).toHaveCount(1);
    await expect(page.locator("#entry-grams + #entry-grams-error")).toHaveCount(1);
    for (const name of ["productId", "grams"] as const) {
      await expect(field(page, name)).toHaveAttribute("aria-invalid", "true");
      await expect(field(page, name)).toHaveAttribute("aria-describedby", `entry-${name}-error`);
    }
    // Дата й прийом їжі мають типові правильні значення.
    for (const name of ["date", "mealType"] as const) {
      await expect(field(page, name)).not.toHaveAttribute("aria-invalid");
    }

    await expect(field(page, "productId")).toBeFocused();
    await expect(entries(page)).toHaveCount(0);
    expect((await readState(page))?.foodEntries).toEqual([]);
  });

  test("MSH-19.2: межі ваги порції", async ({ page }) => {
    const products = [...CATALOG_PRODUCTS];
    const values = (grams: string) => ({ date: TODAY, mealType: "lunch" as const, productId: CHICKEN, grams });
    for (const grams of ["0", "2001", "-5", "150.25", "абв", "", "1e3", "2000.1"]) {
      const result = validateFoodEntryForm(values(grams), products);
      expect(result.ok, grams).toBe(false);
      expect(!result.ok && result.errors.grams, grams).toBe(FOOD_ENTRY_ERROR_MESSAGES.grams);
    }
    for (const [grams, parsed] of [["1", 1], ["2000", 2000], ["150,5", 150.5], [" 150 ", 150]] as const) {
      const result = validateFoodEntryForm(values(grams), products);
      expect(result.ok && result.input.grams, grams).toBe(parsed);
    }

    await openDiary(page);
    await fillValid(page);
    for (const grams of ["0", "2001", "-5", "150.25", "абв"]) {
      await field(page, "grams").fill(grams);
      await submitButton(page).click();
      await expect(page.locator("#entry-grams-error"), grams).toHaveText(FOOD_ENTRY_ERROR_MESSAGES.grams);
    }
    await expect(entries(page)).toHaveCount(0);

    for (const [grams, shown] of [["1", "1 г"], ["2000", "2000 г"], ["150,5", "150.5 г"], [" 150 ", "150 г"]]) {
      await field(page, "grams").fill(grams);
      await submitButton(page).click();
      await expect(page.locator("main").getByRole("status"), grams).toContainText(shown);
    }
    await expect(entries(page)).toHaveCount(4);
    await expect(page.locator("#entry-grams-error")).toHaveCount(0);
  });

  test("MSH-19.3: 150 г продукту 165 ккал/100 г — 248 ккал; очищається лише вага", async ({ page }) => {
    await openDiary(page);
    await fillValid(page);
    await submitButton(page).click();

    await expect(page.locator("main").getByRole("status")).toHaveText(
      "Додано: Куряче філе варене, 150 г — 248 ккал.",
    );
    await expect(page.getByTestId("meal-lunch").getByTestId("entry-calories")).toHaveText("248 ккал");
    await expect(field(page, "grams")).toHaveValue("");
    await expect(field(page, "date")).toHaveValue(TODAY);
    await expect(field(page, "mealType")).toHaveValue("lunch");
    await expect(field(page, "productId")).toHaveValue(CHICKEN);
  });

  test("MSH-19.4: подвійне надсилання створює рівно один запис", async ({ page }) => {
    await openDiary(page);

    // Два надсилання в одному завданні браузера: React ще не встиг перемалювати кнопку.
    await fillValid(page);
    await page.evaluate(() => {
      const form = document.querySelector<HTMLInputElement>("#entry-grams")!.form!;
      form.requestSubmit();
      form.requestSubmit();
    });
    await expect(page.locator("main").getByRole("status")).toContainText("248 ккал");
    await expect(entries(page)).toHaveCount(1);

    // Клік разом з Enter (неявне надсилання форми).
    await field(page, "grams").fill("100");
    await page.evaluate(() => {
      const form = document.querySelector<HTMLInputElement>("#entry-grams")!.form!;
      form.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
      form.requestSubmit();
    });
    await expect(page.locator("main").getByRole("status")).toContainText("100 г");
    await expect(entries(page)).toHaveCount(2);

    // Справжній подвійний клік.
    await field(page, "grams").fill("50");
    await submitButton(page).dblclick();
    await expect(page.locator("main").getByRole("status")).toContainText("50 г");
    await expect(entries(page)).toHaveCount(3);

    expect((await readState(page))?.foodEntries.map((entry) => entry.grams)).toEqual([150, 100, 50]);
    await expect(page.locator("#entry-grams-error")).toHaveCount(0);
  });

  test("MSH-19.5: під час збереження кнопка вимкнена з текстом «Збереження…»", async ({ page }) => {
    await openDiary(page);
    await fillValid(page);
    await expect(submitButton(page)).toHaveText("Додати до щоденника");
    await expect(submitButton(page)).toBeEnabled();

    // Записуємо кожен стан кнопки, який браузер встиг показати.
    await page.evaluate(() => {
      const button = document.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
      const states: { disabled: boolean; text: string; busy: string | null }[] = [];
      (window as unknown as { __buttonStates: typeof states }).__buttonStates = states;
      new MutationObserver(() =>
        states.push({ disabled: button.disabled, text: button.textContent ?? "", busy: button.getAttribute("aria-busy") }),
      ).observe(button, { attributes: true, childList: true, characterData: true, subtree: true });
    });

    await submitButton(page).click();
    await expect(page.locator("main").getByRole("status")).toContainText("248 ккал");

    const states = await page.evaluate(
      () => (window as unknown as { __buttonStates: unknown[] }).__buttonStates,
    );
    expect(states).toContainEqual({ disabled: true, text: "Збереження…", busy: "true" });
    await expect(submitButton(page)).toBeEnabled();
    await expect(submitButton(page)).toHaveText("Додати до щоденника");
    await expect(submitButton(page)).toHaveAttribute("aria-busy", "false");
  });

  test("MSH-19.6: збій сховища — повідомлення, значення лишаються, запису немає", async ({ page }) => {
    await openDiary(page);
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      (window as unknown as { __restoreSetItem: () => void }).__restoreSetItem = () => {
        Storage.prototype.setItem = original;
      };
      Storage.prototype.setItem = () => {
        throw new DOMException("Сховище переповнене", "QuotaExceededError");
      };
    });

    await fillValid(page);
    await submitButton(page).click();

    await expect(page.locator("main").getByRole("alert")).toHaveText(FOOD_ENTRY_SAVE_ERROR_MESSAGE);
    await expect(field(page, "mealType")).toHaveValue("lunch");
    await expect(field(page, "productId")).toHaveValue(CHICKEN);
    await expect(field(page, "grams")).toHaveValue("150");
    await expect(entries(page)).toHaveCount(0);
    await expect(page.locator("main").getByRole("status")).toHaveText("");
    await expect(submitButton(page)).toBeEnabled();
    await expect(submitButton(page)).toHaveText("Додати до щоденника");

    // «Спробуйте ще раз»: після відновлення сховища ті самі значення зберігаються.
    await page.evaluate(() => (window as unknown as { __restoreSetItem: () => void }).__restoreSetItem());
    await submitButton(page).click();
    await expect(page.locator("main").getByRole("status")).toHaveText(
      "Додано: Куряче філе варене, 150 г — 248 ккал.",
    );
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await expect(entries(page)).toHaveCount(1);
  });

  test("MSH-19.7: після помилки перевірки введені значення лишаються без змін", async ({ page }) => {
    await openDiary(page);
    await field(page, "date").fill("2026-12-20");
    await field(page, "mealType").selectOption("dinner");
    await field(page, "productId").selectOption("catalog-apple");
    await field(page, "grams").fill("150.25");
    await submitButton(page).click();

    await expect(page.locator("#entry-grams-error")).toHaveText(FOOD_ENTRY_ERROR_MESSAGES.grams);
    await expect(field(page, "date")).toHaveValue("2026-12-20");
    await expect(field(page, "mealType")).toHaveValue("dinner");
    await expect(field(page, "productId")).toHaveValue("catalog-apple");
    await expect(field(page, "grams")).toHaveValue("150.25");
    await expect(field(page, "grams")).toBeFocused();
    expect((await readState(page))?.foodEntries).toEqual([]);

    // Майбутня дата дозволена: після виправлення ваги запис зберігається.
    await field(page, "grams").fill("150");
    await submitButton(page).click();
    await expect(page.locator("main").getByRole("status")).toContainText("Яблуко, 150 г");
    expect((await readState(page))?.foodEntries.map((entry) => entry.date)).toEqual(["2026-12-20"]);
  });
});
