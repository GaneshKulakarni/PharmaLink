import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import { verifyOtp } from "@/lib/otp";
import { User, type UserRole } from "@/models/User";
import { getEnv } from "@/lib/env";
import {
  SESSION_MAX_AGE_SECONDS,
  SESSION_UPDATE_AGE_SECONDS,
} from "@/lib/constants";

/**
 * Builds the NextAuth options. A factory (rather than a module-level const)
 * so the runtime secret is validated only when auth is actually exercised —
 * this lets `next build` import the module without .env secrets present.
 *
 * Email + real OTP verification:
 *   - Email already has an account -> sign that account in (role from DB).
 *   - Email is new                 -> create the account using the name and
 *     requested role entered on the form, EXCEPT "admin": admin accounts are
 *     never self-provisioned from the client — they are seeded/provisioned
 *     out-of-band. A new account asking for admin is created as a patient.
 */
export function getAuthOptions(): NextAuthOptions {
  const isProd = process.env.NODE_ENV === "production";
  return {
    session: {
      strategy: "jwt",
      maxAge: SESSION_MAX_AGE_SECONDS, // 2 hours (persisted cookie across tab/browser reopen)
      updateAge: SESSION_UPDATE_AGE_SECONDS, // rolling refresh on activity every 15m
    },
    jwt: {
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
    cookies: {
      sessionToken: {
        name: isProd
          ? "__Secure-next-auth.session-token"
          : "next-auth.session-token",
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: isProd,
          maxAge: SESSION_MAX_AGE_SECONDS,
        },
      },
    },
    pages: {
      signIn: "/login",
    },
    providers: [
      CredentialsProvider({
        name: "Email & OTP",
        credentials: {
          email: { label: "Email", type: "email" },
          name: { label: "Name", type: "text" },
          role: { label: "Role", type: "text" },
          otp: { label: "OTP", type: "text" },
        },
        async authorize(credentials) {
          const parsed = loginSchema.safeParse(credentials);
          if (!parsed.success) return null;

          const { name, email, role, otp } = parsed.data;

          const otpOk = await verifyOtp(email, otp);
          if (!otpOk) return null;

          await connectDb();

          let user = await User.findOne({ email });
          if (!user) {
            const safeRole: UserRole = role === "pharmacy" ? "pharmacy" : "patient";
            user = await User.create({
              email,
              name: name?.trim() || email.split("@")[0] || "PharmaLink User",
              role: safeRole,
              emailVerifiedAt: new Date(),
            });
          } else {
            let dirty = false;
            if (name && (!user.name || user.name === "PharmaLink User")) {
              user.name = name.trim();
              dirty = true;
            }
            if (!user.emailVerifiedAt) {
              user.emailVerifiedAt = new Date();
              dirty = true;
            }
            if (dirty) await user.save();
          }

          return {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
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
          token.email = user.email;
          token.phone = (user as { phone?: string }).phone;
          token.role = (user as { role?: UserRole }).role;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.id as string;
          session.user.email = token.email as string;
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
