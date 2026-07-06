"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/planner", label: "Planner", emoji: "🗓️" },
  { href: "/metrics", label: "Métricas", emoji: "📊" },
];

export default function AppNav({ email }: { email: string | null }) {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <span className="text-sm font-bold tracking-tight text-gray-900">
            Next Stop <span className="text-brand-600">Travel Together</span>
          </span>
          <nav className="flex items-center gap-1">
            {links.map((l) => {
              const active = pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-brand-50 text-brand-700"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <span className="mr-1">{l.emoji}</span>
                  {l.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {email && (
            <span className="hidden text-xs text-gray-500 sm:inline">
              {email}
            </span>
          )}
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-100"
            >
              Salir
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
