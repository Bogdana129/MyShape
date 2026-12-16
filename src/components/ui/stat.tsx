import type { ReactNode } from "react";

const VALUE_SIZES = {
  /** Головне число картки. */
  large: "text-xl font-bold",
  /** Допоміжне значення. */
  default: "font-medium",
} as const;

/** Показник у списку визначень `<dl>`: підпис і значення. */
export function Stat({
  label,
  testId,
  size = "large",
  valueClassName,
  children,
}: {
  label: ReactNode;
  /** data-testid значення. */
  testId?: string;
  size?: keyof typeof VALUE_SIZES;
  /** Додаткові класи значення, наприклад колір. */
  valueClassName?: string;
  children: ReactNode;
}) {
  const valueClass = valueClassName
    ? `${VALUE_SIZES[size]} ${valueClassName}`
    : VALUE_SIZES[size];
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd data-testid={testId} className={valueClass}>
        {children}
      </dd>
    </div>
  );
}
