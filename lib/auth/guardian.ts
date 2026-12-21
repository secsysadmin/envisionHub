import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { recordAudit } from "@/lib/audit";
import { readSessionTokenHash, startSession } from "@/lib/auth/sessions";
import { getDatabase, inTransaction } from "@/lib/db";
import { sendAccessLink } from "@/lib/email/messages";
import { AppError } from "@/lib/errors";
import { isWithinRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { createToken, sha256 } from "@/lib/tokens";

const ACCESS_LINK_MINUTES = 30;
const MAX_LINKS_PER_EMAIL = 5;
const MAX_LINKS_PER_ADDRESS = 30;
const MAX_VERIFICATIONS_PER_ADDRESS = 60;
const RATE_WINDOW_MINUTES = 60;

export type Guardian = { id: string; email: string };

export async function requestAccessLink(
  email: string,
  clientAddress: string,
): Promise<void> {
  const isAddressAllowed = await isWithinRateLimit({
    scope: "access-link-address",
    identifier: clientAddress,
    limit: MAX_LINKS_PER_ADDRESS,
    windowMinutes: RATE_WINDOW_MINUTES,
  });
  if (!isAddressAllowed) throw tooManyRequests();
  const isEmailAllowed = await isWithinRateLimit({
    scope: "access-link-email",
    identifier: email,
    limit: MAX_LINKS_PER_EMAIL,
    windowMinutes: RATE_WINDOW_MINUTES,
  });
  if (!isEmailAllowed) throw tooManyRequests();

  const token = createToken();
  await getDatabase()`
    insert into access_tokens (token_hash, purpose, email, expires_at)
    values (${sha256(token)}, 'guardian_access', ${email},
      now() + make_interval(mins => ${ACCESS_LINK_MINUTES}))`;
  await sendAccessLink({ email, token, expiresInMinutes: ACCESS_LINK_MINUTES });
}

export async function redeemAccessLink(
  token: string,
  clientAddress: string,
): Promise<void> {
  const isAllowed = await isWithinRateLimit({
    scope: "access-verify-address",
    identifier: clientAddress,
    limit: MAX_VERIFICATIONS_PER_ADDRESS,
    windowMinutes: RATE_WINDOW_MINUTES,
  });
  if (!isAllowed) throw tooManyRequests();

  await inTransaction(async (tx) => {
    const [accessToken] = await tx<{ email: string }[]>`
      update access_tokens set used_at = now()
      where token_hash = ${sha256(token)} and purpose = 'guardian_access'
        and used_at is null and expires_at > now()
      returning email`;
    if (!accessToken) {
      throw new AppError({
        status: 410,
        code: "link_expired",
        message: "This link has expired or was already used. Request a new one to continue.",
      });
    }
    await tx`
      update access_tokens set used_at = now()
      where email = ${accessToken.email} and used_at is null`;
    const [guardian] = await tx<{ id: string }[]>`
      insert into guardians (email, email_verified_at)
      values (${accessToken.email}, now())
      on conflict (email) do update set email_verified_at = now()
      returning id`;
    await startSession(tx, "guardian", guardian.id);
    await recordAudit(tx, {
      actor: { type: "guardian", id: guardian.id },
      action: "guardian.signed_in",
    });
  });
}

export const getGuardian = cache(async (): Promise<Guardian | null> => {
  const tokenHash = await readSessionTokenHash("guardian");
  if (!tokenHash) return null;
  const [guardian] = await getDatabase()<Guardian[]>`
    select guardians.id, guardians.email from sessions
    join guardians on guardians.id = sessions.guardian_id
    where sessions.token_hash = ${tokenHash} and sessions.expires_at > now()`;
  return guardian ?? null;
});

export async function requireGuardianPage(): Promise<Guardian> {
  const guardian = await getGuardian();
  if (!guardian) redirect("/register?session=ended");
  return guardian;
}

export async function requireGuardianApi(): Promise<Guardian> {
  const guardian = await getGuardian();
  if (!guardian) {
    throw new AppError({
      status: 401,
      code: "signed_out",
      message: "Your session has ended. Request a new link to pick up where you left off.",
    });
  }
  return guardian;
}
