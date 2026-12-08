import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq, or, ilike } from "drizzle-orm";
import { db, ensureDbReady } from "~db/index";
import { users } from "~db/schema";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;

        await ensureDbReady();

        const input = (credentials.username as string).trim();
        const pwd = (credentials.password as string).trim();

        const [user] = await db
          .select()
          .from(users)
          .where(
            or(
              ilike(users.username, input),
              ilike(users.email, input)
            )
          )
          .limit(1);

        console.log(`[AUTH] Login attempt for: "${input}", found user:`, user?.username, "active:", user?.isActive);

        if (!user || !user.isActive) {
          console.warn(`[AUTH] User not found or inactive for: "${input}"`);
          return null;
        }

        const isValid = await bcrypt.compare(
          pwd,
          user.passwordHash
        );

        console.log(`[AUTH] Password match for user "${user.username}": ${isValid}`);

        if (!isValid) return null;

        // FIX: Wrap the update in a try/catch so it doesn't crash the login if the DB query fails
        try {
          await db
            .update(users)
            .set({ lastLoginAt: new Date() })
            .where(eq(users.id, user.id));
        } catch (dbError) {
          console.error("Failed to update lastLoginAt:", dbError);
          // We log the error but allow the login to proceed
        }

        return {
          id: user.id,
          name: user.fullName,
          email: user.email,
          username: user.username,
          role: user.role,
          branchId: user.branchId!,
          mustChangePassword: user.mustChangePassword,
        };
      },
    }),
  ],
});