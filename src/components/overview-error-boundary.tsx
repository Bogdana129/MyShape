"use client";

import { catchError, type ErrorInfo } from "next/error";
import { ErrorState } from "@/components/ui/error-state";

/** Межа помилок головного екрана: повідомлення й повторна спроба через retry(). */
function OverviewError(_props: object, { error, retry }: ErrorInfo) {
  const message = error instanceof Error ? error.message : "Не вдалося завантажити дані.";
  return <ErrorState message={message} onRetry={retry} />;
}

export const OverviewErrorBoundary = catchError(OverviewError);
