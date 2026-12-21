import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { isLoopbackUrl } from "@/lib/config";
import { connectForScript } from "./database";

const MIGRATIONS_DIRECTORY = path.join(process.cwd(), "db", "migrations");
const MIGRATION_LOCK_ID = 727_001;
const REMOTE_FLAG = "--confirm-remote";

async function migrate(): Promise<void> {
  const isRemote = !isLoopbackUrl(process.env.DATABASE_URL ?? "");
  if (isRemote && !process.argv.includes(REMOTE_FLAG)) {
    throw new Error(
      `DATABASE_URL is not a local database. Remote migrations need approval and ${REMOTE_FLAG}.`,
    );
  }
  const sql = connectForScript();
  try {
    const files = (await readdir(MIGRATIONS_DIRECTORY))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(${MIGRATION_LOCK_ID})`;
      await tx`
        create table if not exists schema_migrations (
          name text primary key, applied_at timestamptz not null default now()
        )`;
      const applied = await tx<{ name: string }[]>`select name from schema_migrations`;
      const appliedNames = new Set(applied.map(({ name }) => name));
      for (const file of files.filter((name) => !appliedNames.has(name))) {
        await tx.unsafe(await readFile(path.join(MIGRATIONS_DIRECTORY, file), "utf8"));
        await tx`insert into schema_migrations (name) values (${file})`;
        console.log(`Applied ${file}`);
      }
    });
    console.log("Database schema is up to date.");
  } finally {
    await sql.end();
  }
}

migrate().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Migration failed");
  process.exitCode = 1;
});
