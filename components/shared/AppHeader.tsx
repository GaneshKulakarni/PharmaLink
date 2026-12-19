import Link from "next/link";
import { SignOutButton } from "@/components/shared/SignOutButton";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { APP_NAME } from "@/lib/constants";
import { LogoMark } from "@/components/icons";
import type { UserRole } from "@/models/User";

export interface NavItem {
  href: string;
  label: string;
}

interface AppHeaderProps {
  navItems?: NavItem[];
  userName?: string;
  role?: UserRole;
  accent?: boolean; // when true, use the accent palette (e.g. urgent pages)
}

const ROLE_LABEL: Record<UserRole, string> = {
  patient: "Patient",
  pharmacy: "Pharmacy",
  admin: "Admin",
};

const ROLE_TONE: Record<UserRole, string> = {
  patient: "bg-primary/10 text-primary",
  pharmacy: "bg-accent/10 text-accent",
  admin: "bg-ink-muted/10 text-ink-muted",
};

/**
 * Shared app header: brand, role-aware navigation, role pill and sign out.
 * Renders a thin accent bar at the bottom in the default state, and a
 * full-colour primary bar when `accent` is set (used on time-sensitive
 * screens like the live matching page so the urgency reads at a glance).
 */
export function AppHeader({ navItems, userName, role, accent }: AppHeaderProps) {
  return (
    <header
      className={`sticky top-0 z-20 border-b backdrop-blur supports-[backdrop-filter]:bg-surface/90 ${
        accent
          ? "border-primary/30 bg-primary text-primary-foreground"
          : "border-border bg-surface/95"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className={`flex items-center gap-2 transition-opacity hover:opacity-80 ${
              accent ? "text-primary-foreground" : "text-primary"
            }`}
          >
            <LogoMark
              className={`h-7 w-7 ${
                accent ? "text-primary-foreground" : "text-primary"
              }`}
            />
            <span className="font-display text-lg font-semibold tracking-tight">
              {APP_NAME}
            </span>
          </Link>
          {navItems && navItems.length > 0 ? (
            <nav className="hidden items-center gap-1 text-sm sm:flex">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                    accent
                      ? "text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                      : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {role ? (
            <span
              className={`hidden rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide uppercase sm:inline-flex ${
                accent
                  ? "bg-primary-foreground/15 text-primary-foreground"
                  : ROLE_TONE[role]
              }`}
            >
              {ROLE_LABEL[role]}
            </span>
          ) : null}
          {userName ? (
            <span
              className={`hidden max-w-40 truncate text-sm lg:inline ${
                accent ? "text-primary-foreground/80" : "text-ink-muted"
              }`}
            >
              {userName}
            </span>
          ) : null}
          <NotificationBell />
          <SignOutButton inverted={accent} />
        </div>
      </div>
      {navItems && navItems.length > 0 ? (
        <nav
          aria-label="Mobile"
          className={`flex gap-1 overflow-x-auto px-6 pb-3 sm:hidden ${
            accent ? "text-primary-foreground" : ""
          }`}
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${
                accent
                  ? "text-primary-foreground/85 hover:bg-primary-foreground/10"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
