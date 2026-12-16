import type { Product, ProductCategory } from "@/types/domain";

/**
 * Довідник категорій продуктів у порядку sortOrder. slug стабільні й відповідають
 * categories.slug у базі Supabase: не змінюй і не перевикористовуй наявні.
 */
export const PRODUCT_CATEGORIES: readonly Readonly<ProductCategory>[] = Object.freeze(
  [
    { slug: "meat-fish-eggs", name: "М'ясо, риба та яйця", sortOrder: 1 },
    { slug: "dairy", name: "Молочні продукти", sortOrder: 2 },
    { slug: "grains-bread", name: "Крупи та хліб", sortOrder: 3 },
    { slug: "vegetables", name: "Овочі", sortOrder: 4 },
    { slug: "fruits", name: "Фрукти", sortOrder: 5 },
    { slug: "dishes", name: "Готові страви", sortOrder: 6 },
    { slug: "oils-fats", name: "Олії та жири", sortOrder: 7 },
  ].map((category) => Object.freeze(category)),
);

/** Категорія за slug або undefined, якщо slug порожній чи невідомий. */
export function findCategory(slug: string | undefined): Readonly<ProductCategory> | undefined {
  return slug ? PRODUCT_CATEGORIES.find((category) => category.slug === slug) : undefined;
}

/** Префікс id каталожних продуктів. */
export const CATALOG_ID_PREFIX = "catalog-";

type CatalogItem = Omit<Product, "source" | "categorySlug"> & { categorySlug: string };

/**
 * Початковий каталог: типові довідкові значення на 100 г, калорії цілі,
 * білки, жири й вуглеводи з одним знаком після коми.
 * id стабільні: не змінюй і не перевикористовуй наявні.
 */
const CATALOG_ITEMS: readonly CatalogItem[] = [
  { id: "catalog-chicken-breast", name: "Куряче філе варене", caloriesPer100g: 165, proteinPer100g: 31, fatPer100g: 3.6, carbsPer100g: 0, categorySlug: "meat-fish-eggs" },
  { id: "catalog-egg", name: "Яйце куряче", caloriesPer100g: 157, proteinPer100g: 12.7, fatPer100g: 10.9, carbsPer100g: 0.7, categorySlug: "meat-fish-eggs" },
  { id: "catalog-salmon", name: "Лосось", caloriesPer100g: 208, proteinPer100g: 20, fatPer100g: 13, carbsPer100g: 0, categorySlug: "meat-fish-eggs" },
  { id: "catalog-cottage-cheese-5", name: "Сир кисломолочний 5%", caloriesPer100g: 121, proteinPer100g: 17.2, fatPer100g: 5, carbsPer100g: 1.8, categorySlug: "dairy" },
  { id: "catalog-milk-2-5", name: "Молоко 2.5%", caloriesPer100g: 52, proteinPer100g: 2.8, fatPer100g: 2.5, carbsPer100g: 4.7, categorySlug: "dairy" },
  { id: "catalog-kefir-1", name: "Кефір 1%", caloriesPer100g: 40, proteinPer100g: 2.8, fatPer100g: 1, carbsPer100g: 4, categorySlug: "dairy" },
  { id: "catalog-buckwheat-boiled", name: "Гречка варена", caloriesPer100g: 92, proteinPer100g: 3.4, fatPer100g: 0.6, carbsPer100g: 19.9, categorySlug: "grains-bread" },
  { id: "catalog-rice-boiled", name: "Рис білий варений", caloriesPer100g: 130, proteinPer100g: 2.7, fatPer100g: 0.3, carbsPer100g: 28.2, categorySlug: "grains-bread" },
  { id: "catalog-oat-flakes", name: "Вівсяні пластівці", caloriesPer100g: 352, proteinPer100g: 12.3, fatPer100g: 6.2, carbsPer100g: 61.8, categorySlug: "grains-bread" },
  { id: "catalog-rye-bread", name: "Хліб житній", caloriesPer100g: 214, proteinPer100g: 6.6, fatPer100g: 1.2, carbsPer100g: 42.4, categorySlug: "grains-bread" },
  { id: "catalog-potato-boiled", name: "Картопля варена", caloriesPer100g: 82, proteinPer100g: 2, fatPer100g: 0.4, carbsPer100g: 16.7, categorySlug: "vegetables" },
  { id: "catalog-borscht", name: "Борщ український", caloriesPer100g: 57, proteinPer100g: 2.4, fatPer100g: 3, carbsPer100g: 5, categorySlug: "dishes" },
  { id: "catalog-apple", name: "Яблуко", caloriesPer100g: 47, proteinPer100g: 0.4, fatPer100g: 0.4, carbsPer100g: 9.8, categorySlug: "fruits" },
  { id: "catalog-banana", name: "Банан", caloriesPer100g: 96, proteinPer100g: 1.5, fatPer100g: 0.2, carbsPer100g: 21.8, categorySlug: "fruits" },
  { id: "catalog-tomato", name: "Помідор", caloriesPer100g: 20, proteinPer100g: 1.1, fatPer100g: 0.2, carbsPer100g: 3.7, categorySlug: "vegetables" },
  { id: "catalog-cucumber", name: "Огірок", caloriesPer100g: 15, proteinPer100g: 0.8, fatPer100g: 0.1, carbsPer100g: 2.8, categorySlug: "vegetables" },
  { id: "catalog-cabbage", name: "Капуста білокачанна", caloriesPer100g: 27, proteinPer100g: 1.8, fatPer100g: 0.1, carbsPer100g: 4.7, categorySlug: "vegetables" },
  { id: "catalog-carrot", name: "Морква", caloriesPer100g: 35, proteinPer100g: 1.3, fatPer100g: 0.1, carbsPer100g: 6.9, categorySlug: "vegetables" },
  { id: "catalog-sunflower-oil", name: "Олія соняшникова", caloriesPer100g: 899, proteinPer100g: 0, fatPer100g: 99.9, carbsPer100g: 0, categorySlug: "oils-fats" },
];

/** Незмінний каталог продуктів. */
export const CATALOG_PRODUCTS: readonly Readonly<Product>[] = Object.freeze(
  CATALOG_ITEMS.map((item) =>
    Object.freeze<Product>({ ...item, source: "catalog" }),
  ),
);

/** Чи належить id каталогу (за префіксом). */
export function isCatalogId(id: string): boolean {
  return id.startsWith(CATALOG_ID_PREFIX);
}

/**
 * Список продуктів із повним каталогом в еталонному вигляді та власними
 * продуктами в збереженому порядку. Змінені каталожні записи повертаються
 * до еталону, невідомі catalog-* записи відкидаються, дублікати id прибираються.
 * Повертає нові об'єкти, тож зміна результату не зачіпає каталог.
 */
export function mergeCatalog(products: readonly Product[]): Product[] {
  const result: Product[] = CATALOG_PRODUCTS.map((product) => ({ ...product }));
  const seen = new Set(result.map((product) => product.id));

  for (const product of products) {
    // Дані зі сховища перевіряються лише структурно: пропускаємо записи без рядкового id.
    if (typeof product?.id !== "string") {
      continue;
    }
    if (isCatalogId(product.id) || seen.has(product.id)) {
      continue;
    }
    seen.add(product.id);
    result.push(product);
  }

  return result;
}
