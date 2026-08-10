import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import { User, type UserRole } from "@/models/User";
import { getEnv } from "@/lib/env";

/**
 * Builds the NextAuth options. A factory (rather than a module-level const)
 * so the runtime secret is validated only when auth is actually exercised —
 * this lets `next build` import the module without .env secrets present.
 *
 * Credentials provider = name + phone (no OTP in this build stage):
 *   - Phone already has an account  → sign that account in (role from DB).
 *   - Phone is new                  → create the account immediately using
 *     the name and role entered on the form.
 * Roles are never trusted client-side: the role for an existing account
 * comes from the database, and the JWT is signed by NEXTAUTH_SECRET.
 */
export function getAuthOptions(): NextAuthOptions {
  return {
    session: { strategy: "jwt" },
    pages: {
      signIn: "/login",
    },
    providers: [
      CredentialsProvider({
        name: "Name & Phone",
        credentials: {
          name: { label: "Name", type: "text" },
          phone: { label: "Phone", type: "tel" },
          role: { label: "Role", type: "text" },
        },
        async authorize(credentials) {
          const parsed = loginSchema.safeParse(credentials);
          if (!parsed.success) return null;

          const { name, phone, role } = parsed.data;
          await connectDb();

          // Upsert: sign in an existing account, or create one on the fly.
          const user = await User.findOneAndUpdate(
            { phone },
            { $setOnInsert: { phone, name, role } },
            { new: true, upsert: true }
          );

          return {
            id: user._id.toString(),
            name: user.name,
            phone: user.phone,
            role: user.role,
          };
        },
      }),
    ],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.id = user.id;
          token.phone = (user as { phone?: string }).phone;
          token.role = (user as { role?: UserRole }).role;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.id as string;
          session.user.role = token.role as UserRole;
          session.user.phone = token.phone as string;
        }
        return session;
      },
    },
    secret: getEnv().NEXTAUTH_SECRET,
  };
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      phone?: string;
      role?: UserRole;
    };
  }

  interface User {
    phone?: string;
    role?: UserRole;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    phone?: string;
    role?: UserRole;
  }
}
