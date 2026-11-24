import pg from "pg";
import dotenv from "dotenv";
import dns from "dns";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dns.setDefaultResultOrder("ipv4first");
// Use absolute path so .env is found regardless of the working directory
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const { Pool } = pg;

const connectionString = process.env.POSTGRESQL_URI;

if (!connectionString) {
  throw new Error("❌ POSTGRESQL_URI is missing in .env file");
}

export const pool = new Pool({
  connectionString,
  max: process.env.DB_POOL_MAX
    ? Number.parseInt(process.env.DB_POOL_MAX, 10)
    : (process.env.PG_POOL_SIZE ? Number.parseInt(process.env.PG_POOL_SIZE, 10) : 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: Number.parseInt(process.env.DB_CONNECTION_TIMEOUT || "15000", 10),
  ssl:
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("neon.tech") ||
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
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
