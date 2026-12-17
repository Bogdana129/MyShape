import type { ComponentProps } from "react";

/** Спільний вигляд полів вводу й списків; рамка червоніє, коли поле має aria-invalid. */
const FIELD_CLASS =
  "w-full rounded-control border border-border bg-surface px-3 py-2 text-base text-ink aria-invalid:border-danger";

function fieldClassName(className?: string): string {
  return className ? `${FIELD_CLASS} ${className}` : FIELD_CLASS;
}

/** Поле вводу в стилі форм MyShape. */
export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={fieldClassName(className)} {...props} />;
}

/** Випадний список у стилі форм MyShape. */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={fieldClassName(className)} {...props} />;
}

/**
 * Атрибути доступності поля з можливою помилкою: поле позначається недійсним
 * і посилається на текст помилки з id `errorId`.
 */
export function fieldErrorProps(message: string | undefined, errorId: string) {
  return message ? { "aria-invalid": true, "aria-describedby": errorId } : {};
}

const ERROR_TEXT_CLASS = "text-sm text-danger";

/** Текст помилки під полем; без повідомлення нічого не показує. */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className={ERROR_TEXT_CLASS}>
      {message}
    </p>
  );
}

/**
 * Помилка рівня форми, не прив'язана до поля (наприклад, не вдалося зберегти).
 * role="alert" — програми читання з екрана оголошують її одразу.
 */
export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className={ERROR_TEXT_CLASS}>
      {message}
    </p>
  );
}
