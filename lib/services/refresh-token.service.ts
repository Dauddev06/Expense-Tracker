// Refresh tokens: they keep you logged in for up to 30 hours of inactivity
// while the login cookie itself (the "access token") is only trusted for 15
// minutes at a time. See auth.ts for how the two fit together.
//
// - Only a SHA-256 hash of each token is stored.
// - Every login starts a FAMILY. Each refresh replaces the token with a new
//   one in the same family ("rotation") and marks the old one revoked.
// - An old, already-replaced token used again means it may have been copied
//   by someone else: the whole family is revoked, which logs out everyone
//   holding a token from it (the thief AND the real user, who logs in again).
// - Except within GRACE_SECONDS of the rotation: a page sends several requests
//   at once, and the ones that left before the new cookie arrived still carry
//   the old token. They are let through instead of being taken for a thief.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { EntityManager } from "typeorm";
import { getDataSource } from "@/lib/db/data-source";
import type { RefreshToken } from "@/lib/db/entities/RefreshToken";

export const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TTL_SECONDS = 30 * 60 * 60; // 30 hours
const GRACE_SECONDS = 30;

export type IssuedToken = {
  raw: string; // goes into the (sealed) login cookie, never into the database
  expiresAt: number; // ms since 1970
};

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

async function insertToken(
  m: EntityManager,
  userId: string,
  familyId: string,
): Promise<IssuedToken & { id: string }> {
  const raw = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + REFRESH_TTL_SECONDS * 1000;
  const repo = m.getRepository<RefreshToken>("RefreshToken");
  const result = await repo.insert({
    userId,
    familyId,
    tokenHash: hashToken(raw),
    expiresAt: new Date(expiresAt),
    revokedAt: null,
    replacedById: null,
  });
  return { raw, expiresAt, id: result.identifiers[0].id as string };
}

// At login: a new family with its first token.
export async function issueRefreshToken(userId: string): Promise<IssuedToken> {
  const ds = await getDataSource();
  // Tidy up: this user's tokens that expired more than a day ago
  await ds.query(
    `DELETE FROM refresh_tokens WHERE "userId" = $1 AND "expiresAt" < now() - interval '1 day'`,
    [userId],
  );
  const { raw, expiresAt } = await insertToken(ds.manager, userId, randomUUID());
  return { raw, expiresAt };
}

export type RefreshResult =
  | { status: "rotated"; token: IssuedToken } // use this new token from now on
  | { status: "valid" } // still fine, nothing changed (couldn't rotate here)
  | { status: "invalid" }; // log out

// Checks a refresh token and, when `rotate` is true, replaces it.
// `rotate` must only be true where the new token can be saved into the
// cookie (the proxy and NextAuth's own routes). Server Components can't write
// cookies: rotating there would throw the new token away and leave the
// browser holding a revoked one.
export async function redeemRefreshToken(raw: string, rotate: boolean): Promise<RefreshResult> {
  const ds = await getDataSource();
  return ds.transaction(async (m) => {
    // FOR UPDATE locks the row: if two requests refresh the same token at
    // the same moment, the second waits and then sees it already rotated.
    const rows: (RefreshToken & { graceOver: boolean; expired: boolean })[] = await m.query(
      `SELECT *, "expiresAt" <= now() AS expired,
              ("revokedAt" IS NOT NULL AND "revokedAt" <= now() - make_interval(secs => $2)) AS "graceOver"
         FROM refresh_tokens WHERE "tokenHash" = $1 FOR UPDATE`,
      [hashToken(raw), GRACE_SECONDS],
    );
    const row = rows[0];
    if (!row) return { status: "invalid" };

    if (!row.revokedAt) {
      if (row.expired) return { status: "invalid" };
      if (!rotate) return { status: "valid" };
      const next = await insertToken(m, row.userId, row.familyId);
      await m.query(
        `UPDATE refresh_tokens SET "revokedAt" = now(), "replacedById" = $2 WHERE id = $1`,
        [row.id, next.id],
      );
      return { status: "rotated", token: { raw: next.raw, expiresAt: next.expiresAt } };
    }

    // Already revoked. Replaced moments ago by a rotation, and the family is
    // still alive (not logged out, not revoked for theft)? A request that
    // overlapped the rotation: let it through.
    if (row.replacedById && !row.graceOver) {
      const alive: unknown[] = await m.query(
        `SELECT 1 FROM refresh_tokens
          WHERE "familyId" = $1 AND "revokedAt" IS NULL AND "expiresAt" > now() LIMIT 1`,
        [row.familyId],
      );
      if (alive.length === 0) return { status: "invalid" };
      if (!rotate) return { status: "valid" };
      // This response WILL set a cookie, and the browser keeps whichever cookie
      // arrives last. Sending back the old token would leave the browser
      // holding a revoked token (= a theft alarm 30 s later), and the raw new
      // token can't be recovered from its hash. So this request gets its own
      // fresh token in the same family; both stay valid until used or expired.
      const sibling = await insertToken(m, row.userId, row.familyId);
      return { status: "rotated", token: { raw: sibling.raw, expiresAt: sibling.expiresAt } };
    }

    // A revoked token used again outside the grace window: possible theft.
    await m.query(
      `UPDATE refresh_tokens SET "revokedAt" = now() WHERE "familyId" = $1 AND "revokedAt" IS NULL`,
      [row.familyId],
    );
    return { status: "invalid" };
  });
}

// Logout: every token of this login stops working.
export async function revokeRefreshFamily(raw: string): Promise<void> {
  const ds = await getDataSource();
  await ds.query(
    `UPDATE refresh_tokens SET "revokedAt" = now()
      WHERE "revokedAt" IS NULL
        AND "familyId" = (SELECT "familyId" FROM refresh_tokens WHERE "tokenHash" = $1)`,
    [hashToken(raw)],
  );
}
