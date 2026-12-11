import { test, expect, type Page } from "@playwright/test";
import type { WeightEntry } from "../src/types/domain";
import { PROFILE_A, readState, seedState } from "./helpers/app-state";

// Критерії MSH-12 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-12.N — N-й пункт розділу MSH-12.
// Тести працюють через браузер Chromium на сервері npm run dev.
// «Сьогодні» зафіксовано: 10.12.2026.

const TODAY = "2026-12-10";

async function openProgress(page: Page, weightEntries: WeightEntry[] = []) {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00.000Z`));
  await seedState(page, { profile: PROFILE_A, weightEntries }, "/progress");
  await expect(page.getByLabel("Вага, кг")).toBeVisible();
}

async function saveWeight(page: Page, date: string, weight: string) {
  await page.getByLabel("Дата зважування").fill(date);
  await page.getByLabel("Вага, кг").fill(weight);
  await page.getByRole("button", { name: "Зберегти зважування" }).click();
}

function status(page: Page) {
  return page.locator("main").getByRole("status");
}

function logEntries(page: Page) {
  return page.getByTestId("weight-entry");
}

test.describe("MSH-12. Журнал зважувань", () => {
  test("MSH-12.1: зберігаються дата і вага в межах 30–300 кг з одним знаком після коми", async ({ page }) => {
    await openProgress(page);
    await expect(page.getByLabel("Дата зважування")).toHaveValue(TODAY);

    await saveWeight(page, "2026-12-01", "70.4");
    await expect(status(page)).toHaveText("Зважування збережено.");
    await saveWeight(page, "2026-12-02", "30");
    await saveWeight(page, "2026-12-03", "300");
    await saveWeight(page, "2026-12-04", "69,8");
    await expect(status(page)).toHaveText("Зважування збережено.");

    await expect(logEntries(page)).toHaveCount(4);
    const saved = (await readState(page))!.weightEntries;
    expect(saved.map(({ date, weightKg }) => ({ date, weightKg }))).toEqual([
      { date: "2026-12-01", weightKg: 70.4 },
      { date: "2026-12-02", weightKg: 30 },
      { date: "2026-12-03", weightKg: 300 },
      { date: "2026-12-04", weightKg: 69.8 },
    ]);
    for (const entry of saved) {
      expect(entry.id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  test("MSH-12.2: вага 29.9 і 300.1 не зберігається", async ({ page }) => {
    await openProgress(page);

    for (const weight of ["29.9", "300.1", "70.25", "", "сімдесят"]) {
      await saveWeight(page, "2026-12-05", weight);
      await expect(page.getByLabel("Вага, кг"), weight).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#weight-weightKg-error"), weight).toHaveText(/від 30 до 300 кг/);
      await expect(status(page), weight).toHaveText("");
    }
    await expect(logEntries(page)).toHaveCount(0);
    expect((await readState(page))!.weightEntries).toEqual([]);
  });

  test("MSH-12.3: друге збереження на ту саму дату замінює вагу і лишає один запис", async ({ page }) => {
    await openProgress(page);

    await saveWeight(page, "2026-12-05", "71");
    await saveWeight(page, "2026-12-05", "70.2");
    await expect(status(page)).toHaveText("Зважування збережено.");

    await expect(logEntries(page)).toHaveCount(1);
    await expect(logEntries(page).getByTestId("weight-value")).toHaveText("70.2 кг");
    const saved = (await readState(page))!.weightEntries;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ date: "2026-12-05", weightKg: 70.2 });
  });

  test("MSH-12.4: запис за сьогодні з вагою 68.5 кг оновлює currentWeightKg профілю до 68.5", async ({ page }) => {
    await openProgress(page);
    await expect(page.getByTestId("profile-current-weight")).toHaveText("70 кг");

    await saveWeight(page, TODAY, "68.5");

    await expect(page.getByTestId("profile-current-weight")).toHaveText("68.5 кг");
    const profile = (await readState(page))!.profile!;
    expect(profile.currentWeightKg).toBe(68.5);
    expect(profile.id).toBe(PROFILE_A.id);
    expect(profile.updatedAt).toBe(`${TODAY}T12:00:00.000Z`);

    // Нова поточна вага одразу впливає на норму на огляді.
    await page.goto("/");
    await expect(page.getByTestId("plan-bmr")).toHaveText("1405 ккал");
  });

  test("MSH-12.5: запис за дату, ранішу за наявне пізніше зважування, не змінює currentWeightKg", async ({ page }) => {
    await openProgress(page);

    await saveWeight(page, TODAY, "68.5");
    await expect(page.getByTestId("profile-current-weight")).toHaveText("68.5 кг");

    await saveWeight(page, "2026-12-08", "72");
    await expect(status(page)).toHaveText("Зважування збережено.");
    await expect(page.getByTestId("profile-current-weight")).toHaveText("68.5 кг");
    expect((await readState(page))!.profile!.currentWeightKg).toBe(68.5);
    await expect(logEntries(page)).toHaveCount(2);
  });

  test("MSH-12.6: журнал після перезавантаження збігається зі збереженим", async ({ page }) => {
    await openProgress(page);

    await saveWeight(page, "2026-12-03", "71.2");
    await saveWeight(page, "2026-12-01", "72");
    await saveWeight(page, "2026-12-07", "70.6");
    const before = await logEntries(page).allTextContents();
    const savedBefore = (await readState(page))!.weightEntries;

    await page.reload();
    await expect(logEntries(page)).toHaveCount(3);
    expect(await logEntries(page).allTextContents()).toEqual(before);
    expect((await readState(page))!.weightEntries).toEqual(savedBefore);
  });
});
