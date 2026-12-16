import Link from "next/link";
import type { ComponentProps } from "react";

const SECONDARY =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

/** Класи кнопок. Без "use client": кнопки працюють і в серверних компонентах. */
const BUTTON_VARIANTS = {
  /** Основна дія форми чи сторінки. */
  primary:
    "rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700",
  /** Основна дія в компактному блоці (форма зміни запису). */
  "primary-small":
    "rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700",
  /** Другорядна дія з рамкою. */
  secondary: SECONDARY,
  /** Другорядна небезпечна дія, наприклад видалення. */
  danger: `${SECONDARY} text-red-700 dark:text-red-400`,
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

/** Класи кнопки обраного варіанта з додатковими класами розташування. */
export function buttonClassName(variant: ButtonVariant = "primary", className?: string): string {
  return className ? `${BUTTON_VARIANTS[variant]} ${className}` : BUTTON_VARIANTS[variant];
}

/** Вигляд вимкненої кнопки; додається лише до вимкненої, тож активні кнопки не змінюються. */
const DISABLED_CLASS = "cursor-not-allowed opacity-60";

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant };

/** Кнопка; за замовчуванням type="button", для форми передайте type="submit". */
export function Button({ variant = "primary", className, type = "button", disabled, ...props }: ButtonProps) {
  const extra = disabled ? [DISABLED_CLASS, className].filter(Boolean).join(" ") : className;
  return (
    <button
      type={type}
      disabled={disabled}
      className={buttonClassName(variant, extra)}
      {...props}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant };

/** Посилання, що виглядає як кнопка. */
export function ButtonLink({ variant = "primary", className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClassName(variant, className)} {...props} />;
}
