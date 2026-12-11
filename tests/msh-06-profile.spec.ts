import { test, expect, type Page } from "@playwright/test";

// Критерії MSH-06 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-06.N — N-й пункт розділу MSH-06.
// Тести працюють через браузер Chromium на сервері npm run dev.
// Кожен тест має власний контекст браузера, тож localStorage спершу порожній.

const STORAGE_KEY = "myshape.v1";

interface ProfileValues {
  displayName: string;
  sex: "Жінка" | "Чоловік";
  ageYears: string;
  heightCm: string;
  currentWeightKg: string;
  targetWeightKg: string;
  activityLevel: string;
}

/** Контрольний профіль А з docs/ACCEPTANCE_CRITERIA.md. */
const PROFILE_A: ProfileValues = {
  displayName: "Олена",
  sex: "Жінка",
  ageYears: "30",
  heightCm: "165",
  currentWeightKg: "70",
  targetWeightKg: "65",
  activityLevel: "moderate",
};

const FIELD_LABELS = {
  displayName: "Ім’я",
  ageYears: "Вік, років",
  heightCm: "Зріст, см",
  currentWeightKg: "Поточна вага, кг",
  targetWeightKg: "Цільова вага, кг",
  activityLevel: "Рівень активності",
} as const;

async function fillProfile(page: Page, values: ProfileValues) {
  await page.getByLabel(FIELD_LABELS.displayName).fill(values.displayName);
  await page.getByLabel(values.sex, { exact: true }).check();
  await page.getByLabel(FIELD_LABELS.ageYears).fill(values.ageYears);
  await page.getByLabel(FIELD_LABELS.heightCm).fill(values.heightCm);
  await page.getByLabel(FIELD_LABELS.currentWeightKg).fill(values.currentWeightKg);
  await page.getByLabel(FIELD_LABELS.targetWeightKg).fill(values.targetWeightKg);
  await page.getByLabel(FIELD_LABELS.activityLevel).selectOption(values.activityLevel);
}

async function submit(page: Page) {
  await page.getByRole("button", { name: "Зберегти профіль" }).click();
}

async function storedState(page: Page) {
  const raw = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
  return raw === null ? null : JSON.parse(raw);
}

async function openProfile(page: Page) {
  await page.goto("/profile");
  await expect(page.getByLabel(FIELD_LABELS.displayName)).toBeVisible();
}

