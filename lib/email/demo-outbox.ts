import "server-only";
import { getDatabase } from "@/lib/db";

const MAX_MESSAGES = 20;

type DemoMessage = {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  actionPath: string | null;
  createdAt: Date;
};

export async function listDemoOutbox(): Promise<DemoMessage[]> {
  return getDatabase()<DemoMessage[]>`
    select id, recipient, subject, body, action_path, created_at
    from demo_outbox order by id desc limit ${MAX_MESSAGES}`;
}
