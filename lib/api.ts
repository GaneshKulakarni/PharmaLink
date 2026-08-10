import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { getAuthOptions } from "@/lib/auth";
import type { UserRole } from "@/models/User";

/**
 * Server-side auth helpers for route handlers. UI hiding is not security —
 * every sensitive API re-checks the signed session (PRD §23).
 */

export type SessionUser = {
  id: string;
  name?: string | null;
  phone?: string;
  role?: UserRole;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(getAuthOptions());
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    phone: session.user.phone,
    role: session.user.role,
  };
}

/**
 * Requires an authenticated user with one of the given roles.
 * Discriminated union: when `error` is present it is a ready-to-send
 * NextResponse, otherwise `user` is guaranteed non-null — callers do
 * `if (error) return error;` and TypeScript narrows `user` for them.
 */
export type RequireRoleResult =
  | { user: SessionUser; error: null }
  | { user: null; error: NextResponse };

export async function requireRole(
  roles: UserRole[]
): Promise<RequireRoleResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  if (!user.role || !roles.includes(user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 }
      ),
    };
  }
  return { user, error: null };
}

/** 500 response for unexpected errors; logs the actual error server-side. */
export function serverError(error: unknown, context: string): NextResponse {
  console.error(`[${context}] Unexpected error:`, error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}
