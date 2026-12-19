import Link from "next/link";
import { SignOutButton } from "@/components/shared/SignOutButton";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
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
  accent?: boolean;
}

const ROLE_LABEL: Record<UserRole, string> = {
  patient: "Patient",
  pharmacy: "Pharmacy",
  admin: "Admin",
};

const ROLE_TONE: Record<UserRole, string> = {
  patient: "border-primary/25 bg-primary/10 text-primary",
  pharmacy: "border-accent/25 bg-accent/10 text-accent",
  admin: "border-border bg-surface-muted text-ink-muted",
};

/**
 * Shared app header: unified PharmaLink brand lockup, role-aware nav pills,
 * role badge, theme toggle, notifications, and sign out.
 */
export function AppHeader({ navItems, userName, role, accent }: AppHeaderProps) {
  return (
    <header
      className={`sticky top-0 z-30 transition-colors ${
        accent ? "glass-nav-accent text-primary-foreground" : "glass-nav"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className={`group flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90 ${
              accent ? "text-primary-foreground" : "text-ink"
            }`}
          >
            <LogoMark
              className={`h-8 w-8 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                accent ? "text-primary-foreground" : "text-primary"
              }`}
            />
            <span className="flex flex-col leading-none">
              <span className="font-display flex items-center gap-0.5 text-lg font-bold tracking-tight">
                {APP_NAME}
                <span
                  className={accent ? "text-primary-foreground" : "text-primary"}
                  aria-hidden="true"
                >
                  .
                </span>
              </span>
              <span
                className={`mt-0.5 hidden text-[9px] font-bold tracking-widest uppercase sm:block ${
                  accent ? "text-primary-foreground/70" : "text-ink-muted"
                }`}
              >
                Verified Local Network
              </span>
            </span>
          </Link>

          {navItems && navItems.length > 0 ? (
            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 text-sm sm:flex"
            >
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    accent
                      ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                      : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {role ? (
            <span
              className={`hidden rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase sm:inline-flex ${
                accent
                  ? "border-primary-foreground/25 bg-primary-foreground/15 text-primary-foreground"
                  : ROLE_TONE[role]
              }`}
            >
              {ROLE_LABEL[role]}
            </span>
          ) : null}
          {userName ? (
            <span
              className={`hidden max-w-40 truncate text-xs font-medium lg:inline ${
                accent ? "text-primary-foreground/85" : "text-ink-muted"
              }`}
            >
              {userName}
            </span>
          ) : null}
          <ThemeToggle inverted={accent} />
          <NotificationBell />
          <SignOutButton inverted={accent} />
        </div>
      </div>

      {navItems && navItems.length > 0 ? (
        <nav
          aria-label="Mobile"
          className={`flex gap-1.5 overflow-x-auto px-5 pb-3 sm:hidden ${
            accent ? "text-primary-foreground" : ""
          }`}
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                accent
                  ? "border-primary-foreground/20 text-primary-foreground/90 hover:bg-primary-foreground/10"
                  : "border-border bg-surface/60 text-ink-muted hover:border-primary/40 hover:text-ink"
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
