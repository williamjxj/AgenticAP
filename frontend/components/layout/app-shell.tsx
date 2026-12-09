"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartNoAxesCombined,
  ExternalLink,
  Files,
  LayoutDashboard,
  MessageSquareText,
  ScanSearch,
  Upload,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/invoices", label: "Invoice queue", icon: Files },
  { href: "/upload", label: "Add documents", icon: Upload },
] as const;

const TOOLS = [
  { href: "/quality", label: "Pilot results", icon: ChartNoAxesCombined },
  { href: "/ocr-compare", label: "OCR tools", icon: ScanSearch },
  { href: "/chatbot", label: "Ask invoices", icon: MessageSquareText },
] as const;

/**
 * App chrome for the React web interface.
 */
export function AppShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-border bg-muted/30 md:w-60 md:border-b-0 md:border-r">
        <div className="border-b border-border px-4 py-4">
          <Link href="/" className="text-sm font-semibold tracking-tight">AP Review</Link>
          <p className="mt-1 text-xs text-muted-foreground">Invoice processing workspace</p>
        </div>
        <nav className="grid grid-cols-3 gap-1 p-2 md:flex md:flex-col" aria-label="Main">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.href} pathname={pathname} {...item} />
          ))}
        </nav>
        <div className="px-2 pb-2 md:px-3 md:pt-4">
          <p className="hidden px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground md:block">
            Workspace
          </p>
          <nav className="grid grid-cols-3 gap-1 md:flex md:flex-col" aria-label="Workspace tools">
            {TOOLS.map((item) => (
              <NavLink key={item.href} pathname={pathname} {...item} />
            ))}
          </nav>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 md:px-8">
          <p className="text-xs text-muted-foreground">Human-reviewed invoice capture · pilot workspace</p>
          <a
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-3 sm:text-sm"
            href="http://127.0.0.1:8501"
            rel="noreferrer"
            target="_blank"
          >
            <span className="hidden sm:inline">Open Streamlit dashboard</span>
            <span className="sm:hidden">Streamlit</span>
            <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 overflow-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function NavLink({
  href,
  label,
  pathname,
  icon: Icon,
}: {
  href: string;
  label: string;
  pathname: string;
  icon: typeof LayoutDashboard;
}) {
  const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-w-0 items-center gap-2 rounded-md px-2 py-2 text-xs transition-colors hover:bg-muted sm:px-3 sm:text-sm ${
        active ? "bg-muted font-medium text-foreground" : "text-muted-foreground"
      }`}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}
