import type { ReactNode } from "react";

/** Повідомлення про відсутність даних і кнопка першої дії. */
export function EmptyState({
  testId,
  action,
  children,
}: {
  /** data-testid блока. */
  testId?: string;
  /** Кнопка першої дії. */
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      data-testid={testId}
      className="flex flex-col items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950"
    >
      <p className="text-emerald-900 dark:text-emerald-100">{children}</p>
      {action}
    </div>
  );
}
