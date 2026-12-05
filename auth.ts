// NextAuth (Auth.js v5) setup. We answer a few questions here, and NextAuth
// gives us 4 tools back:
//   handlers -> its own login/logout URLs (connected in app/api/auth/[...nextauth]/route.ts)
//   auth     -> "who is logged in?" on the server (used by lib/session.ts and proxy.ts)
//   signIn / signOut -> server versions (our forms use the ones in next-auth/react)
//
// ACCESS + REFRESH TOKENS
// The login cookie (a sealed JWT) is only trusted for 15 minutes at a time
// (accessExpiresAt). It also carries a refresh token, valid for 30 hours and
// stored (hashed) in the database. When the 15 minutes are up, the refresh
// token is swapped for a new one ("rotation", see refresh-token.service.ts)
// and the cookie is trusted for another 15 minutes. Logging out, an expired
// refresh token, or a stolen-and-reused one all end the login.
//
// Rotation needs to WRITE the cookie, which Server Components can't do. So it
// happens in proxy.ts, which runs before every page and API request. When
// auth() is called from a Server Component it only checks the refresh token
// (no rotation): see `canRotate` below.
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";
import { LoginRateLimitedError, verifyCredentials } from "@/lib/services/user.service";
import {
  ACCESS_TTL_SECONDS,
  REFRESH_TTL_SECONDS,
  issueRefreshToken,
  redeemRefreshToken,
  revokeRefreshFamily,
} from "@/lib/services/refresh-token.service";

// What we keep in the JWT besides NextAuth's own fields
type TokenFields = {
  refreshToken?: string; // the raw refresh token
  accessExpiresAt?: number; // ms since 1970
  refreshExpiresAt?: number; // ms since 1970
};

// The login form tells the user "too many attempts" when it sees this code
class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}

// NextAuth calls this with the request when it runs in proxy.ts or in its
// own /api/auth routes (both can write cookies), and with nothing when it
// runs inside a Server Component (auth() with no arguments).
export const { handlers, auth, signIn, signOut } = NextAuth((request) => {
  const canRotate = request !== undefined;

  return {
    // "jwt" = the login lives INSIDE the cookie, sealed with AUTH_SECRET.
    // The cookie lasts as long as a refresh token can (30 hours); the jwt
    // callback below decides whether it is still good.
    session: { strategy: "jwt", maxAge: REFRESH_TTL_SECONDS },

    // When NextAuth needs a login page, use OUR /login, not its built-in one.
    pages: { signIn: "/login" },

    providers: [
      // Email + password, checked against our own users table.
      Credentials({
        // The fields our login form sends.
        credentials: { email: {}, password: {} },

        // Return the user -> logged in. Return null -> "wrong email or password".
        async authorize(credentials) {
          // Never trust the browser: check the types ourselves.
          const email = typeof credentials?.email === "string" ? credentials.email : "";
          const password = typeof credentials?.password === "string" ? credentials.password : "";
          if (!email || !password) return null;

          try {
            return await verifyCredentials(email, password); // { id, name, email } or null
          } catch (err) {
            if (err instanceof LoginRateLimitedError) throw new TooManyAttempts();
            throw err;
          }
        },
      }),
    ],

    callbacks: {
      // Runs whenever the login cookie is read. Returning null logs out.
      async jwt({ token, user }) {
        const t = token as JWT & TokenFields;
        const now = Date.now();

        // Just logged in: start a new refresh-token family
        if (user?.id) {
          const issued = await issueRefreshToken(user.id);
          t.refreshToken = issued.raw;
          t.refreshExpiresAt = issued.expiresAt;
          t.accessExpiresAt = now + ACCESS_TTL_SECONDS * 1000;
          return t;
        }

        // A cookie from before refresh tokens existed: log in again
        if (!t.refreshToken || !t.accessExpiresAt || !t.refreshExpiresAt) return null;
        if (now >= t.refreshExpiresAt) return null;
        if (now < t.accessExpiresAt) return t; // the usual case: no database

        const result = await redeemRefreshToken(t.refreshToken, canRotate);
        if (result.status === "invalid") return null;
        if (result.status === "rotated") {
          t.refreshToken = result.token.raw;
          t.refreshExpiresAt = result.token.expiresAt;
          t.accessExpiresAt = now + ACCESS_TTL_SECONDS * 1000;
        }
        return t;
      },

      // At login NextAuth stores the user's id in the token as `sub`, but leaves
      // it out of the session that auth() returns. Our services need the id
      // (listSpendings(user.id)...), so copy it across.
      session({ session, token }) {
        if (token.sub && session.user) session.user.id = token.sub;
        return session;
      },
    },

    events: {
      // Logout: the refresh token (and its whole family) stops working,
      // so a copy of the cookie can't be used any more either.
      async signOut(message) {
        const token = "token" in message ? (message.token as (JWT & TokenFields) | null) : null;
        if (token?.refreshToken) await revokeRefreshFamily(token.refreshToken);
      },
    },
  };
});
