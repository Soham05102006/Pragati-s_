/**
 * Test Mock Configuration
 * Explicit configuration mechanism to isolate stage 2 test fixtures from production.
 * Ensures mock behavior cannot be triggered by production requests or client-supplied IDs.
 */

export const isStage2MockEnabled = () => {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return process.env.ENABLE_STAGE2_TEST_MOCKS === "true";
};
