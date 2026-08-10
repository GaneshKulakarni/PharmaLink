import NextAuth from "next-auth";
import { getAuthOptions } from "@/lib/auth";

/**
 * NextAuth handler. Built per-request so the runtime secret is only read
 * when auth is actually exercised (keeps `next build` independent of .env).
 * NextAuth with a JWT session strategy is stateless — per-request handler
 * construction is safe and cheap.
 */
export async function GET(
  req: Request,
  ctx: { params: { nextauth: string[] } }
) {
  return NextAuth(getAuthOptions())(req, ctx);
}

export const POST = GET;
