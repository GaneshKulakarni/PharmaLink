"use client";

import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";

const STORAGE_KEY = "pharmalink-theme";

/**
 * Light/dark mode toggle. The initial class is set pre-hydration by the
 * inline script in app/layout.tsx (stored choice, else OS preference), so
 * this button only needs to reflect/flip it and persist the choice.
 * Theme colours themselves come from the CSS variables in globals.css.
 */
export function ThemeToggle({ inverted = false }: { inverted?: boolean }) {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // storage unavailable (private mode) — theme still applies for the session
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        !mounted
          ? "Toggle colour theme"
          : dark
            ? "Switch to light mode"
            : "Switch to dark mode"
      }
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border backdrop-blur-md transition ${
        inverted
          ? "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20"
          : "border-border bg-surface/60 text-ink-muted hover:text-ink"
      }`}
    >
      {mounted && dark ? (
        <SunIcon className="h-5 w-5" aria-hidden="true" />
      ) : (
        <MoonIcon className="h-5 w-5" aria-hidden="true" />
      )}
    </button>
  );
}
