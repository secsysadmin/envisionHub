import "server-only";
import { cookies } from "next/headers";
import { getConfig } from "@/lib/config";
import { getDatabase, type Queryable } from "@/lib/db";
import { createToken, sha256 } from "@/lib/tokens";

export type SessionKind = "guardian" | "staff";

const SESSION_HOURS: Record<SessionKind, number> = { guardian: 12, staff: 8 };

function getCookieName(kind: SessionKind): string {
  const prefix = getConfig().isDemo ? "" : "__Host-";
  return `${prefix}envision_${kind}`;
}

export async function startSession(
  sql: Queryable,
  kind: SessionKind,
  ownerId: string,
): Promise<void> {
  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_HOURS[kind] * 60 * 60 * 1000);
  await sql`
    insert into sessions (token_hash, guardian_id, staff_member_id, expires_at)
    values (
      ${sha256(token)},
      ${kind === "guardian" ? ownerId : null},
      ${kind === "staff" ? ownerId : null},
      ${expiresAt}
    )`;
  const cookieStore = await cookies();
  cookieStore.set(getCookieName(kind), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: !getConfig().isDemo,
    path: "/",
    expires: expiresAt,
  });
}

export async function readSessionTokenHash(
  kind: SessionKind,
): Promise<string | null> {
  const token = (await cookies()).get(getCookieName(kind))?.value;
  return token ? sha256(token) : null;
}

export async function endSession(kind: SessionKind): Promise<void> {
  const tokenHash = await readSessionTokenHash(kind);
  if (tokenHash) {
    await getDatabase()`delete from sessions where token_hash = ${tokenHash}`;
  }
  (await cookies()).delete({ name: getCookieName(kind), path: "/", secure: !getConfig().isDemo });
}
