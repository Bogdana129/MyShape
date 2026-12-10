import { expect, type Page } from "@playwright/test";
import type { AppState, UserProfile } from "../../src/types/domain";

export const STORAGE_KEY = "myshape.v1";

/** Контрольний профіль А з docs/ACCEPTANCE_CRITERIA.md. */
export const PROFILE_A: UserProfile = {
  id: "0f8fad5b-d9cb-469f-a165-70867728950e",
  displayName: "Олена",
  sex: "female",
  ageYears: 30,
  heightCm: 165,
  currentWeightKg: 70,
  targetWeightKg: 65,
  activityLevel: "moderate",
  updatedAt: "2026-12-10T09:00:00.000Z",
};

/** Контрольний профіль Б з docs/ACCEPTANCE_CRITERIA.md. */
export const PROFILE_B: UserProfile = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  displayName: "Андрій",
  sex: "male",
  ageYears: 25,
  heightCm: 180,
  currentWeightKg: 80,
  targetWeightKg: 80,
  activityLevel: "moderate",
  updatedAt: "2026-12-10T09:00:00.000Z",
};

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
