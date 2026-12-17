"use client";

import { Suspense, use, type ReactNode } from "react";
import { catchError, type ErrorInfo } from "next/error";
import { ErrorState } from "@/components/ui/error-state";
import { loadScreenData } from "@/lib/data";

/**
 * Error: повідомлення й повторна спроба через reset().
 *
 * Не retry(): той у переході (Transition) спершу перезавантажує сторінку з
 * сервера (router.refresh) і лише потім рендерить вміст межі. Дані екрана
 * беруться з localStorage, тож запит до сервера нічого не дає, а поки він
 * триває, стара ErrorState лишається на екрані. Повторна спроба тоді
 * читає адресу (`?simulate=`) не в момент натискання, а пізніше, і кнопка
 * зникає або перемонтовується вже після того, як її знайшли.
 * reset() рендерить вміст одразу, у тому ж обробнику натискання.
 */
function ScreenError(_props: object, { error, reset }: ErrorInfo) {
  const message = error instanceof Error ? error.message : "Не вдалося завантажити дані.";
  return <ErrorState message={message} onRetry={reset} />;
}

const ScreenErrorBoundary = catchError(ScreenError);

/** Чекає на дані екрана; сам нічого не показує. */
function ScreenDataLoader() {
  use(loadScreenData());
  return null;
}

/**
 * Стани екрана з розділу «UI States» у docs/PROJECT_DESIGN.md: поки дані
 * завантажуються — скелетон `fallback` (Loading), якщо завантаження не вдалося —
 * ErrorState з «Спробувати ще раз» (Error), інакше — вміст.
 */
export function ScreenStates({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <ScreenErrorBoundary>
      <Suspense fallback={fallback}>
        <ScreenDataLoader />
        {children}
      </Suspense>
    </ScreenErrorBoundary>
  );
}
