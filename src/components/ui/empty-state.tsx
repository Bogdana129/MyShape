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
      className="flex flex-col items-start gap-3 rounded-card border border-primary-soft bg-primary-soft p-5"
    >
      <p className="text-ink">{children}</p>
      {action}
    </div>
  );
}
