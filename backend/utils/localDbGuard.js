const REMOTE_CLOUD_PATTERN =
  /(supabase\.(?:co|com)|neon\.tech|rds\.amazonaws\.com|database\.azure\.com|cloudsql|render\.com|railway\.app|herokuapp\.com)/i;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

/**
 * Verifies that a connected PostgreSQL client/pool strictly points to the expected
 * local database target before any Phase 1 migration or mutating test runs.
 * Never logs credentials or full connection URIs.
 */
export async function verifyLocalPgTarget(
  queryRunner,
  {
    expectedDatabase = "pragati_test",
    expectedHost = "127.0.0.1",
    expectedPort = 5001,
    connectionString = process.env.POSTGRESQL_URI || "",
  } = {}
) {
  if (!connectionString) {
    throw new Error("POSTGRESQL_URI is not set in the current environment.");
  }
  if (REMOTE_CLOUD_PATTERN.test(connectionString)) {
    throw new Error("Refusing to run against a remote or managed cloud database URI.");
  }

  let uriHost = "";
  let uriDb = "";
  let uriPort = 5432;
  try {
    const parsed = new URL(connectionString);
    uriHost = parsed.hostname;
    uriDb = parsed.pathname.replace(/^\//, "");
    uriPort = parsed.port ? Number(parsed.port) : 5432;
  } catch {
    throw new Error("POSTGRESQL_URI is not a valid URL.");
  }

  if (!LOOPBACK_HOSTS.has(uriHost) || (expectedHost && uriHost !== expectedHost && expectedHost !== "localhost")) {
    throw new Error(`Configured URI host '${uriHost}' is not expected local host '${expectedHost}'.`);
  }
  if (expectedDatabase && uriDb !== expectedDatabase) {
    throw new Error(`Configured URI database '${uriDb}' does not match expected '${expectedDatabase}'.`);
  }
  if (expectedPort && uriPort !== Number(expectedPort)) {
    throw new Error(`Configured URI port ${uriPort} does not match expected ${expectedPort}.`);
  }

  const { rows } = await queryRunner.query(
    `SELECT current_database() AS db, host(inet_server_addr()) AS host, inet_server_port() AS port`
  );
  const actual = rows[0] || {};
  const actualHost = actual.host == null ? null : String(actual.host);
  const actualPort = actual.port == null ? null : Number(actual.port);

  if (actual.db !== expectedDatabase) {
    throw new Error(`Connected database '${actual.db}' does not match '${expectedDatabase}'.`);
  }
  if (actualHost !== null && !LOOPBACK_HOSTS.has(actualHost)) {
    throw new Error(`Connected server address '${actualHost}' is not loopback.`);
  }
  if (expectedHost && actualHost !== null && actualHost !== expectedHost && expectedHost !== "localhost") {
    throw new Error(`Connected server address '${actualHost}' does not match '${expectedHost}'.`);
  }
  if (expectedPort && actualPort !== Number(expectedPort)) {
    throw new Error(`Connected server port ${actualPort} does not match ${expectedPort}.`);
  }

  return {
    database: actual.db,
    host: actualHost || uriHost,
    port: actualPort ?? uriPort,
  };
}
