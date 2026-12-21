import "server-only";
import { getDatabase } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { sha256 } from "@/lib/tokens";

type RateLimit = {
  scope: string;
  identifier: string;
  limit: number;
  windowMinutes: number;
};

export async function isWithinRateLimit({
  scope,
  identifier,
  limit,
  windowMinutes,
}: RateLimit): Promise<boolean> {
  const sql = getDatabase();
  const bucket = `${scope}:${sha256(identifier)}`;
  const [row] = await sql<{ hits: number }[]>`
    insert into rate_limits (bucket, window_started_at, hits)
    values (${bucket}, now(), 1)
    on conflict (bucket) do update set
      hits = case
        when rate_limits.window_started_at < now() - make_interval(mins => ${windowMinutes})
        then 1 else rate_limits.hits + 1 end,
      window_started_at = case
        when rate_limits.window_started_at < now() - make_interval(mins => ${windowMinutes})
        then now() else rate_limits.window_started_at end
    returning hits`;
  return row.hits <= limit;
}

export function tooManyRequests(): AppError {
  return new AppError({
    status: 429,
    code: "too_many_requests",
    message: "Too many attempts. Wait a few minutes, then try again.",
  });
}
