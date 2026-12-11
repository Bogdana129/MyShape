import { test, expect, type Page } from "@playwright/test";
import type { WeightEntry } from "../src/types/domain";
import { PROFILE_A, seedState } from "./helpers/app-state";

// Критерії MSH-13 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-13.N — N-й пункт розділу MSH-13.
// Тести працюють через браузер Chromium на сервері npm run dev.
// Профіль А: ціль 65 кг. «Сьогодні» зафіксовано: 10.12.2026.

function weighing(date: string, weightKg: number, n: number): WeightEntry {
  return {
    id: `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`,
    date,
    weightKg,
    createdAt: `${date}T07:00:00.000Z`,
  };
}

async function openProgress(page: Page, weightEntries: WeightEntry[]) {
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00.000Z"));
  await seedState(page, { profile: PROFILE_A, weightEntries }, "/progress");
  await expect(page.getByTestId("weight-progress")).toBeVisible();
}

function card(page: Page) {
  return page.getByTestId("weight-progress");
}

test.describe("MSH-13. Прогрес до цільової ваги", () => {
  test("MSH-13.1: за цілі 65 кг і записів 70, потім 68 кг видно останню вагу 68, різницю +3 і зміну −2 кг", async ({ page }) => {
    await openProgress(page, []);

    // Записи вводяться через форму журналу.
    for (const [date, weight] of [["2026-12-01", "70"], ["2026-12-05", "68"]]) {
      await page.getByLabel("Дата зважування").fill(date);
      await page.getByLabel("Вага, кг").fill(weight);
      await page.getByRole("button", { name: "Зберегти зважування" }).click();
      await expect(page.locator("main").getByRole("status")).toHaveText("Зважування збережено.");
    }

    await expect(card(page).getByTestId("progress-target")).toHaveText("65 кг");
    await expect(card(page).getByTestId("progress-latest")).toHaveText("68 кг");
    await expect(card(page).getByTestId("progress-remaining")).toHaveText("+3 кг");
    await expect(card(page).getByTestId("progress-change")).toHaveText("−2 кг");

    // Після перезавантаження те саме.
    await page.reload();
    await expect(card(page).getByTestId("progress-latest")).toHaveText("68 кг");
    await expect(card(page).getByTestId("progress-remaining")).toHaveText("+3 кг");
    await expect(card(page).getByTestId("progress-change")).toHaveText("−2 кг");
  });

  test("MSH-13.2: список іде від давнішої дати до новішої", async ({ page }) => {
    await openProgress(page, [
      weighing("2026-12-07", 68.4, 1),
      weighing("2026-11-28", 71, 2),
      weighing("2026-12-03", 69.6, 3),
    ]);

    const dates = await page
      .getByTestId("weight-entry")
      .evaluateAll((items) => items.map((item) => item.getAttribute("data-date")));
    expect(dates).toEqual(["2026-11-28", "2026-12-03", "2026-12-07"]);
    await expect(page.getByTestId("weight-entry").first()).toContainText("28.11.2026");

    // Остання вага — запис із найбільшою датою, а не останній доданий.
    await expect(card(page).getByTestId("progress-latest")).toHaveText("68.4 кг");
    await expect(card(page).getByTestId("progress-change")).toHaveText("−2.6 кг");
    await expect(card(page).getByTestId("progress-remaining")).toHaveText("+3.4 кг");
  });

  test("MSH-13.3: один запис показує зміну від старту 0 кг і різницю останньої ваги до цілі", async ({ page }) => {
    await openProgress(page, [weighing("2026-12-01", 70, 1)]);

    await expect(card(page).getByTestId("progress-latest")).toHaveText("70 кг");
    await expect(card(page).getByTestId("progress-change")).toHaveText("0 кг");
    await expect(card(page).getByTestId("progress-remaining")).toHaveText("+5 кг");
  });

  test("MSH-13.4: порожній журнал показує цільову вагу й запрошення додати зважування, без нульових різниць", async ({ page }) => {
    await openProgress(page, []);

    await expect(card(page).getByTestId("progress-target")).toHaveText("65 кг");
    await expect(card(page).getByTestId("progress-empty")).toContainText("Додайте перше зважування");
    for (const testId of ["progress-latest", "progress-remaining", "progress-change"]) {
      await expect(card(page).getByTestId(testId), testId).toHaveCount(0);
    }
    await expect(card(page)).not.toContainText(/\b0 кг/);
    await expect(page.getByTestId("weight-entry")).toHaveCount(0);
  });

  test("MSH-13.5: без профілю прогрес недоступний і показано запрошення заповнити профіль", async ({ page }) => {
    await seedState(page, { profile: null, weightEntries: [weighing("2026-12-01", 70, 1)] }, "/progress");

    await expect(page.getByTestId("profile-invitation")).toBeVisible();
    await expect(page.getByTestId("weight-progress")).toHaveCount(0);
    await expect(page.getByLabel("Вага, кг")).toHaveCount(0);
    await expect(page.getByTestId("weight-entry")).toHaveCount(0);
  });
});
