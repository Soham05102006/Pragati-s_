const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function parseHostFromConnectionString(connectionString) {
  if (!connectionString || typeof connectionString !== "string") return "";
  try {
    const parsed = new URL(connectionString);
    return String(parsed.hostname || "").toLowerCase();
  } catch {
    return "";
  }
}

export function isDemoSeedAllowed(env = process.env) {
  return env.NODE_ENV !== "production" && env.ALLOW_DEV_DEMO_SEEDS === "true";
}

export function assertSafeDemoSeedExecution(
  scriptName = "demo-seed",
  { connectionString = process.env.POSTGRESQL_URI || process.env.DATABASE_URL || "", env = process.env } = {}
) {
  if (env.NODE_ENV === "production") {
    throw new Error(`[SEED BLOCKED] ${scriptName} cannot execute when NODE_ENV=production.`);
  }

  if (env.ALLOW_DEV_DEMO_SEEDS !== "true") {
    throw new Error(
      `[SEED BLOCKED] ${scriptName} requires ALLOW_DEV_DEMO_SEEDS=true to prevent accidental demo seeding.`
    );
  }

  const host = parseHostFromConnectionString(connectionString);
  if (host && !LOCAL_HOSTS.has(host) && env.ALLOW_REMOTE_DEMO_SEED !== "true") {
    throw new Error(
      `[SEED BLOCKED] ${scriptName} refuses remote host "${host}" unless ALLOW_REMOTE_DEMO_SEED=true is explicitly set.`
    );
  }
}
