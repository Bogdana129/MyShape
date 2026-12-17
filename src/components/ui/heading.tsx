import type { ReactNode } from "react";

/** Заголовок сторінки (h1). */
export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-page-title font-bold text-ink">{children}</h1>;
}

const SECTION_TITLE_SIZES = {
  default: "text-section-title font-semibold text-ink",
  /** Заголовок усередині картки, наприклад прийом їжі в щоденнику. */
  small: "font-semibold text-ink",
} as const;

/** Заголовок розділу (h2); id потрібен для aria-labelledby розділу. */
export function SectionTitle({
  id,
  size = "default",
  children,
}: {
  id?: string;
  size?: keyof typeof SECTION_TITLE_SIZES;
  children: ReactNode;
}) {
  return (
    <h2 id={id} className={SECTION_TITLE_SIZES[size]}>
      {children}
    </h2>
  );
}
