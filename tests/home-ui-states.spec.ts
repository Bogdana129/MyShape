import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { PROFILE_A, STORAGE_KEY, readState, seedState } from "./helpers/app-state";

// Стани головного екрана за розділом «UI States» у docs/PROJECT_DESIGN.md:
// Empty і Error (з кнопкою «Спробувати ще раз») через ?simulate= на сервері
// npm run dev, а також те, що в продакшн-збірці ?simulate= не діє.

const NEXT_BIN = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const PROD_PORT = 3100;
const PROD_ORIGIN = `http://localhost:${PROD_PORT}`;

const PROFILE_STATE = { profile: PROFILE_A };

/** Повідомлення про помилку всередині main: оголошувач маршрутів Next.js теж має role="alert". */
function errorAlert(page: Page) {
  return page.locator("main").getByRole("alert");
}

test.describe("Головна: стани Empty і Error (режим розробки)", () => {
  test("?simulate=empty показує порожній стан і кнопку першої дії, не змінюючи localStorage", async ({ page }) => {
    await seedState(page, PROFILE_STATE);
    const before = await readState(page);

    await page.goto("/?simulate=empty");

    const empty = page.getByTestId("profile-invitation");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText("Спершу заповніть профіль");
    await expect(page.getByTestId("calorie-plan")).toHaveCount(0);
    expect(await readState(page)).toEqual(before);

    await empty.getByRole("link", { name: "Заповнити профіль" }).click();
    await expect(page).toHaveURL("/profile");

    // Без параметра головна знову показує справжні дані.
    await page.goto("/");
    await expect(page.getByTestId("plan-target")).toContainText("1871");
    expect(await readState(page)).toEqual(before);
  });

  test("?simulate=error показує помилку й кнопку «Спробувати ще раз» замість даних", async ({ page }) => {
    await seedState(page, PROFILE_STATE);

    await page.goto("/?simulate=error");

    await expect(errorAlert(page)).toHaveText("Не вдалося завантажити дані.");
    await expect(page.getByRole("button", { name: "Спробувати ще раз" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Головна");
    await expect(page.getByTestId("calorie-plan")).toHaveCount(0);
    await expect(page.getByTestId("overview-skeleton")).toHaveCount(0);
  });

  test("?simulate=error без профілю показує помилку, а не запрошення", async ({ page }) => {
    await page.goto("/?simulate=error");

    await expect(errorAlert(page)).toHaveText("Не вдалося завантажити дані.");
    await expect(page.getByTestId("profile-invitation")).toHaveCount(0);
  });

  test("«Спробувати ще раз»: поки причина лишається — знову помилка, коли зникла — дані", async ({ page }) => {
    await seedState(page, PROFILE_STATE);
    await page.goto("/?simulate=error");
    const retry = page.getByRole("button", { name: "Спробувати ще раз" });
    await expect(retry).toBeVisible();

    await retry.click();
    await expect(errorAlert(page)).toHaveText("Не вдалося завантажити дані.");
    await expect(page.getByTestId("calorie-plan")).toHaveCount(0);

    // Причина помилки зникає (параметр імітації прибрано без перезавантаження).
    await page.evaluate(() => window.history.replaceState(window.history.state, "", "/"));
    await page.getByRole("button", { name: "Спробувати ще раз" }).click();

    await expect(page.getByTestId("plan-target")).toContainText("1871");
    await expect(page.getByTestId("error-state")).toHaveCount(0);
  });
});

test.describe("Головна: ?simulate= не діє поза режимом розробки", () => {
  let server: ChildProcess | undefined;

  test.beforeAll(async () => {
    test.setTimeout(300_000);
    // Свіжа продакшн-збірка поточного коду; сервер розробки працює в .next/dev і не заважає.
    execFileSync(process.execPath, [NEXT_BIN, "build"], { stdio: "ignore" });
    server = spawn(process.execPath, [NEXT_BIN, "start", "-p", String(PROD_PORT)], {
      stdio: "ignore",
      env: { ...process.env, NODE_ENV: "production" },
    });
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(PROD_ORIGIN)).status;
          } catch {
            return 0;
          }
        },
        { timeout: 60_000 },
      )
      .toBe(200);
  });

  test.afterAll(() => {
    server?.kill();
  });

  test("slow, error і empty у продакшн-збірці показують звичайну головну", async ({ page }) => {
    // localStorage прив'язаний до походження, тож профіль записуємо саме на :3100.
    await page.goto(`${PROD_ORIGIN}/`);
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [STORAGE_KEY, JSON.stringify({ ...PROFILE_STATE, products: [], foodEntries: [], weightEntries: [] })] as const,
    );
    await page.reload();
    await expect(page.getByTestId("plan-target")).toContainText("1871");

    for (const simulation of ["slow", "error", "empty"]) {
      const started = Date.now();
      await page.goto(`${PROD_ORIGIN}/?simulate=${simulation}`);
      await expect(page.getByTestId("plan-target"), simulation).toContainText("1871");
      // Імітація slow дала б затримку 2 с.
      expect(Date.now() - started, simulation).toBeLessThan(2000);
      await expect(page.getByTestId("error-state"), simulation).toHaveCount(0);
      await expect(page.getByTestId("profile-invitation"), simulation).toHaveCount(0);
    }
  });
});
