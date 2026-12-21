import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import type { Provider } from "next-auth/providers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";

declare module "next-auth" {
  interface Session {
    user: { id: string; isAdmin: boolean } & DefaultSession["user"];
  }
}

export const ALLOWED_DOMAIN = (process.env.ALLOWED_EMAIL_DOMAIN ?? "smartive.ch").toLowerCase();

/** Dev-Login ohne Google – nur lokal, nie in Produktion. */
export const devLoginEnabled =
  process.env.NODE_ENV !== "production" && process.env.AUTH_DEV_LOGIN === "true";

export function isAdminEmail(email?: string | null) {
  if (!email) return false;
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** Wer «bezahlt» abhaken darf. Kommagetrennt, Standard: thomas@smartive.ch. */
export function canMarkPaid(email?: string | null) {
  if (!email) return false;
  const list = (process.env.PAYMENT_EMAILS || "thomas@smartive.ch")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

function emailAllowed(email?: string | null) {
  return !!email && email.toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`);
}

const providers: Provider[] = [
  Google({
    // hd zeigt bei Google nur Konten dieser Domain an; geprüft wird zusätzlich im signIn-Callback.
    authorization: { params: { hd: ALLOWED_DOMAIN, prompt: "select_account" } },
  }),
];

if (devLoginEnabled) {
  providers.push(
    Credentials({
      id: "dev",
      name: "Dev-Login",
      credentials: { name: {}, email: {} },
      authorize: (c) => {
        const email = String(c?.email ?? "").trim().toLowerCase();
        const name = String(c?.name ?? "").trim() || email.split("@")[0];
        if (!emailAllowed(email)) return null;
        return { id: email, email, name };
      },
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 90 },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    signIn({ account, profile, user }) {
      if (account?.provider === "google") {
        return !!profile?.email_verified && emailAllowed(profile.email);
      }
      return emailAllowed(user.email);
    },
    async jwt({ token, user }) {
      // Nur beim Login: Person in der DB registrieren / aktualisieren.
      if (user?.email) {
        const email = user.email.toLowerCase();
        const name = user.name?.trim() || email.split("@")[0];
        const [row] = await db
          .insert(users)
          .values({ email, name, image: user.image ?? null })
          .onConflictDoUpdate({
            target: users.email,
            set: { name, image: user.image ?? null, lastLoginAt: new Date() },
          })
          .returning({ id: users.id });
        token.uid = row.id;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.isAdmin = isAdminEmail(session.user.email);
      return session;
    },
  },
});

/** Für Server Components / Actions: eingeloggte Person oder Redirect auf /login. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Eingeloggte Person – aber nur, wenn sie auch in der DB existiert.
 * Ein altes Cookie (z.B. nach DB-Reset) zählt als abgemeldet.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, id));
  return row ? session.user : null;
});

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return user;
}
