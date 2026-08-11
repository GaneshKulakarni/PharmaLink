"use client";

import { signOut } from "next-auth/react";

interface SignOutButtonProps {
  inverted?: boolean; // when true, render with light text on the primary bar
}

export function SignOutButton({ inverted }: SignOutButtonProps) {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className={`rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        inverted
          ? "border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10"
          : "border-border text-ink hover:bg-surface-muted"
      }`}
    >
      Sign out
    </button>
  );
}
