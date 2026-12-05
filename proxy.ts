// Runs before every app page and API request (Next.js 16 calls middleware
// "proxy"; it runs on Node.js, so it can use the database).
//
// Its one job: keep the login fresh. auth() reads the login cookie; when the
// 15-minute access window is over it rotates the refresh token (auth.ts) and
// NextAuth writes the new cookie onto this response. Server Components can't
// write cookies, which is why this has to happen here.
//
// It never blocks a request: pages still decide for themselves
// (getCurrentUser() -> redirect to /login), exactly as before.
import type { NextFetchEvent, NextRequest } from "next/server";
import { auth } from "@/auth";

// auth(handler) runs NextAuth on the request (reading, and if needed
// refreshing, the login cookie) and then our handler, which lets it through.
const withLogin = auth(() => undefined);

// Next.js needs a plain function named `proxy` here (it reads this file
// before running it), so the line above is wrapped in one.
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  // Because auth.ts passes NextAuth a FUNCTION (to know whether a request is
  // there), NextAuth hands the handler back inside a Promise: await it first.
  const handler = await withLogin;
  return handler(request, event as never);
}

export const config = {
  // Everything except: Next's own files, files with an extension (icons,
  // images, sw.js), NextAuth's routes, the login/register pages and the
  // landing page ("/", excluded because the pattern needs at least 1 character).
  matcher: ["/((?!_next/static|_next/image|api/auth|login|register|.*\\..*).+)"],
};
