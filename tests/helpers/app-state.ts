import { expect, type Page } from "@playwright/test";
import { MOCK_PROFILES } from "../../src/lib/data";
import type { AppState, UserProfile } from "../../src/types/domain";

export const STORAGE_KEY = "myshape.v1";

/** Контрольний профіль А з docs/ACCEPTANCE_CRITERIA.md (перший мок-профіль). */
export const PROFILE_A: UserProfile = { ...MOCK_PROFILES[0] };

/** Контрольний профіль Б з docs/ACCEPTANCE_CRITERIA.md (другий мок-профіль). */
export const PROFILE_B: UserProfile = { ...MOCK_PROFILES[1] };

/**
 * Записує стан у localStorage застосунку (список продуктів доповнить каталог
 * під час читання) і відкриває сторінку path.
 */
export async function seedState(
  page: Page,
  state: Partial<AppState>,
  path = "/",
): Promise<void> {
  const full: AppState = {
    profile: null,
    products: [],
    foodEntries: [],
    weightEntries: [],
    ...state,
  };
  await page.goto("/");
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify(full)] as const,
  );
  await page.goto(path);
  await expect(page.locator("main")).not.toContainText("Завантаження");
}

/** Стан застосунку з localStorage або null. */
export async function readState(page: Page): Promise<AppState | null> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
  return raw === null ? null : (JSON.parse(raw) as AppState);
}
