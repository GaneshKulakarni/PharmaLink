"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

interface SignOutButtonProps {
  inverted?: boolean; // when true, render with light text on the primary bar
}

export function SignOutButton({ inverted }: SignOutButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut({ redirect: false });
    } catch {
      // ignore
    } finally {
      window.location.href = "/login";
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleSignOut}
      className={`rounded-lg border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${
        inverted
          ? "border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10"
          : "border-border text-ink hover:bg-surface-muted"
      }`}
    >
      {loading ? "Signing out…" : "Sign out"}
    </button>
  );
}
