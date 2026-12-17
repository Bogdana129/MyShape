import { Button } from "@/components/ui/button";

/**
 * Повідомлення про помилку завантаження й кнопка «Спробувати ще раз».
 * role="alert" — програми читання з екрана оголошують помилку одразу.
 */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      data-testid="error-state"
      className="flex flex-col items-start gap-3 rounded-card border border-danger bg-danger-soft p-5"
    >
      <p role="alert" className="text-danger">
        {message}
      </p>
      <Button onClick={onRetry}>Спробувати ще раз</Button>
    </div>
  );
}
