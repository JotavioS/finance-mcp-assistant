import { Link } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";

import { Logo } from "./Logo";

const linkClass =
  "rounded-full px-3 py-1.5 text-sm font-medium text-brand-deep-foreground/75 transition-colors hover:text-brand-deep-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";
const activeClass = "bg-brand-deep-foreground/12 text-brand-deep-foreground";

export function AppHeader() {
  return (
    <header className="shrink-0 bg-brand-deep text-brand-deep-foreground">
      <div
        role="note"
        className="flex items-center justify-center gap-2 bg-notice px-4 py-1.5 text-center text-xs font-semibold tracking-wide text-notice-foreground"
      >
        <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
        <span>Dados fictícios • Ambiente demonstrativo</span>
      </div>
      <div className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 lg:px-6">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Logo />
          <span className="min-w-0">
            <span className="block font-display text-sm font-bold leading-tight sm:truncate sm:text-lg">
              Finance MCP Assistant
            </span>
            <span className="hidden truncate text-xs text-brand-deep-foreground/70 sm:block">
              Chat financeiro de um banco digital fictício
            </span>
          </span>
        </Link>
        <nav aria-label="Principal" className="flex flex-wrap justify-end items-center gap-1">
          <Link
            to="/"
            className={linkClass}
            activeProps={{ className: activeClass }}
            activeOptions={{ exact: true, includeSearch: false }}
          >
            Chat
          </Link>
          <Link to="/plaid-sandbox" className={linkClass} activeProps={{ className: activeClass }}>
            Sandbox
          </Link>
          <Link to="/como-funciona" className={linkClass} activeProps={{ className: activeClass }}>
            Como funciona
          </Link>
        </nav>
      </div>
    </header>
  );
}
