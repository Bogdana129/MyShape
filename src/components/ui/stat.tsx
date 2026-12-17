import type { ReactNode } from "react";

const VALUE_SIZES = {
  /** Головне число картки. */
  large: "text-stat font-bold text-ink",
  /** Допоміжне значення. */
  default: "font-medium text-ink",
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
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd data-testid={testId} className={valueClass}>
        {children}
      </dd>
    </div>
  );
}
