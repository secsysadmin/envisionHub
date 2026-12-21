import postgres from "postgres";
import { isLoopbackUrl } from "@/lib/config";

export function connectForScript(): postgres.Sql {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("Set DATABASE_URL first. See .env.example.");
  return postgres(databaseUrl, { max: 1, onnotice: () => undefined });
}

export function assertDemoEnvironment(): void {
  const isLocal = isLoopbackUrl(process.env.DATABASE_URL ?? "");
  if (process.env.ENVISION_DEMO_MODE !== "true" || !isLocal) {
    throw new Error(
      "This script only runs with ENVISION_DEMO_MODE=true and a loopback DATABASE_URL.",
    );
  }
}
