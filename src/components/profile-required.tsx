"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useAppState } from "@/lib/data";

/**
 * Показує вміст лише за наявності збереженого профілю,
 * інакше — запрошення заповнити профіль. Працює лише в браузері.
 */
export function ProfileRequired({ children }: { children: ReactNode }) {
  use(browser("Профіль зберігається в localStorage браузера."));

  const hasProfile = useAppState().profile !== null;

  if (hasProfile) {
    return children;
  }

  return (
    <EmptyState
      testId="profile-invitation"
      action={<ButtonLink href="/profile">Заповнити профіль</ButtonLink>}
    >
      Спершу заповніть профіль: без нього MyShape не може розрахувати норму
      калорій, вести щоденник і показувати прогрес.
    </EmptyState>
  );
}
