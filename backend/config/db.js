
import pg from "pg";
import dotenv from "dotenv";
import dns from "dns";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dns.setDefaultResultOrder("ipv4first");

// Track whether POSTGRESQL_URI was explicitly provided in shell before .env fallback loads
const preDotenvPostgresqlUri = process.env.POSTGRESQL_URI;
const preDotenvDatabaseUrl = process.env.DATABASE_URL;

// Load .env using an absolute path without overwriting pre-set shell environment variables
dotenv.config({ path: path.resolve(__dirname, "../.env"), quiet: true });

const { Pool } = pg;

const connectionString = process.env.POSTGRESQL_URI;
const postgresUriCameFromEnvFile =
  !preDotenvPostgresqlUri && Boolean(connectionString);

if (!connectionString) {
  throw new Error("❌ POSTGRESQL_URI is missing in .env file");
}

const REMOTE_CLOUD_HOST_PATTERN =
  /(supabase\.(?:co|com)|neon\.tech|rds\.amazonaws\.com|database\.azure\.com|cloudsql|render\.com|railway\.app|herokuapp\.com)/i;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function isTestExecutionContext(
  env = process.env,
  argv = process.argv,
  execArgv = process.execArgv
) {
  return Boolean(
    env.NODE_TEST_CONTEXT ||
      env.NODE_ENV === "test" ||
      execArgv.some((arg) => arg === "--test" || arg.startsWith("--test=")) ||
      argv.some((arg) => arg === "--test")
  );
}

export function assertSafeDbTargetForExecution({
  uri = process.env.POSTGRESQL_URI || connectionString || "",
  databaseUrl = process.env.DATABASE_URL ?? preDotenvDatabaseUrl ?? "",
  cameFromEnvFile = postgresUriCameFromEnvFile && uri === connectionString,
  env = process.env,
  argv = process.argv,
  execArgv = process.execArgv,
} = {}) {
  let host = "";
  try {
    host = new URL(uri).hostname;
  } catch {
    host = "";
  }

  if (databaseUrl && uri && databaseUrl.trim() !== uri.trim()) {
    throw new Error(
      `Refusing database access: DATABASE_URL differs from POSTGRESQL_URI${cameFromEnvFile ? " (backend/.env fallback)" : ""}. Set POSTGRESQL_URI explicitly instead of DATABASE_URL.`
    );
  }

  const isRemote =
    REMOTE_CLOUD_HOST_PATTERN.test(uri) ||
    (host !== "" && !LOOPBACK_HOSTS.has(host));

  if (
    isTestExecutionContext(env, argv, execArgv) &&
    isRemote &&
    env.ALLOW_REMOTE_TEST_DB !== "true"
  ) {
    throw new Error(
      `Refusing to execute tests against non-local PostgreSQL host '${host || "remote"}'${cameFromEnvFile ? " loaded from backend/.env" : ""}. Set POSTGRESQL_URI to your local test PostgreSQL instance (e.g. postgresql://postgres:...@127.0.0.1:5001/pragati_test).`
    );
  }
}

export function getPostgresUriMetadata() {
  return {
    postgresUriCameFromEnvFile,
    hasPreDotenvDatabaseUrl: Boolean(preDotenvDatabaseUrl),
  };
}

export function resolveDbSslConfig(uri, env = process.env) {
  let hostname = "";
  try {
    hostname = new URL(uri).hostname;
  } catch {
    hostname = "";
  }

  const isLoopback = LOOPBACK_HOSTS.has(hostname);
  if (isLoopback && env.DB_SSL !== "true") {
    return false;
  }

  const isManagedTlsHost =
    hostname.includes("supabase.co") ||
    hostname.includes("supabase.com") ||
    hostname.includes("neon.tech");

  const sslRequested =
    isManagedTlsHost ||
    env.NODE_ENV === "production" ||
    env.DB_SSL === "true" ||
    Boolean(env.DB_SSL_CA) ||
    Boolean(env.PGSSLROOTCERT);

  if (!sslRequested) {
    return false;
  }

  const caSource = env.DB_SSL_CA || env.PGSSLROOTCERT;
  if (caSource) {
    const caContent = caSource.includes("-----BEGIN")
      ? caSource.replace(/\\n/g, "\n")
      : fs.readFileSync(caSource, "utf8");
    return {
      rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
      ca: caContent,
    };
  }

  if (env.DB_SSL_REJECT_UNAUTHORIZED === "true") {
    return { rejectUnauthorized: true };
  }

  if (env.NODE_ENV === "production") {
    if (env.DB_SSL_REJECT_UNAUTHORIZED === "false") {
      console.warn(
        "[DB TLS] WARNING: DB_SSL_REJECT_UNAUTHORIZED=false disables PostgreSQL TLS certificate verification in production."
      );
      return { rejectUnauthorized: false };
    }
    return { rejectUnauthorized: true };
  }

  // Non-production cloud connection fallback when no explicit CA bundle is supplied
  return { rejectUnauthorized: false };
}

export const pool = new Pool({
  connectionString,
  max: process.env.DB_POOL_MAX
    ? Number.parseInt(process.env.DB_POOL_MAX, 10)
    : process.env.PG_POOL_SIZE
      ? Number.parseInt(process.env.PG_POOL_SIZE, 10)
      : 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: Number.parseInt(
    process.env.DB_CONNECTION_TIMEOUT || "15000",
    10
  ),
  ssl: resolveDbSslConfig(connectionString, process.env),
});

const rawPoolQuery = pool.query.bind(pool);
const rawPoolConnect = pool.connect.bind(pool);

pool.query = (...args) => {
  assertSafeDbTargetForExecution();
  return rawPoolQuery(...args);
};

pool.connect = (...args) => {
  assertSafeDbTargetForExecution();
  return rawPoolConnect(...args);
};

pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client:", err.message);
});

export const connectDB = async () => {
  let client;

  try {
    console.log("🔄 Connecting to PostgreSQL...");

    client = await pool.connect();

    await client.query("SELECT NOW()");

    console.log("✅ PostgreSQL connected successfully");
  } catch (error) {
    throw error;
  } finally {
    if (client) {
      client.release();
    }
  }
};

export default connectDB;
