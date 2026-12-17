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

/** Класи дизайн-токенів (docs/DESIGN.md, src/app/globals.css). */
const TOKEN_CLASS =
  /\b(?:bg|text|border|ring|outline|divide|fill|stroke)-(?:canvas|surface|surface-muted|border|ink|ink-muted|primary|primary-hover|primary-soft|primary-ink|on-primary|accent|success|danger|danger-soft)\b(?!-)|\brounded-(?:card|control)\b|\btext-(?:page-title|section-title|stat)\b/;

/** Класи палітри Tailwind і довільні кольори — замість них мають бути токени. */
const RAW_COLOR =
  /\b(?:bg|text|border|ring|outline|divide|fill|stroke|from|via|to|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(?:bg|text|border|fill|stroke)-(?:white|black)\b|-\[#|#[0-9a-fA-F]{3,8}\b/;

/** Файли, у яких дизайн-токени вже застосовано: спільний макет і головний екран. */
const TOKENIZED_FILES = [
  "src/app/layout.tsx",
  "src/app/page.tsx",
  "src/components/main-nav.tsx",
  "src/components/overview-summary.tsx",
  "src/components/overview-skeleton.tsx",
  "src/components/calorie-plan-card.tsx",
  "src/components/profile-required.tsx",
  "src/components/screen-states.tsx",
].map((file) => join(file));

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

  test("MSH-17.8: ui, макет і головний екран використовують лише дизайн-токени, інші екрани — ще ні", () => {
    const uiFiles = ALL_UI_FILES.map((file) => join("src/components/ui", file));
    for (const file of [...uiFiles, ...TOKENIZED_FILES]) {
      const source = readFileSync(file, "utf8");
      expect(source, `${file}: колір не з токенів`).not.toMatch(RAW_COLOR);
    }
    for (const file of screenFiles().filter((file) => !TOKENIZED_FILES.includes(file))) {
      expect(readFileSync(file, "utf8"), `${file}: клас токена`).not.toMatch(TOKEN_CLASS);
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
      "bg-primary font-semibold hover:bg-primary-hover px-4 py-2 rounded-control text-on-primary",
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
      "aria-invalid:border-danger bg-surface border border-border px-3 py-2 rounded-control text-base text-ink w-full",
    ]);
    expect([...statuses]).toEqual(["text-sm text-success"]);
    expect([...pageTitles]).toEqual(["font-bold text-ink text-page-title"]);

    await openDemo(page, "/diary");
    const cardBase = "bg-surface border border-border rounded-card";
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
    expect(await classSet(error)).toBe("text-danger text-sm");
  });
});
