/**
 * Guarded Demo Data Discovery & Cleanup Utility
 * Default mode: STRICTLY READ-ONLY DISCOVERY.
 *
 * Destructive execution requires ALL of:
 *   1. --execute AND --confirm-cleanup CLI flags
 *   2. --target-db=<exact_database_name> matching current_database()
 *   3. ALLOW_DEMO_CLEANUP=true
 *   4. For non-local hosts (e.g. Supabase), ALSO --allow-remote --confirm-remote-cleanup AND ALLOW_REMOTE_DEMO_CLEANUP=true
 */
import { pool } from "../config/db.js";
import {
  inspectCleanupTarget,
  discoverHistoricalDemoData,
  cleanupHistoricalDemoSeeds,
  discoverConfirmedTestFixtures,
  cleanupConfirmedTestFixtures,
} from "../services/demoDataCleanup.service.js";

function parseArgValue(prefix) {
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length).trim() : null;
}

async function main() {
  const client = await pool.connect();
  try {
    const target = await inspectCleanupTarget(client);
    const discovery = await discoverHistoricalDemoData(client);
    const testFixtures = await discoverConfirmedTestFixtures(client);

    const summary = {
      target: {
        database: target.dbName,
        host: target.host,
        port: target.port,
        isLocal: target.isLocal,
      },
      expectedRowCounts: {
        demoStudents: discovery.students.length,
        demoColleges: discovery.colleges.length,
        demoCompanies: discovery.companies.length,
        demoUsers: discovery.users.length,
        demoAuthUsers: discovery.authUsers.length,
        demoPlacementDrives: discovery.placementDrives.length,
        demoDepartments: discovery.departments.length,
        demoAssessments: discovery.assessments.length,
        demoTrainingCourses: discovery.trainingCourses.length,
        demoGeneratedReports: discovery.generatedReports.length,
      },
      confirmedTestFixturesCounts: testFixtures.expectedCounts,
      confirmedTestFixturesBlockers: testFixtures.crossRefBlockers,
      protectedReferenceCounts: discovery.protectedReferenceCounts,
      fkDependenciesByParent: discovery.fkDependenciesByParent,
      cascadeRisks: discovery.cascadeRisks,
      records: {
        students: discovery.students,
        colleges: discovery.colleges,
        companies: discovery.companies,
        users: discovery.users,
        authUsers: discovery.authUsers,
        placementDrives: discovery.placementDrives,
        departments: discovery.departments,
        assessments: discovery.assessments,
        trainingCourses: discovery.trainingCourses,
        generatedReports: discovery.generatedReports,
      },
    };

    const wantsExecute = process.argv.includes("--execute");
    if (!wantsExecute) {
      console.log("=== DEMO CLEANUP DISCOVERY (READ-ONLY) ===");
      console.log(JSON.stringify(summary, null, 2));
      return;
    }

    const confirmFlag = process.argv.includes("--confirm-cleanup");
    const targetDbArg = parseArgValue("--target-db=");
    if (!confirmFlag || process.env.ALLOW_DEMO_CLEANUP !== "true" || targetDbArg !== target.dbName) {
      throw new Error(
        `Cleanup blocked: pass --execute --confirm-cleanup --target-db=${target.dbName} and set ALLOW_DEMO_CLEANUP=true.`
      );
    }

    if (!target.isLocal) {
      if (
        !process.argv.includes("--allow-remote") ||
        !process.argv.includes("--confirm-remote-cleanup") ||
        process.env.ALLOW_REMOTE_DEMO_CLEANUP !== "true"
      ) {
        throw new Error(
          "Remote cleanup blocked: non-local target requires explicit --allow-remote --confirm-remote-cleanup and ALLOW_REMOTE_DEMO_CLEANUP=true after backup verification."
        );
      }
    }

    const result = await cleanupHistoricalDemoSeeds(client, { manageTransaction: true });
    const fixtureResult = process.argv.includes("--include-test-fixtures")
      ? await cleanupConfirmedTestFixtures(client, {
          manageTransaction: true,
          expectedCounts: testFixtures.expectedCounts,
        })
      : { executed: false, reason: "Pass --include-test-fixtures to also remove confirmed leaked test fixtures." };
    const postCheck = await discoverHistoricalDemoData(client);
    const postFixtures = await discoverConfirmedTestFixtures(client);

    console.log("=== DEMO CLEANUP COMPLETED (TRANSACTIONAL) ===");
    console.log(JSON.stringify({ target: summary.target, result, fixtureResult, postCheckCounts: {
      demoStudents: postCheck.students.length,
      demoColleges: postCheck.colleges.length,
      demoCompanies: postCheck.companies.length,
      demoPlacementDrives: postCheck.placementDrives.length,
      demoDepartments: postCheck.departments.length,
      demoAssessments: postCheck.assessments.length,
      demoTrainingCourses: postCheck.trainingCourses.length,
      protectedNotificationTemplates: postCheck.protectedReferenceCounts.notificationTemplates,
      remainingTestFixtures: postFixtures.expectedCounts,
    } }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌ cleanupDemoData failed:", err.message || err);
  process.exit(1);
});
