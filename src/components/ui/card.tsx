import type { HTMLAttributes } from "react";

const CARD_CLASS =
  "rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";

type CardProps = HTMLAttributes<HTMLElement> & {
  /** Тег картки: розділ, блок або список. */
  as?: "section" | "div" | "ul";
};

/** Біла картка з рамкою; відступи й розташування вмісту задає className. */
export function Card({ as: Tag = "div", className, ...props }: CardProps) {
  return <Tag className={className ? `${CARD_CLASS} ${className}` : CARD_CLASS} {...props} />;
}
