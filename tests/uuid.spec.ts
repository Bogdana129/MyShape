import { test, expect, type Page } from "@playwright/test";
import { createUuid, uuidFromRandomBytes } from "../src/lib/id";
import { readState } from "./helpers/app-state";

// Регресія: через HTTP за мережевою IP-адресою браузер не дає crypto.randomUUID
// (вона є лише в безпечному контексті: HTTPS або localhost), і збереження
// профілю падало з «crypto.randomUUID is not a function».
// Ідентифікатори — UUID (docs/DATA_MODEL.md), тож перевіряємо формат UUID v4.

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type RandomSource = Pick<Crypto, "getRandomValues">;

/** Заглушка getRandomValues, що заповнює масив байтів функцією fill. */
function randomSource(fill: (bytes: Uint8Array) => void): RandomSource {
  return {
    getRandomValues: ((array: Uint8Array) => {
      fill(array);
      return array;
    }) as RandomSource["getRandomValues"],
  };
}

/** Лише getRandomValues, як у браузері поза безпечним контекстом. */
const insecureCrypto = randomSource((bytes) => globalThis.crypto.getRandomValues(bytes));

test.describe("Генерація UUID без браузера", () => {
  test("за наявності crypto.randomUUID використовується вона", () => {
    const fixed = "0f8fad5b-d9cb-469f-a165-70867728950e";
    let calls = 0;
    const source = {
      randomUUID: () => {
        calls += 1;
        return fixed;
      },
      getRandomValues: () => {
        throw new Error("getRandomValues не мала викликатися");
      },
    } as unknown as Crypto;

    expect(createUuid(source)).toBe(fixed);
    expect(calls).toBe(1);
  });

  test("без crypto.randomUUID UUID v4 складається з crypto.getRandomValues", () => {
    const ids = Array.from({ length: 500 }, () => createUuid(insecureCrypto));

    for (const id of ids) {
      expect(id).toMatch(UUID_V4);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("байти перетворюються на UUID із позначками версії 4 та варіанта RFC 4122", () => {
    const allOnes = randomSource((bytes) => bytes.fill(0xff));
    const allZeros = randomSource((bytes) => bytes.fill(0));

    expect(uuidFromRandomBytes(allOnes)).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(uuidFromRandomBytes(allZeros)).toBe("00000000-0000-4000-8000-000000000000");
  });

  test("типовий виклик без аргументів дає UUID v4", () => {
    expect(createUuid()).toMatch(UUID_V4);
  });
});

test.describe("Збереження даних у браузері без crypto.randomUUID", () => {
  test.beforeEach(async ({ page }) => {
    // Те саме, що й сторінка через HTTP за мережевою IP-адресою.
    await page.addInitScript(() => {
      delete (Crypto.prototype as { randomUUID?: unknown }).randomUUID;
    });
  });

  async function collectErrors(page: Page) {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    return errors;
  }

  test("профіль, власний продукт, запис щоденника й зважування зберігаються з UUID v4", async ({ page }) => {
    const errors = await collectErrors(page);
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00.000Z"));

    // Профіль.
    await page.goto("/profile");
    expect(await page.evaluate(() => typeof crypto.randomUUID)).toBe("undefined");
    await page.getByLabel("Ім’я").fill("Олена");
    await page.getByLabel("Жінка", { exact: true }).check();
    await page.getByLabel("Вік, років").fill("30");
    await page.getByLabel("Зріст, см").fill("165");
    await page.getByLabel("Поточна вага, кг").fill("70");
    await page.getByLabel("Цільова вага, кг").fill("65");
    await page.getByLabel("Рівень активності").selectOption("moderate");
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    await expect(page.getByTestId("plan-target")).toContainText("1871");

    // Власний продукт.
    await page.goto("/products");
    await page.getByLabel("Назва", { exact: true }).fill("Сирники домашні");
    await page.getByLabel("Калорії на 100 г, ккал", { exact: true }).fill("220");
    await page.getByLabel("Білки на 100 г, г", { exact: true }).fill("14.5");
    await page.getByLabel("Жири на 100 г, г", { exact: true }).fill("9");
    await page.getByLabel("Вуглеводи на 100 г, г", { exact: true }).fill("21.3");
    await page.getByRole("button", { name: "Додати продукт" }).click();
    await expect(page.locator('[data-source="custom"]')).toHaveCount(1);

    // Запис щоденника з власним продуктом.
    const custom = (await readState(page))!.products.find((product) => product.source === "custom")!;
    await page.goto("/diary");
    await page.getByLabel("Дата").fill("2026-12-10");
    await page.getByLabel("Прийом їжі").selectOption("breakfast");
    await page.getByLabel("Продукт", { exact: true }).selectOption(custom.id);
    await page.getByLabel("Вага порції, г").fill("150");
    await page.getByRole("button", { name: "Додати до щоденника" }).click();
    await expect(page.getByTestId("meal-breakfast")).toContainText("Сирники домашні");

    // Зважування.
    await page.goto("/progress");
    await page.getByLabel("Дата зважування").fill("2026-12-10");
    await page.getByLabel("Вага, кг").fill("69.5");
    await page.getByRole("button", { name: "Зберегти зважування" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Зважування збережено.");

    const state = (await readState(page))!;
    expect(state.profile?.id).toMatch(UUID_V4);
    expect(custom.id).toMatch(UUID_V4);
    expect(state.foodEntries).toHaveLength(1);
    expect(state.foodEntries[0].id).toMatch(UUID_V4);
    expect(state.foodEntries[0].productId).toBe(custom.id);
    expect(state.weightEntries).toHaveLength(1);
    expect(state.weightEntries[0].id).toMatch(UUID_V4);
    expect(state.profile?.currentWeightKg).toBe(69.5);
    const ids = [state.profile!.id, custom.id, state.foodEntries[0].id, state.weightEntries[0].id];
    expect(new Set(ids).size).toBe(ids.length);

    // Повторне збереження профілю зберігає той самий id.
    const profileId = state.profile!.id;
    await page.goto("/profile");
    await page.getByLabel("Цільова вага, кг").fill("64");
    await page.getByRole("button", { name: "Зберегти профіль" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText("Профіль збережено.");
    expect((await readState(page))!.profile?.id).toBe(profileId);

    expect(errors).toEqual([]);
  });
});
