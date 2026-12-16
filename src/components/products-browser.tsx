"use client";

import { use, useState, type FormEvent } from "react";
import { browser } from "react-dom";
import {
  EMPTY_PRODUCT_FORM,
  addCustomProduct,
  formatNutrients,
  searchProducts,
  validateProductForm,
  type ProductErrors,
  type ProductField,
  type ProductFormValues,
} from "@/lib/products";
import { getAppState, getProducts, saveAppState } from "@/lib/data";
import type { Product } from "@/types/domain";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base aria-invalid:border-red-600 dark:border-zinc-700 dark:bg-zinc-900";

const FIELDS: { field: ProductField; label: string; inputMode: "text" | "numeric" | "decimal" }[] = [
  { field: "name", label: "Назва", inputMode: "text" },
  { field: "caloriesPer100g", label: "Калорії на 100 г, ккал", inputMode: "numeric" },
  { field: "proteinPer100g", label: "Білки на 100 г, г", inputMode: "decimal" },
  { field: "fatPer100g", label: "Жири на 100 г, г", inputMode: "decimal" },
  { field: "carbsPer100g", label: "Вуглеводи на 100 г, г", inputMode: "decimal" },
];

/** Пошук у каталозі й власних продуктах та форма власного продукту. */
export function ProductsBrowser() {
  use(browser("Продукти зберігаються в localStorage браузера."));

  const [products, setProducts] = useState<Product[]>(() => getProducts());
  const [query, setQuery] = useState("");
  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [errors, setErrors] = useState<ProductErrors>({});
  const [added, setAdded] = useState<string | null>(null);

  const results = searchProducts(products, query);

  function update(field: ProductField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setAdded(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateProductForm(values);
    if (!result.ok) {
      setErrors(result.errors);
      setAdded(null);
      return;
    }
    const { state, product } = addCustomProduct(getAppState(), result.input);
    saveAppState(state);
    setProducts(state.products);
    setValues(EMPTY_PRODUCT_FORM);
    setErrors({});
    setAdded(product.name);
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="search-title">
        <h2 id="search-title" className="text-lg font-semibold">Пошук</h2>
        <label htmlFor="product-search" className="sr-only">Пошук продукту</label>
        <input
          id="product-search"
          type="search"
          placeholder="Наприклад, кур"
          className={inputClass}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {results.length === 0 ? (
          <p data-testid="no-results" className="text-zinc-600 dark:text-zinc-400">
            Нічого не знайдено.
          </p>
        ) : (
          <ul aria-label="Список продуктів" className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {results.map((product) => (
              <li
                key={product.id}
                data-source={product.source}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col">
                  <span data-testid="product-name" className="font-medium">{product.name}</span>
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    {formatNutrients(product)}
                  </span>
                </div>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {product.source === "catalog" ? "Каталог" : "Власний"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="add-title">
        <h2 id="add-title" className="text-lg font-semibold">Додати власний продукт</h2>
        <form noValidate onSubmit={handleSubmit} aria-labelledby="add-title" className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map(({ field, label, inputMode }) => (
              <div key={field} className={`flex flex-col gap-1 ${field === "name" ? "sm:col-span-2" : ""}`}>
                <label htmlFor={`product-${field}`} className="font-medium">{label}</label>
                <input
                  id={`product-${field}`}
                  name={field}
                  type="text"
                  inputMode={inputMode}
                  className={inputClass}
                  value={values[field]}
                  onChange={(event) => update(field, event.target.value)}
                  {...(errors[field]
                    ? { "aria-invalid": true, "aria-describedby": `product-${field}-error` }
                    : {})}
                />
                {errors[field] && (
                  <p id={`product-${field}-error`} className="text-sm text-red-700 dark:text-red-400">
                    {errors[field]}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="submit"
              className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Додати продукт
            </button>
            <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
              {added ? `Продукт «${added}» додано.` : ""}
            </p>
          </div>
        </form>
      </section>
    </div>
  );
}
