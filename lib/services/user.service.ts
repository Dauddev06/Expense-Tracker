import bcrypt from "bcryptjs";
import { getDataSource, getRepo } from "@/lib/db/data-source";
import type { User } from "@/lib/db/entities/Users";

// A "public" user = what is safe to send to the browser (no password hash!)
export type PublicUser = { id: string; name: string; email: string };

function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email };
}

export class EmailTakenError extends Error {
  constructor() {
    super("An account with this email already exists");
  }
}

// Too many wrong passwords for this email in a short time
export class LoginRateLimitedError extends Error {
  constructor() {
    super("Too many failed logins. Try again in a few minutes.");
  }
}

// Postgres' error code for "this value must be unique and already exists"
const UNIQUE_VIOLATION = "23505";

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const repo = await getRepo("User");
  const email = input.email.trim().toLowerCase();

  const existing = await repo.findOne({ where: { email } });
  if (existing) throw new EmailTakenError();

  // 10 = "salt rounds" (cost factor). Each +1 doubles the hashing time.
  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = repo.create({ name: input.name.trim(), email, passwordHash });
  try {
    const saved = await repo.save(user);
    return toPublicUser(saved);
  } catch (err) {
    // Two sign-ups with the same email at the same moment both pass the
    // check above; the database's unique rule stops the second one.
    if ((err as { code?: string }).code === UNIQUE_VIOLATION) throw new EmailTakenError();
    throw err;
  }
}

// ---------- Login rate limiting ----------
// After MAX_FAILURES wrong passwords for one email within WINDOW_MINUTES,
// logins for that email are refused until the window has passed.
// Counted per email (not per IP), so changing IP doesn't help a guesser.
const MAX_FAILURES = 5;
const WINDOW_MINUTES = 15;

async function isLoginBlocked(key: string): Promise<boolean> {
  const ds = await getDataSource();
  const rows: { blocked: boolean }[] = await ds.query(
    `SELECT failures >= $2 AND "windowStart" > now() - make_interval(mins => $3) AS blocked
       FROM login_attempts WHERE key = $1`,
    [key, MAX_FAILURES, WINDOW_MINUTES],
  );
  return rows[0]?.blocked === true;
}

// One more failure; a window that has passed starts again at 1.
async function recordLoginFailure(key: string): Promise<void> {
  const ds = await getDataSource();
  await ds.query(
    `INSERT INTO login_attempts (key, failures, "windowStart") VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       failures = CASE WHEN login_attempts."windowStart" <= now() - make_interval(mins => $2)
                       THEN 1 ELSE login_attempts.failures + 1 END,
       "windowStart" = CASE WHEN login_attempts."windowStart" <= now() - make_interval(mins => $2)
                       THEN now() ELSE login_attempts."windowStart" END`,
    [key, WINDOW_MINUTES],
  );
}

async function clearLoginFailures(key: string): Promise<void> {
  const ds = await getDataSource();
  await ds.query(`DELETE FROM login_attempts WHERE key = $1`, [key]);
}

// Compared against when the email doesn't exist, so a wrong email takes as
// long to answer as a wrong password (otherwise the timing would tell an
// attacker which emails have an account). Matches no real password.
const DUMMY_HASH = "$2b$10$gxgVL5DagDSuCWA1fNDNKO39/uiaF5wMbOoSiD.XNW8ycJpFypM1O";

// Returns the user if email+password are correct, otherwise null.
// Throws LoginRateLimitedError after too many failures for this email.
export async function verifyCredentials(
  email: string,
  password: string,
): Promise<PublicUser | null> {
  const key = email.trim().toLowerCase();
  if (await isLoginBlocked(key)) throw new LoginRateLimitedError();

  const repo = await getRepo("User");
  // passwordHash has select:false, so we must ask for it explicitly here.
  const user = await repo
    .createQueryBuilder("user")
    .addSelect("user.passwordHash")
    .where("user.email = :email", { email: key })
    .getOne();

  const isValid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !isValid) {
    await recordLoginFailure(key);
    return null;
  }
  await clearLoginFailures(key);
  return toPublicUser(user);
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const repo = await getRepo("User");
  const user = await repo.findOne({ where: { id } });
  return user ? toPublicUser(user) : null;
}
