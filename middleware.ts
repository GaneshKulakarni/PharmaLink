import { withAuth, type NextRequestWithAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

/**
 * Role-based route protection (PRD §13).
 *
 * Route groups:
 *   /pharmacy/*  → requires an authenticated user with role "pharmacy"
 *   /admin/*     → requires role "admin"
 *   /dashboard   → requires any authenticated user
 * Everything else (landing, login, API, public assets) is open.
 *
 * The role comes from the signed session JWT — never from client input.
 */
export default withAuth(
  function middleware(req: NextRequestWithAuth) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role as string | undefined;

    if (pathname.startsWith("/admin") && role !== "admin") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (pathname.startsWith("/pharmacy") && role !== "pharmacy") {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Returning signed-in users visiting /login go straight to their workspace
    // without having to re-login (unless explicitly switching via ?switch=1).
    if (
      pathname === "/login" &&
      req.nextauth.token &&
      req.nextUrl.searchParams.get("switch") !== "1"
    ) {
      const dest =
        role === "admin"
          ? "/admin"
          : role === "pharmacy"
            ? "/pharmacy"
            : "/dashboard";
      return NextResponse.redirect(new URL(dest, req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      // Require a session for protected paths; skip everything else so the
      // middleware doesn't add latency to public routes.
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;
        const isProtected =
          pathname.startsWith("/pharmacy") ||
          pathname.startsWith("/admin") ||
          pathname.startsWith("/dashboard") ||
          pathname.startsWith("/notifications");
        if (!isProtected) return true;
        return Boolean(token);
      },
    },
  }
);

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|jpg)$).*)"],
};
