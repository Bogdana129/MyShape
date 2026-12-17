"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Контури іконок меню (viewBox 0 0 24 24), як у прототипі. */
const ICONS = {
  home: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"],
  profile: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 21a8 8 0 0 1 16 0"],
  catalog: ["M3 12h18a9 9 0 0 1-18 0Z", "M12 12c0-4 2.5-7 7-8", "M8 12c0-2 1-4 3-5"],
  diary: ["M5 3v7a2 2 0 0 0 4 0V3", "M7 10v11", "M17 21V3c-2 1-3 4-3 8h3"],
  progress: ["M4 20V4", "M4 20h16", "M8 15l4-4 3 3 5-6"],
} as const;

export const NAV_ITEMS = [
  { href: "/", label: "Головна", icon: "home" },
  { href: "/profile", label: "Профіль", icon: "profile" },
  { href: "/products", label: "Каталог", icon: "catalog" },
  { href: "/diary", label: "Щоденник", icon: "diary" },
  { href: "/progress", label: "Прогрес", icon: "progress" },
] as const;

const ITEM_CLASS =
  "flex items-center gap-3 rounded-control px-3 py-2 text-sm md:px-4 md:py-3 md:text-base";

function NavIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="hidden size-5 shrink-0 md:block"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICONS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Головна навігація; поточний розділ має aria-current="page" і виділення. */
export function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Розділи">
      <ul className="flex flex-wrap gap-1 md:flex-col md:gap-2">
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
                    ? `${ITEM_CLASS} bg-primary-soft font-semibold text-primary-ink`
                    : `${ITEM_CLASS} font-medium text-ink-muted hover:bg-surface-muted hover:text-ink`
                }
              >
                <NavIcon name={item.icon} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
