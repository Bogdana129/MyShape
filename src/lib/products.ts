import { createUuid } from "@/lib/id";
import {
  parseIntegerInRange,
  parseOneDecimalInRange,
} from "@/lib/number-input";
import type { AppState, Product } from "@/types/domain";

/** Значення полів форми власного продукту так, як їх ввів користувач. */
export interface ProductFormValues {
  name: string;
  caloriesPer100g: string;
  proteinPer100g: string;
  fatPer100g: string;
  carbsPer100g: string;
}

export type ProductField = keyof ProductFormValues;

export type ProductErrors = Partial<Record<ProductField, string>>;

export type ProductInput = Omit<Product, "id" | "source">;

export type ProductValidationResult =
  | { ok: true; input: ProductInput }
  | { ok: false; errors: ProductErrors };

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  name: "",
  caloriesPer100g: "",
  proteinPer100g: "",
  fatPer100g: "",
  carbsPer100g: "",
};

const NUTRIENT_MESSAGE = "Від 0 до 100 г, не більше одного знака після коми.";

export const PRODUCT_ERROR_MESSAGES = {
  name: "Вкажіть назву від 1 до 80 символів.",
  caloriesPer100g: "Калорії — ціле число від 0 до 900.",
  proteinPer100g: NUTRIENT_MESSAGE,
  fatPer100g: NUTRIENT_MESSAGE,
  carbsPer100g: NUTRIENT_MESSAGE,
} as const satisfies Record<ProductField, string>;

function normalize(text: string): string {
  return text.trim().toLocaleLowerCase("uk");
}

/**
 * Продукти, у назві яких є введений текст як підрядок, без урахування регістру.
 * Порожній запит повертає весь список у тому самому порядку.
 */
export function searchProducts(
  products: readonly Product[],
  query: string,
): Product[] {
  const needle = normalize(query);
  if (!needle) {
    return [...products];
  }
  return products.filter((product) => normalize(product.name).includes(needle));
}

/** Перевіряє форму власного продукту за межами з docs/DATA_MODEL.md. */
export function validateProductForm(
  values: ProductFormValues,
): ProductValidationResult {
  const errors: ProductErrors = {};

  const name = values.name.trim();
  if (name.length < 1 || name.length > 80) {
    errors.name = PRODUCT_ERROR_MESSAGES.name;
  }

  const caloriesPer100g = parseIntegerInRange(values.caloriesPer100g, 0, 900);
  if (caloriesPer100g === null) {
    errors.caloriesPer100g = PRODUCT_ERROR_MESSAGES.caloriesPer100g;
  }

  const proteinPer100g = parseOneDecimalInRange(values.proteinPer100g, 0, 100);
  if (proteinPer100g === null) {
    errors.proteinPer100g = PRODUCT_ERROR_MESSAGES.proteinPer100g;
  }

  const fatPer100g = parseOneDecimalInRange(values.fatPer100g, 0, 100);
  if (fatPer100g === null) {
    errors.fatPer100g = PRODUCT_ERROR_MESSAGES.fatPer100g;
  }

  const carbsPer100g = parseOneDecimalInRange(values.carbsPer100g, 0, 100);
  if (carbsPer100g === null) {
    errors.carbsPer100g = PRODUCT_ERROR_MESSAGES.carbsPer100g;
  }

  if (
    caloriesPer100g === null ||
    proteinPer100g === null ||
    fatPer100g === null ||
    carbsPer100g === null ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: { name, caloriesPer100g, proteinPer100g, fatPer100g, carbsPer100g },
  };
}

/** Додає власний продукт із новим UUID і source: "custom". */
export function addCustomProduct(
  state: AppState,
  input: ProductInput,
  createId: () => string = createUuid,
): { state: AppState; product: Product } {
  const product: Product = { id: createId(), ...input, source: "custom" };
  return { state: { ...state, products: [...state.products, product] }, product };
}

/** Короткий опис нутрієнтів на 100 г. */
export function formatNutrients(product: Product): string {
  return `${product.caloriesPer100g} ккал · Б ${product.proteinPer100g} · Ж ${product.fatPer100g} · В ${product.carbsPer100g} г на 100 г`;
}
