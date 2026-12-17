import type { Metadata } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "MyShape",
  description: "Контроль харчування, підрахунок калорій і прогрес до цільової ваги",
};

/** Логотип: листок і назва, як у прототипі. */
function Logo() {
  return (
    <span className="flex items-center gap-2 text-2xl font-bold text-ink">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-8 text-primary-ink"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 20c0-9 6-16 16-16 0 10-7 16-16 16Z" />
        <path d="M4 20 13 11" />
      </svg>
      <span>
        MyShape<span className="text-primary-ink">.</span>
      </span>
    </span>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="uk"
      className={`${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas text-ink md:flex-row">
        <header className="border-b border-border bg-surface md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0">
          <div className="flex flex-col gap-4 px-4 py-4 md:gap-10 md:px-3 md:py-8">
            <div className="md:px-2">
              <Logo />
            </div>
            <div className="flex flex-col gap-3">
              <p className="hidden px-4 text-xs font-semibold tracking-widest text-ink-muted uppercase md:block">
                Ваш простір здоров&apos;я
              </p>
              <MainNav />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 md:px-7 md:py-10">
          {children}
        </main>
      </body>
    </html>
  );
}
