import { mergeCatalog } from "@/lib/catalog";
import type { AppState } from "@/types/domain";

/** Єдиний ключ localStorage для всього стану застосунку. */
export const STORAGE_KEY = "myshape.v1";

/**
 * Безпечний порожній стан: без профілю, з порожніми журналами
 * і з копією початкового каталогу продуктів.
 */
export function createEmptyState(): AppState {
  return {
    profile: null,
    products: mergeCatalog([]),
    foodEntries: [],
    weightEntries: [],
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Структурна перевірка збереженого стану: профіль — об'єкт або null,
 * продукти й обидва журнали — масиви. Поля записів не перевіряються.
 */
export function isAppState(value: unknown): value is AppState {
  if (!isPlainObject(value)) {
    return false;
  }
  return (
    (value.profile === null || isPlainObject(value.profile)) &&
    Array.isArray(value.products) &&
    Array.isArray(value.foodEntries) &&
    Array.isArray(value.weightEntries)
  );
}

/**
 * localStorage браузера або null на сервері чи якщо браузер блокує доступ
 * (наприклад, SecurityError у суворому приватному режимі).
 */
function getBrowserStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Збережений текст стану з ключа STORAGE_KEY або null, якщо його немає
 * чи сховище недоступне. Ніколи не кидає виняток.
 */
export function readStoredText(
  storage: Storage | null = getBrowserStorage(),
): string | null {
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Розбирає збережений текст стану. Ніколи не кидає виняток: null, не JSON
 * або неочікувана структура дають порожній стан.
 */
export function parseState(raw: string | null): AppState {
  if (raw === null) {
    return createEmptyState();
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isAppState(parsed)) {
      return createEmptyState();
    }
    // Каталог завжди повний і незмінний; власні продукти зберігаються.
    return { ...parsed, products: mergeCatalog(parsed.products) };
  } catch {
    return createEmptyState();
  }
}

/**
 * Читає стан. Ніколи не кидає виняток: відсутній ключ, не JSON,
 * неочікувана структура або недоступне сховище дають порожній стан.
 */
export function loadState(
  storage: Storage | null = getBrowserStorage(),
): AppState {
  return parseState(readStoredText(storage));
}

/** Записує весь стан у ключ STORAGE_KEY. Без сховища нічого не робить. */
export function saveState(
  state: AppState,
  storage: Storage | null = getBrowserStorage(),
): void {
  if (!storage) {
    return;
  }
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/**
 * Скидає профіль, щоденник і журнал ваги. Список продуктів
 * (каталог і власні продукти) зберігається. Повертає новий стан.
 */
export function resetState(
  storage: Storage | null = getBrowserStorage(),
): AppState {
  const next: AppState = {
    ...createEmptyState(),
    products: loadState(storage).products,
  };
  saveState(next, storage);
  return next;
}