test.describe("MSH-06. Профіль і цільова вага", () => {
  test("MSH-06.1: форма містить ім’я, стать, вік, зріст, поточну й цільову вагу та рівень активності", async ({ page }) => {
    await openProfile(page);

    for (const label of Object.values(FIELD_LABELS)) {
      await expect(page.getByLabel(label), label).toBeVisible();
    }
    await expect(page.getByRole("group", { name: "Стать" })).toBeVisible();
    await expect(page.getByLabel("Жінка", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Чоловік", { exact: true })).toBeVisible();

    const options = page.getByLabel(FIELD_LABELS.activityLevel).locator("option");
    await expect(options).toHaveCount(6); // підказка + 5 рівнів
    await expect(options.nth(3)).toHaveText("Помірна — 3–5 разів на тиждень");
  });

  test("MSH-06.2: профіль А зберігається і після перезавантаження показує ті самі значення", async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    await openProfile(page);
    await fillProfile(page, PROFILE_A);
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");

    const saved = (await storedState(page)).profile;
    expect(saved).toMatchObject({
      displayName: "Олена",
      sex: "female",
      ageYears: 30,
      heightCm: 165,
      currentWeightKg: 70,
      targetWeightKg: 65,
      activityLevel: "moderate",
    });
    expect(saved.id).toMatch(/^[0-9a-f-]{36}$/);

    await page.reload();
    await expect(page.getByLabel(FIELD_LABELS.displayName)).toHaveValue("Олена");
    await expect(page.getByLabel("Жінка", { exact: true })).toBeChecked();
    await expect(page.getByLabel(FIELD_LABELS.ageYears)).toHaveValue("30");
    await expect(page.getByLabel(FIELD_LABELS.heightCm)).toHaveValue("165");
    await expect(page.getByLabel(FIELD_LABELS.currentWeightKg)).toHaveValue("70");
    await expect(page.getByLabel(FIELD_LABELS.targetWeightKg)).toHaveValue("65");
    await expect(page.getByLabel(FIELD_LABELS.activityLevel)).toHaveValue("moderate");

    expect(pageErrors).toEqual([]);
  });

  test("MSH-06.3: повторне збереження не створює другий профіль: id стабільний, updatedAt новіший", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-10T09:00:00.000Z"));
    await openProfile(page);
    await fillProfile(page, PROFILE_A);
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    const first = (await storedState(page)).profile;

    await page.clock.setFixedTime(new Date("2026-12-10T10:30:00.000Z"));
    await page.reload();
    await page.getByLabel(FIELD_LABELS.targetWeightKg).fill("63.5");
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    const state = await storedState(page);
    const second = state.profile;

    expect(Array.isArray(state.profile)).toBe(false);
    expect(second.id).toBe(first.id);
    expect(first.updatedAt).toBe("2026-12-10T09:00:00.000Z");
    expect(second.updatedAt).toBe("2026-12-10T10:30:00.000Z");
    expect(Date.parse(second.updatedAt)).toBeGreaterThan(Date.parse(first.updatedAt));
    expect(second.targetWeightKg).toBe(63.5);
  });

  const invalidCases: {
    name: string;
    field: keyof typeof FIELD_LABELS;
    value: string;
    message: RegExp;
  }[] = [
    { name: "вік 15", field: "ageYears", value: "15", message: /від 16 до 80/ },
    { name: "вік 81", field: "ageYears", value: "81", message: /від 16 до 80/ },
    { name: "зріст 119", field: "heightCm", value: "119", message: /від 120 до 230/ },
    { name: "зріст 231", field: "heightCm", value: "231", message: /від 120 до 230/ },
    { name: "поточна вага 29", field: "currentWeightKg", value: "29", message: /від 30 до 300/ },
    { name: "поточна вага 301", field: "currentWeightKg", value: "301", message: /від 30 до 300/ },
    { name: "цільова вага 29", field: "targetWeightKg", value: "29", message: /від 30 до 300/ },
    { name: "цільова вага 301", field: "targetWeightKg", value: "301", message: /від 30 до 300/ },
    { name: "порожнє ім’я", field: "displayName", value: "   ", message: /від 1 до 40/ },
    { name: "ім’я з 41 символу", field: "displayName", value: "О".repeat(41), message: /від 1 до 40/ },
  ];

  test("MSH-06.4: значення поза межами не зберігаються, біля поля є пояснення", async ({ page }) => {
    await openProfile(page);

    for (const invalid of invalidCases) {
      await page.reload();
      await fillProfile(page, { ...PROFILE_A, [invalid.field]: invalid.value });
      await submit(page);

      const input = page.getByLabel(FIELD_LABELS[invalid.field]);
      await expect(input, invalid.name).toHaveAttribute("aria-invalid", "true");

      const errorId = await input.getAttribute("aria-describedby");
      expect(errorId, invalid.name).toBe(`${invalid.field}-error`);
      const error = page.locator(`#${errorId}`);
      await expect(error, invalid.name).toBeVisible();
      await expect(error, invalid.name).toHaveText(invalid.message);

      // Пояснення стоїть одразу під полем, в тому самому блоці.
      await expect(input.locator("xpath=..").locator(`#${errorId}`), invalid.name).toBeVisible();

      expect(await storedState(page), invalid.name).toBeNull();
      await expect(page.locator("main").getByRole("status"), invalid.name).toHaveText("");
    }

    // Ім’я рівно з 40 символів і межові значення приймаються.
    await page.reload();
    await fillProfile(page, {
      ...PROFILE_A,
      displayName: "О".repeat(40),
      ageYears: "16",
      heightCm: "230",
      currentWeightKg: "300",
      targetWeightKg: "30",
    });
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    expect((await storedState(page)).profile.displayName).toBe("О".repeat(40));
  });

  test("MSH-06.5: без профілю огляд, щоденник і прогрес показують запрошення заповнити профіль", async ({ page }) => {
    const sections = ["/", "/diary", "/progress"];

    for (const path of sections) {
      await page.goto(path);
      const invitation = page.getByTestId("profile-invitation");
      await expect(invitation, path).toBeVisible();
      await expect(invitation, path).toContainText("заповніть профіль");
      await expect(
        invitation.getByRole("link", { name: "Заповнити профіль" }),
        path,
      ).toHaveAttribute("href", "/profile");
      // Замість даних — лише запрошення, без нулів.
      await expect(page.locator("main"), path).not.toContainText(/\b0\b/);
    }

    // Запрошення веде до форми, а після збереження профілю зникає.
    await page.getByRole("link", { name: "Заповнити профіль" }).click();
    await expect(page).toHaveURL("/profile");
    await fillProfile(page, PROFILE_A);
    await submit(page);
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");

    for (const path of sections) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("main"), path).not.toContainText("Завантаження");
      await expect(page.getByTestId("profile-invitation"), path).toHaveCount(0);
    }
    await page.goto("/");
    await expect(page.getByText("Вітаємо, Олена!")).toBeVisible();
  });
});
