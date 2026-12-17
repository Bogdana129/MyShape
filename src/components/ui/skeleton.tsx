/** Сірий блок-заглушка, поки завантажуються дані; розмір і форму задає className. */
export function Skeleton({ className }: { className?: string }) {
  const base = "animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800";
  return <div aria-hidden="true" className={className ? `${base} ${className}` : base} />;
}
