"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV_ITEMS = [
  { href: "/", label: "Головна" },
  { href: "/profile", label: "Профіль" },
  { href: "/products", label: "Каталог" },
  { href: "/diary", label: "Щоденник" },
  { href: "/progress", label: "Прогрес" },
] as const;

/** Головна навігація; поточний розділ має aria-current="page" і виділення. */
export function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Розділи">
      <ul className="flex flex-wrap gap-1">
        {NAV_ITEMS.map((item) => {
          // Лише точний збіг: вкладених маршрутів у розділах немає, тож адреса
          // на кшталт /diary/abc — це сторінка 404, і пункт «Щоденник» не активний.
          const isActive = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={
                  isActive
                    ? "block rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white"
                    : "block rounded-md px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
