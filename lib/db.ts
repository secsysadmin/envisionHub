import "server-only";
import postgres from "postgres";
import { getConfig } from "@/lib/config";

const MAX_CONNECTIONS = 5;
const UNIQUE_VIOLATION = "23505";

export type Sql = postgres.Sql;
export type Transaction = postgres.TransactionSql;
export type Queryable = Sql | Transaction;

const globalForDatabase = globalThis as typeof globalThis & {
  envisionDatabase?: Sql;
};

export function getDatabase(): Sql {
  globalForDatabase.envisionDatabase ??= postgres(getConfig().databaseUrl, {
    max: MAX_CONNECTIONS,
    transform: {
      column: { from: postgres.toCamel, to: postgres.fromCamel },
      undefined: null,
    },
    onnotice: () => undefined,
  });
  return globalForDatabase.envisionDatabase;
}

export async function inTransaction<Result>(
  work: (tx: Transaction) => Promise<Result>,
): Promise<Result> {
  let result: { value: Result } | undefined;
  await getDatabase().begin(async (tx) => {
    result = { value: await work(tx) };
  });
  if (!result) throw new Error("Transaction finished without a result");
  return result.value;
}

export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return (
    error instanceof postgres.PostgresError &&
    error.code === UNIQUE_VIOLATION &&
    error.constraint_name === constraint
  );
}
