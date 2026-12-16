import type { ReactNode } from "react";

/**
 * Повідомлення про успішну дію. Елемент з role="status" є на сторінці завжди,
 * навіть порожній, щоб програми читання з екрана оголошували нові повідомлення.
 */
export function StatusMessage({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
      {children}
    </p>
  );
}
