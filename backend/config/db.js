
import pg from "pg";
import dotenv from "dotenv";
import dns from "dns";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dns.setDefaultResultOrder("ipv4first");

// Load .env using an absolute path without overwriting pre-set shell environment variables
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { Pool } = pg;

const connectionString = process.env.POSTGRESQL_URI;

if (!connectionString) {
  throw new Error("❌ POSTGRESQL_URI is missing in .env file");
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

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
