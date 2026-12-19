"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/**
 * Client-side NextAuth SessionProvider so public routes (like `/`) and shared
 * headers immediately reflect the cached signed-in session without forcing
 * users to sign in again when navigating home.
 */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={true} refetchInterval={5 * 60}>
      {children}
    </SessionProvider>
  );
}
