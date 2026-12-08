import fs from "node:fs";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import * as schema from "./schema";
import { initPgliteDb } from "./init";

const globalForDb = globalThis as unknown as {
  db?: any;
  pool?: any;
  pglite?: PGlite;
  initPromise?: Promise<void>;
};

const databaseUrl = process.env.DATABASE_URL?.trim();
const useRealPostgres =
  databaseUrl &&
  databaseUrl.startsWith("postgres") &&
  !databaseUrl.includes("localhost") &&
  !databaseUrl.includes("127.0.0.1");

let dbInstance: any;
let poolInstance: any;

if (useRealPostgres) {
  try {
    poolInstance =
      globalForDb.pool ??
      new Pool({
        connectionString: databaseUrl,
        max: 10,
        idleTimeoutMillis: 30_000,
      });

    if (process.env.NODE_ENV !== "production") globalForDb.pool = poolInstance;
    dbInstance = drizzlePg(poolInstance, { schema });
  } catch (err) {
    console.warn("[DB] Failed to initialize Postgres Pool, falling back to PGlite:", err);
  }
}

if (!dbInstance) {
  // Use embedded PGlite
  if (!globalForDb.pglite) {
    const dataDir = path.join(process.cwd(), ".data", "pglite");
    try {
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
      if (
        fs.existsSync(dataDir) &&
        !fs.existsSync(path.join(dataDir, "global", "pg_control"))
      ) {
        fs.rmSync(dataDir, { recursive: true, force: true });
      }
    } catch {
      // Ignore
    }

    const pglite = new PGlite(dataDir);
    globalForDb.pglite = pglite;
    globalForDb.initPromise = initPgliteDb(pglite).catch((err) => {
      console.error("[DB Init Failed]", err);
    });
  }

  const pglite = globalForDb.pglite;
  dbInstance = globalForDb.db ?? drizzlePglite(pglite, { schema });
  if (process.env.NODE_ENV !== "production") globalForDb.db = dbInstance;

  poolInstance = {
    query: (text: string, params?: any[]) => pglite.query(text, params),
    connect: async () => ({
      query: (text: string, params?: any[]) => pglite.query(text, params),
      release: () => {},
    }),
    end: async () => {},
  };
}

export async function ensureDbReady(): Promise<void> {
  if (globalForDb.initPromise) {
    await globalForDb.initPromise;
  }
}

type DbType = ReturnType<typeof drizzlePg<typeof schema>>;
export const db = dbInstance as DbType;
export const pool = poolInstance;
export type DB = DbType;
export { schema };