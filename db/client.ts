import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DbType = ReturnType<typeof drizzlePg<typeof schema>>;

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl || !/^postgres(?:ql)?:\/\//i.test(databaseUrl)) {
  throw new Error("DATABASE_URL must be a PostgreSQL connection string");
}

const globalForDb = globalThis as unknown as {
  db?: DbType;
  pool?: Pool;
};

export const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

export const db: DbType = globalForDb.db ?? drizzlePg(pool, { schema });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pool = pool;
  globalForDb.db = db;
}

export type DB = DbType;
export { schema };