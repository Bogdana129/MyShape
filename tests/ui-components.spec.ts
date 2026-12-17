import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect, type Locator, type Page } from "@playwright/test";

// Критерії MSH-17 з docs/ACCEPTANCE_CRITERIA.md: повторювана розмітка винесена
// в базові компоненти src/components/ui, а вигляд екранів не змінився.
// Номер MSH-17.N — N-й пункт розділу MSH-17.

const UI_FILES = [
  "button.tsx",
  "field.tsx",
  "card.tsx",
  "heading.tsx",
  "status-message.tsx",
  "stat.tsx",
];

/** Компоненти станів екрана (розділ «UI States» у docs/PROJECT_DESIGN.md). */
const UI_STATE_FILES = ["skeleton.tsx", "empty-state.tsx", "error-state.tsx"];

const ALL_UI_FILES = [...UI_FILES, ...UI_STATE_FILES];

/** Класи, які до MSH-17 повторювалися в розмітці екранів. */
const DUPLICATED_MARKUP: { name: string; pattern: RegExp }[] = [
  { name: "основна кнопка", pattern: /bg-emerald-600 px-[34] py-2[^"]*hover:bg-emerald-700/ },
  { name: "другорядна кнопка", pattern: /border-zinc-300 px-3 py-1\.5/ },
  { name: "поле вводу", pattern: /border-zinc-300 bg-white px-3 py-2/ },
  { name: "текст помилки поля", pattern: /className="text-sm text-red-700 dark:text-red-400"/ },
  { name: "картка", pattern: /rounded-lg border border-zinc-200/ },
  { name: "заголовок сторінки", pattern: /<h1 className=/ },
  { name: "заголовок розділу", pattern: /<h2 [^>]*className=/ },
  { name: "повідомлення про успіх", pattern: /role="status"/ },
  { name: "підпис показника", pattern: /<dt className="text-sm/ },
  { name: "локальні копії стилів і помилок", pattern: /\binputClass\b|\bsecondaryButton\b|function errorProps|function FieldError/ },
];

function screenFiles(): string[] {
  return ["src/app", "src/components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".tsx") && !file.replaceAll("\\", "/").startsWith("ui/"))
      .map((file) => join(dir, file)),
  );
}

function classSet(locator: Locator): Promise<string> {
  return locator.evaluate((el) => el.className.split(/\s+/).filter(Boolean).sort().join(" "));
}

async function openDemo(page: Page, path: string) {
  await page.clock.setFixedTime(new Date("2026-12-16T12:00:00"));
  await page.goto(`${path}?demo=1`);
  await expect(page.locator("main")).not.toContainText("Завантаження");
}

test.describe("MSH-17. Базові компоненти UI (без браузера)", () => {
  test("MSH-17.1: у src/components/ui є дев'ять базових компонентів без \"use client\"", () => {
    const files = readdirSync("src/components/ui");
    expect(files.sort()).toEqual([...ALL_UI_FILES].sort());
    for (const file of ALL_UI_FILES) {
      const source = readFileSync(join("src/components/ui", file), "utf8");
      // Директива, а не згадка в коментарі.
      expect(source, file).not.toMatch(/^\s*["']use client["'];?\s*$/m);
    }
  });

  test("MSH-17.2: розмітка, винесена в ui, не дублюється на сторінках і в компонентах", () => {
    const files = screenFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const { name, pattern } of DUPLICATED_MARKUP) {
        expect(source, `${file}: ${name}`).not.toMatch(pattern);
      }
    }
  });

  test("MSH-17.3: базові компоненти використовуються на кількох екранах", () => {
    const sources = screenFiles().map((file) => readFileSync(file, "utf8"));
    for (const uiModule of ["button", "field", "card", "heading", "status-message", "stat"]) {
      const users = sources.filter((source) => source.includes(`@/components/ui/${uiModule}"`));
      expect(users.length, uiModule).toBeGreaterThanOrEqual(2);
    }
    for (const uiModule of ["skeleton", "empty-state", "error-state"]) {
      const users = sources.filter((source) => source.includes(`@/components/ui/${uiModule}"`));
      expect(users.length, uiModule).toBeGreaterThanOrEqual(1);
    }
  });
});

test.describe("MSH-17. Однаковий вигляд елементів на екранах", () => {
  test("MSH-17.4: основні кнопки й посилання-кнопки мають однакові класи на всіх екранах", async ({ page }) => {
    const sets = new Set<string>();

    await page.goto("/");
    await expect(page.locator("main")).not.toContainText("Завантаження");
    sets.add(await classSet(page.getByRole("link", { name: "Заповнити профіль" })));

    await page.goto("/nepravylna-adresa");
    sets.add(await classSet(page.getByRole("link", { name: "На головну" })));

    for (const [path, name] of [
      ["/profile", "Зберегти профіль"],
      ["/products", "Додати продукт"],
      ["/diary", "Додати до щоденника"],
      ["/progress", "Зберегти зважування"],
    ] as const) {
      await openDemo(page, path);
      sets.add(await classSet(page.getByRole("button", { name })));
    }

    expect([...sets]).toEqual([
      "bg-emerald-600 font-semibold hover:bg-emerald-700 px-4 py-2 rounded-md text-white",
    ]);
  });

  test("MSH-17.5: поля вводу, картки, заголовки й повідомлення однакові на всіх екранах", async ({ page }) => {
    const fields = new Set<string>();
    const statuses = new Set<string>();
    const pageTitles = new Set<string>();

    for (const path of ["/profile", "/products", "/diary", "/progress"]) {
      await openDemo(page, path);
      for (const field of await page.locator("main input:not([type=radio]), main select").all()) {
        fields.add(await classSet(field));
      }
      statuses.add(await classSet(page.locator("main").getByRole("status")));
      pageTitles.add(await classSet(page.getByRole("heading", { level: 1 })));
    }

    expect([...fields]).toEqual([
      "aria-invalid:border-red-600 bg-white border border-zinc-300 dark:bg-zinc-900 dark:border-zinc-700 px-3 py-2 rounded-md text-base w-full",
    ]);
    expect([...statuses]).toEqual(["dark:text-emerald-400 text-emerald-700 text-sm"]);
    expect([...pageTitles]).toEqual(["font-bold text-2xl"]);

    await openDemo(page, "/diary");
    const cardBase = "bg-white border border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 rounded-lg";
    for (const card of [page.getByTestId("day-summary"), page.getByTestId("meal-breakfast")]) {
      const classes = (await classSet(card)).split(" ");
      expect(classes).toEqual(expect.arrayContaining(cardBase.split(" ")));
    }
  });

  test("MSH-17.6: помилка поля пов'язана з полем через aria-describedby", async ({ page }) => {
    await openDemo(page, "/progress");
    await page.getByLabel("Вага, кг").fill("10");
    await page.getByRole("button", { name: "Зберегти зважування" }).click();

    const input = page.getByLabel("Вага, кг");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    const errorId = await input.getAttribute("aria-describedby");
    expect(errorId).toBe("weight-weightKg-error");
    const error = page.locator(`#${errorId}`);
    await expect(error).toBeVisible();
    expect(await classSet(error)).toBe("dark:text-red-400 text-red-700 text-sm");
  });
});
