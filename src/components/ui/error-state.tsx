import { Button } from "@/components/ui/button";

/**
 * Повідомлення про помилку завантаження й кнопка «Спробувати ще раз».
 * role="alert" — програми читання з екрана оголошують помилку одразу.
 */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      data-testid="error-state"
      className="flex flex-col items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-red-950"
    >
      <p role="alert" className="text-red-700 dark:text-red-400">
        {message}
      </p>
      <Button onClick={onRetry}>Спробувати ще раз</Button>
    </div>
  );
}
