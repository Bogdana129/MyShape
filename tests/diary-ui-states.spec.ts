import { test, expect, type Page } from "@playwright/test";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Стани щоденника за розділом «UI States» у docs/PROJECT_DESIGN.md: Empty
// (порожній день і ?simulate=empty) та Error з кнопкою «Спробувати ще раз».
// Імітація ?simulate= працює лише на сервері npm run dev; те, що в продакшн-збірці
// вона не діє, перевіряє tests/home-ui-states.spec.ts.

const PROFILE_STATE = { profile: PROFILE_A };

/** Повідомлення про помилку всередині main: оголошувач маршрутів Next.js теж має role="alert". */
function errorAlert(page: Page) {
  return page.locator("main").getByRole("alert");
}

test.describe("Щоденник: стани Empty і Error (режим розробки)", () => {
  test("порожній день показує «За цей день ще немає записів.» і кнопку першої дії", async ({ page }) => {
    await seedState(page, PROFILE_STATE, "/diary");

    const empty = page.getByTestId("diary-empty");
    await expect(empty).toContainText("За цей день ще немає записів.");
    // Картки прийомів їжі лишаються на місці.
    await expect(page.getByTestId("meal-breakfast")).toBeVisible();

    await empty.getByRole("button", { name: "Додати першу порцію" }).click();
    await expect(page.getByLabel("Продукт", { exact: true })).toBeFocused();

    await page.getByLabel("Продукт", { exact: true }).selectOption("catalog-apple");
    await page.getByLabel("Вага порції, г").fill("150");
    await page.getByRole("button", { name: "Додати до щоденника" }).click();

    // Success: повідомлення про додавання, порожній стан зникає.
    await expect(page.locator("main").getByRole("status")).toContainText("Додано: Яблуко, 150 г");
    await expect(page.getByTestId("diary-empty")).toHaveCount(0);
  });

  test("?simulate=empty показує порожній стан, не змінюючи localStorage", async ({ page }) => {
    await seedState(page, PROFILE_STATE, "/diary");
    const before = await readState(page);

    await page.goto("/diary?simulate=empty");

    const empty = page.getByTestId("profile-invitation");
    await expect(empty).toBeVisible();
    await expect(empty.getByRole("link", { name: "Заповнити профіль" })).toHaveAttribute("href", "/profile");
    await expect(page.getByLabel("Вага порції, г")).toHaveCount(0);
    expect(await readState(page)).toEqual(before);

    await page.goto("/diary");
    await expect(page.getByLabel("Вага порції, г")).toBeVisible();
    expect(await readState(page)).toEqual(before);
  });

  test("?simulate=error показує помилку й кнопку «Спробувати ще раз» замість щоденника", async ({ page }) => {
    await seedState(page, PROFILE_STATE, "/diary");

    await page.goto("/diary?simulate=error");

    await expect(errorAlert(page)).toHaveText("Не вдалося завантажити дані.");
    await expect(page.getByRole("button", { name: "Спробувати ще раз" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Щоденник");
    await expect(page.getByLabel("Вага порції, г")).toHaveCount(0);
    await expect(page.getByTestId("diary-skeleton")).toHaveCount(0);
  });

  test("«Спробувати ще раз»: поки причина лишається — знову помилка, коли зникла — щоденник", async ({ page }) => {
    await seedState(page, PROFILE_STATE, "/diary");
    await page.goto("/diary?simulate=error");
    const retry = page.getByRole("button", { name: "Спробувати ще раз" });
    await expect(retry).toBeVisible();

    await retry.click();
    await expect(errorAlert(page)).toHaveText("Не вдалося завантажити дані.");
    await expect(page.getByLabel("Вага порції, г")).toHaveCount(0);

    // Причина помилки зникає (параметр імітації прибрано без перезавантаження).
    await page.evaluate(() => window.history.replaceState(window.history.state, "", "/diary"));
    await page.getByRole("button", { name: "Спробувати ще раз" }).click();

    await expect(page.getByLabel("Вага порції, г")).toBeVisible();
    await expect(page.getByTestId("error-state")).toHaveCount(0);
  });
});
