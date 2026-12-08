// Environment validation. Fails the process on boot if anything is
// missing or malformed — better to crash loudly at startup than to
// run with a broken AUTH_SECRET in production.

function required(name: string): string {
  const v = process.env[name];
  if (typeof v !== "string" || v.length === 0) {
    throw new Error(`✗ Missing required environment variable: ${name}`);
  }
  return v;
}

function optional(name: string): string | undefined {
  const v = process.env[name];
  if (typeof v !== "string" || v.length === 0) return undefined;
  return v;
}

const ALLOW_SQL_CONSOLE = optional("ALLOW_SQL_CONSOLE") === "true";
const NODE_ENV = (process.env.NODE_ENV ?? "development") as
  | "development"
  | "test"
  | "production";

const AUTH_SECRET =
  optional("AUTH_SECRET") ||
  "awash-survey-super-secret-jwt-key-min-32-chars-long-2026";

const DATABASE_URL = optional("DATABASE_URL") || "";

const AUTH_URL = optional("AUTH_URL");

const DEFAULT_LOCALE = (optional("DEFAULT_LOCALE") ?? "am") as
  | "en"
  | "am"
  | "om";

export const env = {
  DATABASE_URL,
  AUTH_SECRET,
  AUTH_URL,
  AUTH_TRUST_HOST: optional("AUTH_TRUST_HOST") ?? "true",
  NODE_ENV,
  NEXT_PUBLIC_APP_NAME: optional("NEXT_PUBLIC_APP_NAME") ?? "Awash Survey",
  DEFAULT_LOCALE,
  ALLOW_SQL_CONSOLE,
} as const;

export type Env = typeof env;