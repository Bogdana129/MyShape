import { test, expect } from "@playwright/test";
import { CATALOG_PRODUCTS, mergeCatalog } from "../src/lib/catalog";
import {
  STORAGE_KEY,
  createEmptyState,
  loadState,
  saveState,
} from "../src/lib/storage";
import type { Product } from "../src/types/domain";
import { MemoryStorage } from "./helpers/memory-storage";

// Критерії MSH-04 з docs/ACCEPTANCE_CRITERIA.md.
// Номер MSH-04.N — N-й пункт розділу MSH-04.
// Тести перевіряють функції напряму, без браузера.

const customProduct: Product = {
  id: "2d7f1c9a-6b3e-4f5a-8c1d-0e9f8a7b6c5d",
  name: "Домашній сирник",
  caloriesPer100g: 220,
  proteinPer100g: 14.5,
  fatPer100g: 9,
  carbsPer100g: 21.3,
  source: "custom",
};

function hasOneDecimalAtMost(value: number): boolean {
  return Math.round(value * 10) / 10 === value;
}

function idsOf(products: readonly Product[]): string[] {
  return products.map((product) => product.id);
}

test.describe("MSH-04. Початковий каталог продуктів", () => {
  test("MSH-04.1: каталог має щонайменше 15 українських продуктів з унікальними catalog-* id і нутрієнтами на 100 г", () => {
    expect(CATALOG_PRODUCTS.length).toBeGreaterThanOrEqual(15);

    const ids = idsOf(CATALOG_PRODUCTS);
    expect(new Set(ids).size).toBe(ids.length);

    for (const product of CATALOG_PRODUCTS) {
      const label = product.id;
      expect(product.id, label).toMatch(/^catalog-[a-z0-9-]+$/);
      expect(product.source, label).toBe("catalog");

      const name = product.name.trim();
      expect(name.length, label).toBeGreaterThanOrEqual(1);
      expect(name.length, label).toBeLessThanOrEqual(80);
      expect(name, label).toMatch(/[А-ЯҐЄІЇа-яґєії]/);

      expect(Number.isInteger(product.caloriesPer100g), label).toBe(true);
      expect(product.caloriesPer100g, label).toBeGreaterThanOrEqual(0);
      expect(product.caloriesPer100g, label).toBeLessThanOrEqual(900);

      for (const value of [
        product.proteinPer100g,
        product.fatPer100g,
        product.carbsPer100g,
      ]) {
        expect(value, label).toBeGreaterThanOrEqual(0);
        expect(value, label).toBeLessThanOrEqual(100);
        expect(hasOneDecimalAtMost(value), label).toBe(true);
      }
    }
  });

  test("MSH-04.1: каталог незмінний", () => {
    expect(Object.isFrozen(CATALOG_PRODUCTS)).toBe(true);
    expect(CATALOG_PRODUCTS.every((product) => Object.isFrozen(product))).toBe(true);

    // Зміна копії зі стану не зачіпає каталог.
    const state = createEmptyState();
    state.products[0].name = "Змінено";
    expect(CATALOG_PRODUCTS[0].name).not.toBe("Змінено");
  });

  test("MSH-04.2: перший запуск із порожнім сховищем показує каталог", () => {
    const storage = new MemoryStorage();

    expect(loadState(storage).products).toEqual(CATALOG_PRODUCTS);

    // Після очищення сховища каталог з'являється знову.
    saveState({ ...createEmptyState(), products: [customProduct] }, storage);
    storage.removeItem(STORAGE_KEY);
    expect(loadState(storage).products).toEqual(CATALOG_PRODUCTS);
  });

  test("MSH-04.3: власний продукт зберігається після повторного відкриття, каталог не дублюється", () => {
    const storage = new MemoryStorage();
    const first = loadState(storage);
    saveState({ ...first, products: [...first.products, customProduct] }, storage);

    // Три повторні відкриття: прочитати й зберегти знову.
    for (let visit = 0; visit < 3; visit += 1) {
      saveState(loadState(storage), storage);
    }
    const products = loadState(storage).products;

    expect(products).toHaveLength(CATALOG_PRODUCTS.length + 1);
    expect(products).toContainEqual(customProduct);
    const ids = idsOf(products);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("MSH-04.3: змінені, продубльовані й невідомі catalog-* записи не потрапляють у список", () => {
    const original = CATALOG_PRODUCTS[0];
    const stored: Product[] = [
      { ...original, name: "Підмінена назва", caloriesPer100g: 1 },
      { ...original },
      { ...CATALOG_PRODUCTS[1] },
      { ...original, id: "catalog-removed-item" },
      customProduct,
      { ...customProduct, name: "Дубль власного" },
    ];

    const merged = mergeCatalog(stored);

    expect(merged).toEqual([...CATALOG_PRODUCTS, customProduct]);
    expect(idsOf(merged)).not.toContain("catalog-removed-item");
  });
});
