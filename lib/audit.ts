import "server-only";
import type { Queryable } from "@/lib/db";

export type Actor =
  | { type: "guardian"; id: string }
  | { type: "staff"; id: string }
  | { type: "system" };

type AuditEntry = {
  actor: Actor;
  action: string;
  registrationId?: string;
  metadata?: Record<string, string | number | boolean>;
};

export async function recordAudit(
  sql: Queryable,
  { actor, action, registrationId, metadata = {} }: AuditEntry,
): Promise<void> {
  await sql`
    insert into audit_events (actor_type, actor_id, registration_id, action, metadata)
    values (
      ${actor.type},
      ${actor.type === "system" ? null : actor.id},
      ${registrationId ?? null},
      ${action},
      ${sql.json(metadata)}
    )`;
}
