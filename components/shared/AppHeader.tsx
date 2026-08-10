import Link from "next/link";
import { SignOutButton } from "@/components/shared/SignOutButton";
import { APP_NAME } from "@/lib/constants";

export interface NavItem {
  href: string;
  label: string;
}

interface AppHeaderProps {
  navItems?: NavItem[];
  userName?: string;
}

/** Shared app header: brand, role-aware navigation, sign out. */
export function AppHeader({ navItems, userName }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className="font-display text-xl font-semibold text-primary"
          >
            {APP_NAME}
          </Link>
          {navItems && navItems.length > 0 ? (
            <nav className="hidden items-center gap-1 text-sm sm:flex">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-1.5 font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {userName ? (
            <span className="hidden max-w-40 truncate text-sm text-ink-muted lg:inline">
              {userName}
            </span>
          ) : null}
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
