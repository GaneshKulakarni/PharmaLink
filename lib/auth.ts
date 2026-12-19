import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation";
import { verifyOtp } from "@/lib/otp";
import { User, type UserRole } from "@/models/User";
import { getEnv } from "@/lib/env";

/**
 * Builds the NextAuth options. A factory (rather than a module-level const)
 * so the runtime secret is validated only when auth is actually exercised —
 * this lets `next build` import the module without .env secrets present.
 *
 * Phone + real OTP (PRD §23): the submitted code must match a live,
 * unexpired, unconsumed OTP record (bcrypt-hashed at rest, see lib/otp.ts).
 *   - Phone already has an account  → sign that account in (role from DB).
 *   - Phone is new                  → create the account using the name and
 *     requested role entered on the form, EXCEPT "admin": admin accounts are
 *     never self-provisioned from the client — they are seeded/provisioned
 *     out-of-band. A new account asking for admin is created as a patient.
 * Roles are never trusted client-side for existing accounts: the role comes
 * from the database, and the JWT is signed by NEXTAUTH_SECRET.
 */
export function getAuthOptions(): NextAuthOptions {
  return {
    session: { strategy: "jwt" },
    pages: {
      signIn: "/login",
    },
    providers: [
      CredentialsProvider({
        name: "Phone & OTP",
        credentials: {
          phone: { label: "Phone", type: "tel" },
          name: { label: "Name", type: "text" },
          role: { label: "Role", type: "text" },
          otp: { label: "OTP", type: "text" },
        },
        async authorize(credentials) {
          const parsed = loginSchema.safeParse(credentials);
          if (!parsed.success) return null;

          const { name, phone, role, otp } = parsed.data;

          const otpOk = await verifyOtp(phone, otp);
          if (!otpOk) return null;

          await connectDb();

          let user = await User.findOne({ phone });
          if (!user) {
            const safeRole: UserRole = role === "pharmacy" ? "pharmacy" : "patient";
            user = await User.create({
              phone,
              name: name?.trim() || `User ${phone.slice(-4)}`,
              role: safeRole,
              phoneVerifiedAt: new Date(),
            });
          } else {
            let dirty = false;
            if (name && (!user.name || user.name.startsWith("User "))) {
              user.name = name.trim();
              dirty = true;
            }
            if (!user.phoneVerifiedAt) {
              user.phoneVerifiedAt = new Date();
              dirty = true;
            }
            if (dirty) await user.save();
          }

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
