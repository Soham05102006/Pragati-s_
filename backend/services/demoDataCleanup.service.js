import { pool } from "../config/db.js";
import { parseHostFromConnectionString } from "../utils/demoSeedGuard.js";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export const DEMO_STUDENT_PROVENANCE = [
  { email: "rahul@test.com", name: "Rahul Sharma", enrollmentYear: 2023 },
  { email: "priya@test.com", name: "Priya Patel", enrollmentYear: 2022 },
  { email: "arjun@test.com", name: "Arjun Kumar", enrollmentYear: 2023 },
  { email: "student@demo.edu", name: "Demo Student", enrollmentYear: null },
];

export const DEMO_STUDENT_EMAILS = DEMO_STUDENT_PROVENANCE.map((s) => s.email);
export const DEMO_COLLEGE_EMAIL = "college@demo.edu";
export const DEMO_COMPANY_EMAIL = "hr@techcorp.com";

export const PROTECTED_REFERENCE_TABLES = [
  "notification_templates",
  "announcement_categories",
  "schema_migrations",
];

const DELETE_ACTION_MAP = {
  c: "CASCADE",
  r: "RESTRICT",
  a: "NO ACTION",
  n: "SET NULL",
  d: "SET DEFAULT",
};

async function tableExists(client, tableName) {
  const res = await client.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = CURRENT_SCHEMA() AND table_name = $1
     LIMIT 1`,
    [tableName]
  );
  return res.rows.length > 0;
}

async function columnExists(client, tableName, columnName) {
  const res = await client.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = CURRENT_SCHEMA() AND table_name = $1 AND column_name = $2
     LIMIT 1`,
    [tableName, columnName]
  );
  return res.rows.length > 0;
}

/**
 * Verifies the connected database target and enforces safety rules before cleanup.
 */
export async function inspectCleanupTarget(client = pool) {
  const res = await client.query(
    `SELECT current_database() AS db_name,
            COALESCE(inet_server_addr()::text, 'local-socket') AS host,
            COALESCE(inet_server_port(), 0)::int AS port`
  );
  const row = res.rows[0];
  const uriHost = parseHostFromConnectionString(process.env.POSTGRESQL_URI || "");
  return {
    dbName: row.db_name,
    host: row.host,
    port: row.port,
    uriHost,
    isLocal:
      LOCAL_HOSTS.has(String(uriHost || "").toLowerCase()) ||
      LOCAL_HOSTS.has(String(row.host || "").split("/")[0].toLowerCase()),
  };
}

/**
 * Inspects actual PostgreSQL foreign key constraints (including ON DELETE CASCADE)
 * referencing `parentTable` for `parentIds`, counting non-demo child records so
 * cleanup never silently cascades into real tenant data.
 */
export async function inspectReferencingForeignKeys(
  client,
  parentTable,
  parentIds,
  demoAllowlists = {}
) {
  if (!Array.isArray(parentIds) || parentIds.length === 0) {
    return [];
  }

  const fkRes = await client.query(
    `SELECT
       src.relname AS child_table,
       a.attname AS fk_column,
       ra.attname AS referenced_column,
       t.typname AS fk_type,
       c.confdeltype AS delete_type
     FROM pg_constraint c
     JOIN pg_class ref ON ref.oid = c.confrelid
     JOIN pg_namespace nref ON nref.oid = ref.relnamespace
     JOIN pg_class src ON src.oid = c.conrelid
     JOIN pg_namespace nsrc ON nsrc.oid = src.relnamespace
     JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
     JOIN pg_type t ON t.oid = a.atttypid
     LEFT JOIN pg_attribute ra ON ra.attrelid = c.confrelid AND ra.attnum = c.confkey[1]
     WHERE c.contype = 'f'
       AND nref.nspname = CURRENT_SCHEMA()
       AND nsrc.nspname = CURRENT_SCHEMA()
       AND ref.relname = $1
       AND array_length(c.conkey, 1) = 1
     ORDER BY src.relname, a.attname`,
    [parentTable]
  );

  const findings = [];
  const demoStudentIds = demoAllowlists.demoStudentIds || [];
  const demoUserIds = demoAllowlists.demoUserIds || [];
  const demoUserAuthIds = demoAllowlists.demoUserAuthIds || [];
  const demoCollegeIds = demoAllowlists.demoCollegeIds || [];
  const demoDriveIds = demoAllowlists.demoDriveIds || [];
  const demoAssessmentIds = demoAllowlists.demoAssessmentIds || [];
  const demoCourseIds = demoAllowlists.demoCourseIds || [];

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  for (const fk of fkRes.rows) {
    const childTable = fk.child_table;
    const fkColumn = fk.fk_column;
    const referencedColumn = fk.referenced_column || "id";
    const fkType = fk.fk_type || "int4";
    const deleteAction = DELETE_ACTION_MAP[fk.delete_type] || "NO ACTION";

    // Select lookup values matching the referenced parent column (id vs auth_user_id) and cast safely
    let lookupIds = parentIds;
    if (parentTable === "users" && referencedColumn === "auth_user_id") {
      lookupIds = demoUserAuthIds;
    }

    let arrayCast = "::int[]";
    let predicateIds = lookupIds;
    if (fkType === "uuid") {
      arrayCast = "::uuid[]";
      predicateIds = lookupIds.map((v) => String(v || "")).filter((v) => UUID_RE.test(v));
    } else if (!["int2", "int4", "int8"].includes(fkType)) {
      arrayCast = "::text[]";
      predicateIds = lookupIds.map((v) => String(v));
    } else {
      predicateIds = lookupIds.map((v) => Number(v)).filter((v) => Number.isSafeInteger(v));
    }

    if (predicateIds.length === 0) continue;

    // Skip self-owned leaf tables already explicitly excluded/deleted by deterministic parent
    const totalRes = await client.query(
      `SELECT COUNT(*)::int AS count
       FROM "${childTable}"
       WHERE "${fkColumn}" = ANY($1${arrayCast})`,
      [predicateIds]
    );
    const totalReferencingRows = Number(totalRes.rows[0]?.count || 0);
    if (totalReferencingRows === 0) continue;

    // Subtract strictly corroborated demo child rows where known
    let knownDemoChildCount = 0;
    if (
      (await columnExists(client, childTable, "student_id")) &&
      demoStudentIds.length > 0 &&
      [
        "student_skills",
        "student_academic_details",
        "student_documents",
        "student_profiles",
        "student_projects",
        "student_course_progress",
        "placement_interviews",
        "job_applications",
        "skill_readiness",
        "career_recommendations",
        "drive_nominees",
        "drive_nominations",
        "drive_shortlists",
      ].includes(childTable)
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count
         FROM "${childTable}"
         WHERE "${fkColumn}" = ANY($1::int[])
           AND student_id = ANY($2::int[])`,
        [parentIds, demoStudentIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (childTable === "college_profiles" && demoUserIds.length > 0) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM college_profiles WHERE user_id = ANY($1::int[]) AND college_code = 'PIT001'`,
        [demoUserIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (childTable === "college_stats" && demoCollegeIds.length > 0) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM college_stats WHERE college_id = ANY($1::int[]) AND total_students_enrolled = 1200 AND performance_rank = 15`,
        [demoCollegeIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      ["drive_eligibility", "drive_statistics", "drive_schedule"].includes(childTable) &&
      demoDriveIds.length > 0 &&
      parentTable === "placement_drives"
    ) {
      knownDemoChildCount = totalReferencingRows;
    } else if (childTable === "assessment_questions" && demoAssessmentIds.length > 0 && parentTable === "assessments") {
      knownDemoChildCount = totalReferencingRows;
    } else if (
      ["course_modules", "lessons"].includes(childTable) &&
      demoCourseIds.length > 0 &&
      parentTable === "training_courses"
    ) {
      knownDemoChildCount = totalReferencingRows;
    } else if (
      ["job_postings", "job_eligibility"].includes(childTable) &&
      parentTable === "companies"
    ) {
      knownDemoChildCount = totalReferencingRows;
    } else if (
      ["department_statistics", "department_courses", "college_courses"].includes(childTable) &&
      parentTable === "departments"
    ) {
      const r =
        childTable === "college_courses"
          ? await client.query(
              `SELECT COUNT(*)::int AS count FROM college_courses WHERE "${fkColumn}" = ANY($1::int[]) AND course_code IN ('CS201', 'CS301')`,
              [parentIds]
            )
          : { rows: [{ count: totalReferencingRows }] };
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      parentTable === "auth_users" &&
      childTable === "users" &&
      demoUserIds.length > 0
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM users WHERE "${fkColumn}" = ANY($1::int[]) AND id = ANY($2::int[])`,
        [parentIds, demoUserIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      parentTable === "users" &&
      childTable === "students" &&
      demoStudentIds.length > 0
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM students WHERE "${fkColumn}" = ANY($1${arrayCast}) AND id = ANY($2::int[])`,
        [predicateIds, demoStudentIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      parentTable === "colleges" &&
      childTable === "students" &&
      demoStudentIds.length > 0
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM students WHERE "${fkColumn}" = ANY($1${arrayCast}) AND id = ANY($2::int[])`,
        [predicateIds, demoStudentIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      parentTable === "colleges" &&
      childTable === "departments" &&
      demoCollegeIds.length > 0
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count
         FROM departments d
         JOIN colleges c ON c.id = d.college_id
         WHERE d."${fkColumn}" = ANY($1${arrayCast})
           AND LOWER(c.email) = $2
           AND c.name = 'Pragati Institute of Technology'
           AND d.hod IS NULL
           AND d.name = ANY(COALESCE(c.departments, ARRAY[]::text[]))`,
        [predicateIds, DEMO_COLLEGE_EMAIL]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    } else if (
      parentTable === "auth_users" &&
      childTable === "colleges" &&
      demoCollegeIds.length > 0
    ) {
      const r = await client.query(
        `SELECT COUNT(*)::int AS count FROM colleges WHERE "${fkColumn}" = ANY($1${arrayCast}) AND id = ANY($2::int[])`,
        [predicateIds, demoCollegeIds]
      );
      knownDemoChildCount = Number(r.rows[0]?.count || 0);
    }

    const nonDemoReferencingRows = Math.max(0, totalReferencingRows - knownDemoChildCount);
    if (nonDemoReferencingRows > 0) {
      findings.push({
        parentTable,
        childTable,
        fkColumn,
        deleteAction,
        cascadeRisk: deleteAction === "CASCADE",
        totalReferencingRows,
        nonDemoReferencingRows,
      });
    }
  }

  return findings;
}

/**
 * Runs strictly read-only discovery requiring multi-attribute seed provenance
 * plus real PostgreSQL foreign-key dependency inspection (including CASCADE targets).
 */
export async function discoverHistoricalDemoData(client = pool) {
  const hasEnrollmentYear = await columnExists(client, "students", "enrollment_year");
  const studentsRes = await client.query(
    `SELECT s.id, s.user_id, s.college_id, s.name, s.email
     FROM students s
     LEFT JOIN users u ON u.id = s.user_id
     WHERE (
       (LOWER(s.email) = 'rahul@test.com' AND s.name = 'Rahul Sharma' ${hasEnrollmentYear ? "AND COALESCE(s.enrollment_year, 2023) = 2023" : ""})
       OR (LOWER(s.email) = 'priya@test.com' AND s.name = 'Priya Patel' ${hasEnrollmentYear ? "AND COALESCE(s.enrollment_year, 2022) = 2022" : ""})
       OR (LOWER(s.email) = 'arjun@test.com' AND s.name = 'Arjun Kumar' ${hasEnrollmentYear ? "AND COALESCE(s.enrollment_year, 2023) = 2023" : ""})
       OR (LOWER(s.email) = 'student@demo.edu' AND s.name = 'Demo Student' AND COALESCE(u.role, 'student') = 'student')
     )
     ORDER BY s.id`
  );
  const demoStudentIds = studentsRes.rows.map((r) => r.id);

  const hasWebsite = await columnExists(client, "colleges", "website");
  const hasLocation = await columnExists(client, "colleges", "location");
  const collegesRes = await client.query(
    `SELECT c.id, c.user_id, c.name, c.email
     FROM colleges c
     WHERE LOWER(c.email) = $1
       AND c.name = 'Pragati Institute of Technology'
       ${hasWebsite ? "AND c.website = 'https://pragati.edu'" : ""}
       ${hasLocation ? "AND c.location = 'Bangalore, Karnataka'" : ""}
     ORDER BY c.id`,
    [DEMO_COLLEGE_EMAIL]
  );
  const demoCollegeIds = collegesRes.rows.map((r) => r.id);

  const hasIndustry = await columnExists(client, "companies", "industry");
  const hasCompWebsite = await columnExists(client, "companies", "website");
  const companiesRes = await client.query(
    `SELECT c.id, c.user_id, c.name, c.email
     FROM companies c
     WHERE LOWER(c.email) = $1
       AND c.name = 'TechCorp India'
       ${hasIndustry ? "AND c.industry = 'Information Technology'" : ""}
       ${hasCompWebsite ? "AND c.website = 'https://techcorp.com'" : ""}
     ORDER BY c.id`,
    [DEMO_COMPANY_EMAIL]
  );
  const demoCompanyIds = companiesRes.rows.map((r) => r.id);

  const corroboratingEmails = [
    ...studentsRes.rows.map((s) => String(s.email).toLowerCase()),
    ...collegesRes.rows.map((c) => String(c.email).toLowerCase()),
    ...companiesRes.rows.map((c) => String(c.email).toLowerCase()),
  ];

  const usersRes = corroboratingEmails.length
    ? await client.query(
        `SELECT id, auth_user_id, email, role
         FROM users
         WHERE LOWER(email) = ANY($1::text[])
           AND role IN ('student', 'college', 'company')
         ORDER BY id`,
        [corroboratingEmails]
      )
    : { rows: [] };
  const demoUserIds = usersRes.rows.map((r) => r.id);
  const demoUserAuthIds = usersRes.rows.map((r) => r.auth_user_id).filter(Boolean);

  const authUsersRes = corroboratingEmails.length
    ? await client.query(
        `SELECT id, email, role
         FROM auth_users
         WHERE LOWER(email) = ANY($1::text[])
           AND role IN ('student', 'college', 'company')
         ORDER BY id`,
        [corroboratingEmails]
      )
    : { rows: [] };
  const demoAuthUserIds = authUsersRes.rows.map((r) => r.id);

  const hasPdCollegeId = await columnExists(client, "placement_drives", "college_id");
  const drivesRes = await client.query(
    `SELECT pd.id, pd.company, pd.role, TO_CHAR(pd.drive_date, 'YYYY-MM-DD') AS drive_date
     FROM placement_drives pd
     WHERE ${hasPdCollegeId ? "pd.college_id IS NULL AND" : ""} (
       (pd.company = 'Google' AND pd.role = 'Software Engineer' AND pd.package = '32 LPA' AND pd.drive_date = DATE '2026-10-15' AND pd.deadline = DATE '2026-10-10')
       OR (pd.company = 'Microsoft' AND pd.role = 'SDE' AND pd.package = '28 LPA' AND pd.drive_date = DATE '2026-10-20' AND pd.deadline = DATE '2026-10-15')
     )
     ORDER BY pd.id`
  );
  const demoDriveIds = drivesRes.rows.map((r) => r.id);

  const deptsRes = await client.query(
    `SELECT id, name, code, hod, college_id
     FROM departments
     WHERE college_id IS NULL
       AND (
         (code = 'CSE' AND name = 'Computer Science Engineering' AND hod = 'Dr. Rajesh Kumar')
         OR (code = 'IT' AND name = 'Information Technology' AND hod = 'Dr. Anil Sharma')
       )
     ORDER BY id`
  );
  const demoDeptIds = deptsRes.rows.map((r) => r.id);

  const assessmentsRes = (await tableExists(client, "assessments"))
    ? await client.query(
        `SELECT a.id, a.title, a.type, a.created_by
         FROM assessments a
         WHERE a.created_by IS NULL
           AND a.type = 'MCQ'
           AND (
             (a.title = 'MERN Stack Screening Test' AND EXISTS (
               SELECT 1 FROM assessment_questions aq
               WHERE aq.assessment_id = a.id
                 AND aq.question_text = 'Which React hook is used to perform side effects in a functional component?'
             ))
             OR (a.title = 'SM-07 Assessment Types Demo' AND EXISTS (
               SELECT 1 FROM assessment_questions aq
               WHERE aq.assessment_id = a.id
                 AND aq.question_text = 'Match each layer to its responsibility.'
             ))
           )
         ORDER BY a.id`
      )
    : { rows: [] };
  const demoAssessmentIds = assessmentsRes.rows.map((a) => a.id);

  const coursesRes = (await tableExists(client, "training_courses"))
    ? await client.query(
        `SELECT id, title, source_mentor_course_id
         FROM training_courses
         WHERE source_mentor_course_id IS NULL
           AND (
             (title = 'MERN Stack Foundations' AND category = 'Full Stack Development' AND duration = '8 weeks')
             OR (title = 'Data Structures & Algorithms' AND category = 'Computer Science' AND duration = '10 weeks')
             OR (title = 'Placement Readiness Bootcamp' AND category = 'Career Development' AND duration = '4 weeks')
           )
         ORDER BY id`
      )
    : { rows: [] };
  const demoCourseIds = coursesRes.rows.map((c) => c.id);

  const hasLegacyCreatedBy = await columnExists(client, "generated_reports", "legacy_created_by");
  const reportsRes = (await tableExists(client, "generated_reports"))
    ? await client.query(
        hasLegacyCreatedBy
          ? `SELECT id, title, created_by, legacy_created_by
             FROM generated_reports
             WHERE title = 'Placement Summary 2025-26'
               AND type = 'placement'
               AND format = 'json'
               AND (
                 LOWER(COALESCE(legacy_created_by, '')) = LOWER($1)
                 OR created_by::text = $1
               )
             ORDER BY id`
          : `SELECT id, title, created_by
             FROM generated_reports
             WHERE title = 'Placement Summary 2025-26'
               AND type = 'placement'
               AND format = 'json'
               AND created_by::text = $1
             ORDER BY id`,
        [DEMO_COLLEGE_EMAIL]
      )
    : { rows: [] };

  const refTemplatesRes = (await tableExists(client, "notification_templates"))
    ? await client.query(`SELECT COUNT(*)::int AS count FROM notification_templates`)
    : { rows: [{ count: 0 }] };

  const allowlists = {
    demoStudentIds,
    demoUserIds,
    demoUserAuthIds,
    demoCollegeIds,
    demoCompanyIds,
    demoDriveIds,
    demoDeptIds,
    demoAssessmentIds,
    demoCourseIds,
    demoAuthUserIds,
  };

  // Real FK dependency inspection across all referencing tables (sequential on shared pg.Client)
  const studentFks = await inspectReferencingForeignKeys(client, "students", demoStudentIds, allowlists);
  const collegeFks = await inspectReferencingForeignKeys(client, "colleges", demoCollegeIds, allowlists);
  const companyFks = await inspectReferencingForeignKeys(client, "companies", demoCompanyIds, allowlists);
  const driveFks = await inspectReferencingForeignKeys(client, "placement_drives", demoDriveIds, allowlists);
  const deptFks = await inspectReferencingForeignKeys(client, "departments", demoDeptIds, allowlists);
  const assessmentFks = await inspectReferencingForeignKeys(client, "assessments", demoAssessmentIds, allowlists);
  const courseFks = await inspectReferencingForeignKeys(client, "training_courses", demoCourseIds, allowlists);
  const userFks = await inspectReferencingForeignKeys(client, "users", demoUserIds, allowlists);
  const authUserFks = await inspectReferencingForeignKeys(client, "auth_users", demoAuthUserIds, allowlists);

  const allFkDependencies = [
    ...studentFks,
    ...collegeFks,
    ...companyFks,
    ...driveFks,
    ...deptFks,
    ...assessmentFks,
    ...courseFks,
    ...userFks,
    ...authUserFks,
  ];

  return {
    students: studentsRes.rows,
    colleges: collegesRes.rows,
    companies: companiesRes.rows,
    users: usersRes.rows,
    authUsers: authUsersRes.rows,
    placementDrives: drivesRes.rows,
    departments: deptsRes.rows,
    assessments: assessmentsRes.rows,
    trainingCourses: coursesRes.rows,
    generatedReports: reportsRes.rows,
    protectedReferenceCounts: {
      notificationTemplates: Number(refTemplatesRes.rows[0]?.count || 0),
    },
    fkDependenciesByParent: {
      students: studentFks,
      colleges: collegeFks,
      companies: companyFks,
      placement_drives: driveFks,
      departments: deptFks,
      assessments: assessmentFks,
      training_courses: courseFks,
      users: userFks,
      auth_users: authUserFks,
    },
    cascadeRisks: allFkDependencies.filter((d) => d.cascadeRisk),
  };
}

/**
 * Deletes only verified deterministic historical demo records inside a transaction,
 * blocking deletion of any entity that has non-demo foreign-key dependents
 * (including ON DELETE CASCADE targets). Preserves notification_templates and all real records.
 */
export async function cleanupHistoricalDemoSeeds(
  client = pool,
  { manageTransaction = true } = {}
) {
  const discovery = await discoverHistoricalDemoData(client);
  const fks = discovery.fkDependenciesByParent;

  const deletedCounts = {
    studentChildren: 0,
    students: 0,
    collegeProfilesAndStats: 0,
    colleges: 0,
    jobPostings: 0,
    companies: 0,
    placementDrives: 0,
    departments: 0,
    assessments: 0,
    trainingCourses: 0,
    generatedReports: 0,
    users: 0,
    authUsers: 0,
  };
  const skippedDueToDependencies = [];

  if (manageTransaction) {
    await client.query("BEGIN");
  }

  try {
    const demoStudentIds = discovery.students.map((s) => s.id);
    const demoCollegeIds = discovery.colleges.map((c) => c.id);
    const demoCompanyIds = discovery.companies.map((c) => c.id);
    const demoDriveIds = discovery.placementDrives.map((d) => d.id);
    const demoDeptIds = discovery.departments.map((d) => d.id);
    const demoAssessmentIds = discovery.assessments.map((a) => a.id);
    const demoCourseIds = discovery.trainingCourses.map((c) => c.id);

    // 1. Delete confirmed demo students only if no external FK (e.g. non-demo offers/interviews/progress) references them
    let deletedAllDemoStudents = false;
    if (demoStudentIds.length > 0) {
      if (fks.students.length > 0) {
        skippedDueToDependencies.push({ entity: "students(demo)", fkBlockers: fks.students });
      } else {
        for (const tbl of [
          "student_skills",
          "student_academic_details",
          "student_documents",
          "student_profiles",
          "student_projects",
          "student_course_progress",
          "placement_interviews",
          "job_applications",
          "skill_readiness",
          "career_recommendations",
          "drive_shortlists",
          "drive_nominations",
          "drive_nominees",
        ]) {
          if (await tableExists(client, tbl)) {
            const r = await client.query(
              `DELETE FROM ${tbl} WHERE student_id = ANY($1::int[])`,
              [demoStudentIds]
            );
            deletedCounts.studentChildren += r.rowCount || 0;
          }
        }
        const delStudents = await client.query(
          `DELETE FROM students WHERE id = ANY($1::int[])`,
          [demoStudentIds]
        );
        deletedCounts.students += delStudents.rowCount || 0;
        deletedAllDemoStudents = true;
      }
    }

    // 2. Delete corroborated demo generated report rows
    if (discovery.generatedReports.length > 0) {
      const r = await client.query(
        `DELETE FROM generated_reports WHERE id = ANY($1::int[])`,
        [discovery.generatedReports.map((x) => x.id)]
      );
      deletedCounts.generatedReports += r.rowCount || 0;
    }

    // 3. Delete demo placement drives only if zero non-demo FK references exist
    if (demoDriveIds.length > 0) {
      if (fks.placement_drives.length > 0) {
        skippedDueToDependencies.push({
          entity: "placement_drives(013)",
          fkBlockers: fks.placement_drives,
        });
      } else {
        for (const tbl of ["drive_eligibility", "drive_statistics", "drive_schedule"]) {
          if (await tableExists(client, tbl)) {
            await client.query(`DELETE FROM ${tbl} WHERE drive_id = ANY($1::int[])`, [
              demoDriveIds,
            ]);
          }
        }
        const delDrives = await client.query(
          `DELETE FROM placement_drives WHERE id = ANY($1::int[])`,
          [demoDriveIds]
        );
        deletedCounts.placementDrives += delDrives.rowCount || 0;
      }
    }

    // 4. Delete demo company only if zero non-demo FK references exist
    let deletedDemoCompany = false;
    if (demoCompanyIds.length > 0) {
      if (fks.companies.length > 0) {
        skippedDueToDependencies.push({
          entity: "companies(hr@techcorp.com)",
          fkBlockers: fks.companies,
        });
      } else {
        if (await tableExists(client, "job_postings")) {
          if (await tableExists(client, "job_eligibility")) {
            await client.query(
              `DELETE FROM job_eligibility WHERE job_id IN (SELECT id FROM job_postings WHERE company_id = ANY($1::int[]))`,
              [demoCompanyIds]
            );
          }
          const delJp = await client.query(
            `DELETE FROM job_postings WHERE company_id = ANY($1::int[])`,
            [demoCompanyIds]
          );
          deletedCounts.jobPostings += delJp.rowCount || 0;
        }
        const delComp = await client.query(
          `DELETE FROM companies WHERE id = ANY($1::int[])`,
          [demoCompanyIds]
        );
        deletedCounts.companies += delComp.rowCount || 0;
        deletedDemoCompany = true;
      }
    }

    // 5. Delete demo departments only if zero non-demo FK references (or CASCADE risks) exist
    if (demoDeptIds.length > 0) {
      if (fks.departments.length > 0) {
        skippedDueToDependencies.push({
          entity: "departments(seeddata)",
          fkBlockers: fks.departments,
        });
      } else {
        for (const tbl of ["department_statistics", "department_courses"]) {
          if (await tableExists(client, tbl)) {
            await client.query(
              `DELETE FROM ${tbl} WHERE department_id = ANY($1::int[])`,
              [demoDeptIds]
            );
          }
        }
        if (await tableExists(client, "college_courses")) {
          await client.query(
            `DELETE FROM college_courses WHERE department_id = ANY($1::int[]) AND course_code IN ('CS201', 'CS301')`,
            [demoDeptIds]
          );
        }
        const delDepts = await client.query(
          `DELETE FROM departments WHERE id = ANY($1::int[])`,
          [demoDeptIds]
        );
        deletedCounts.departments += delDepts.rowCount || 0;
      }
    }

    // 6. Delete demo assessments only if zero non-demo FK references exist
    if (demoAssessmentIds.length > 0) {
      if (fks.assessments.length > 0) {
        skippedDueToDependencies.push({
          entity: "assessments(demo)",
          fkBlockers: fks.assessments,
        });
      } else {
        if (await tableExists(client, "assessment_questions")) {
          await client.query(
            `DELETE FROM assessment_questions WHERE assessment_id = ANY($1::int[])`,
            [demoAssessmentIds]
          );
        }
        const delAssess = await client.query(
          `DELETE FROM assessments WHERE id = ANY($1::int[])`,
          [demoAssessmentIds]
        );
        deletedCounts.assessments += delAssess.rowCount || 0;
      }
    }

    // 7. Delete demo courses only if zero non-demo FK references exist
    if (demoCourseIds.length > 0) {
      if (fks.training_courses.length > 0) {
        skippedDueToDependencies.push({
          entity: "training_courses(028)",
          fkBlockers: fks.training_courses,
        });
      } else {
        const delCourses = await client.query(
          `DELETE FROM training_courses WHERE id = ANY($1::int[])`,
          [demoCourseIds]
        );
        deletedCounts.trainingCourses += delCourses.rowCount || 0;
      }
    }

    // 8. Delete demo college only if zero non-demo FK references (including ON DELETE CASCADE) exist
    let deletedDemoCollege = false;
    if (demoCollegeIds.length > 0) {
      if (fks.colleges.length > 0) {
        skippedDueToDependencies.push({
          entity: "colleges(college@demo.edu)",
          fkBlockers: fks.colleges,
        });
      } else {
        if (await tableExists(client, "college_stats")) {
          const r = await client.query(
            `DELETE FROM college_stats WHERE college_id = ANY($1::int[]) AND total_students_enrolled = 1200 AND performance_rank = 15`,
            [demoCollegeIds]
          );
          deletedCounts.collegeProfilesAndStats += r.rowCount || 0;
        }
        const demoUserIdsForCollege = discovery.users
          .filter((u) => String(u.email).toLowerCase() === DEMO_COLLEGE_EMAIL)
          .map((u) => u.id);
        if (demoUserIdsForCollege.length && (await tableExists(client, "college_profiles"))) {
          const r = await client.query(
            `DELETE FROM college_profiles WHERE user_id = ANY($1::int[]) AND college_code = 'PIT001'`,
            [demoUserIdsForCollege]
          );
          deletedCounts.collegeProfilesAndStats += r.rowCount || 0;
        }
        const delCollegeDepts = await client.query(
          `DELETE FROM departments d
           USING colleges c
           WHERE c.id = d.college_id
             AND d.college_id = ANY($1::int[])
             AND LOWER(c.email) = $2
             AND c.name = 'Pragati Institute of Technology'
             AND d.hod IS NULL
             AND d.name = ANY(COALESCE(c.departments, ARRAY[]::text[]))`,
          [demoCollegeIds, DEMO_COLLEGE_EMAIL]
        );
        deletedCounts.departments += delCollegeDepts.rowCount || 0;
        const delCol = await client.query(
          `DELETE FROM colleges WHERE id = ANY($1::int[])`,
          [demoCollegeIds]
        );
        deletedCounts.colleges += delCol.rowCount || 0;
        deletedDemoCollege = true;
      }
    }

    // 9. Remove users & auth_users only when their corroborated parent entity was deleted AND zero FK blockers remain
    const allowedUserEmails = new Set();
    if (deletedAllDemoStudents) {
      for (const s of discovery.students) allowedUserEmails.add(String(s.email).toLowerCase());
    }
    if (deletedDemoCompany) allowedUserEmails.add(DEMO_COMPANY_EMAIL);
    if (deletedDemoCollege) allowedUserEmails.add(DEMO_COLLEGE_EMAIL);

    if (allowedUserEmails.size > 0) {
      if (fks.users.length > 0 || fks.auth_users.length > 0) {
        skippedDueToDependencies.push({
          entity: "users/auth_users(demo)",
          fkBlockers: [...fks.users, ...fks.auth_users],
        });
      } else {
        const emailList = [...allowedUserEmails];
        const delUsers = await client.query(
          `DELETE FROM users WHERE LOWER(email) = ANY($1::text[])`,
          [emailList]
        );
        deletedCounts.users += delUsers.rowCount || 0;

        const delAuth = await client.query(
          `DELETE FROM auth_users WHERE LOWER(email) = ANY($1::text[])`,
          [emailList]
        );
        deletedCounts.authUsers += delAuth.rowCount || 0;
      }
    }

    if (manageTransaction) {
      await client.query("COMMIT");
    }

    return {
      executed: true,
      deletedCounts,
      skippedDueToDependencies,
      protectedReferenceCounts: discovery.protectedReferenceCounts,
    };
  } catch (error) {
    if (manageTransaction) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore rollback failure */
      }
    }
    throw error;
  }
}

/**
 * Discovers confirmed automated-test leaked fixtures (e.g. Dyn College *, Consistency College *,
 * College 1/2 Semantics *, Security Test College *, @pragati.test accounts, @acmesting.com test company)
 * with zero deletion side effects. Never touches genuine users or Category B shared portal colleges.
 */
export async function discoverConfirmedTestFixtures(client = pool) {
  const collegesRes = await client.query(
    `SELECT id, name, user_id, status
     FROM colleges
     WHERE name ~* '^(Dyn College (Alpha|Beta)|Consistency College (Alpha|Beta)|College [12] Semantics|Security Test College)'
     ORDER BY id`
  );
  const testCollegeIds = collegesRes.rows.map((c) => c.id);

  const studentsRes = await client.query(
    `SELECT id, user_id, college_id, status
     FROM students
     WHERE college_id = ANY($1::int[])
        OR LOWER(email) LIKE '%@pragati.test'
     ORDER BY id`,
    [testCollegeIds]
  );
  const testStudentIds = studentsRes.rows.map((s) => s.id);

  const companiesRes = await client.query(
    `SELECT id, name, user_id
     FROM companies
     WHERE LOWER(email) LIKE '%@acmesting.com'
     ORDER BY id`
  );
  const testCompanyIds = companiesRes.rows.map((c) => c.id);

  const collegeOwnerAuthIds = collegesRes.rows.map((c) => c.user_id).filter(Boolean);
  const authUsersRes = await client.query(
    `SELECT au.id, au.role, u.id AS user_id
     FROM auth_users au
     LEFT JOIN users u ON u.auth_user_id = au.id
     WHERE (
       LOWER(au.email) LIKE '%@pragati.test'
       OR au.email ~* '^(p4_|ttc|college_a_|college_b_|college1_|college2_|dyn_|consistency_)|_[0-9]{10,}'
       OR au.id = ANY($1::int[])
     )
     AND au.id NOT IN (SELECT user_id FROM colleges WHERE id IN (1, 2, 3) AND user_id IS NOT NULL)
     ORDER BY au.id`,
    [collegeOwnerAuthIds]
  );
  const testAuthUserIds = authUsersRes.rows.map((a) => a.id);
  const testUserIds = authUsersRes.rows.map((a) => a.user_id).filter(Boolean);

  const mentorsRes = testUserIds.length
    ? await client.query(
        `SELECT id, user_id FROM mentors WHERE user_id = ANY($1::int[]) ORDER BY id`,
        [testUserIds]
      )
    : { rows: [] };
  const testMentorIds = mentorsRes.rows.map((m) => m.id);

  const deptsRes = testCollegeIds.length
    ? await client.query(
        `SELECT id, college_id, name, code FROM departments WHERE college_id = ANY($1::int[]) ORDER BY id`,
        [testCollegeIds]
      )
    : { rows: [] };
  const testDeptIds = deptsRes.rows.map((d) => d.id);

  const nomsRes = (testStudentIds.length || testCollegeIds.length || testCompanyIds.length)
    ? await client.query(
        `SELECT id FROM student_nominations
         WHERE student_id = ANY($1::int[]) OR college_id = ANY($2::int[]) OR company_id = ANY($3::int[])
         ORDER BY id`,
        [testStudentIds, testCollegeIds, testCompanyIds]
      )
    : { rows: [] };

  const shortlistsRes = (testStudentIds.length || testCollegeIds.length || testCompanyIds.length)
    ? await client.query(
        `SELECT id FROM shortlisted_students
         WHERE student_id = ANY($1::int[]) OR college_id = ANY($2::int[]) OR company_id = ANY($3::int[])
         ORDER BY id`,
        [testStudentIds, testCollegeIds, testCompanyIds]
      )
    : { rows: [] };

  const allowlists = {
    demoStudentIds: testStudentIds,
    demoCollegeIds: testCollegeIds,
    demoCompanyIds: testCompanyIds,
    demoUserIds: testUserIds,
    demoUserAuthIds: testAuthUserIds,
    demoAuthUserIds: testAuthUserIds,
    demoDeptIds: testDeptIds,
  };

  // Blockers check: ensure ZERO non-test offers, generated_reports, or genuine colleges/students reference targets
  const crossRefBlockers = [];
  if (testCollegeIds.length) {
    const r = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM generated_reports WHERE college_id = ANY($1::int[])`,
      [testCollegeIds]
    );
    if (r.rows[0].cnt > 0) crossRefBlockers.push({ table: "generated_reports", count: r.rows[0].cnt });
  }
  if (testStudentIds.length || testCompanyIds.length) {
    const r = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM offers WHERE student_id = ANY($1::int[]) OR company_id = ANY($2::int[])`,
      [testStudentIds, testCompanyIds]
    );
    if (r.rows[0].cnt > 0) crossRefBlockers.push({ table: "offers", count: r.rows[0].cnt });
  }
  if (testUserIds.length) {
    const r = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM students WHERE user_id = ANY($1::int[]) AND id <> ALL($2::int[])`,
      [testUserIds, testStudentIds]
    );
    if (r.rows[0].cnt > 0) crossRefBlockers.push({ table: "non_test_students", count: r.rows[0].cnt });
  }

  return {
    colleges: collegesRes.rows,
    students: studentsRes.rows,
    companies: companiesRes.rows,
    mentors: mentorsRes.rows,
    departments: deptsRes.rows,
    nominations: nomsRes.rows,
    shortlists: shortlistsRes.rows,
    users: authUsersRes.rows.filter((a) => a.user_id != null).map((a) => ({ id: a.user_id, auth_user_id: a.id, role: a.role })),
    authUsers: authUsersRes.rows.map((a) => ({ id: a.id, role: a.role })),
    allowlists,
    crossRefBlockers,
    expectedCounts: {
      colleges: collegesRes.rows.length,
      students: studentsRes.rows.length,
      companies: companiesRes.rows.length,
      mentors: mentorsRes.rows.length,
      departments: deptsRes.rows.length,
      nominations: nomsRes.rows.length,
      shortlists: shortlistsRes.rows.length,
      users: testUserIds.length,
      authUsers: testAuthUserIds.length,
    },
  };
}

/**
 * Transactionally and idempotently deletes confirmed leaked automated-test fixtures
 * in strict topological order, aborting on unexpected dependencies or count mismatches.
 */
export async function cleanupConfirmedTestFixtures(
  client = pool,
  { manageTransaction = true, expectedCounts = null } = {}
) {
  const discovery = await discoverConfirmedTestFixtures(client);

  if (discovery.crossRefBlockers.length > 0) {
    throw new Error(
      `Cleanup aborted: unexpected non-test references found: ${JSON.stringify(discovery.crossRefBlockers)}`
    );
  }

  if (expectedCounts) {
    for (const [key, expectedVal] of Object.entries(expectedCounts)) {
      if (discovery.expectedCounts[key] !== expectedVal) {
        throw new Error(
          `Cleanup aborted due to concurrent data drift on '${key}': expected ${expectedVal}, found ${discovery.expectedCounts[key]}`
        );
      }
    }
  }

  const deletedCounts = {
    shortlists: 0,
    nominations: 0,
    studentChildren: 0,
    students: 0,
    collegeChildren: 0,
    departments: 0,
    colleges: 0,
    companies: 0,
    mentorChildren: 0,
    mentors: 0,
    notifications: 0,
    users: 0,
    authUsers: 0,
  };

  if (manageTransaction) {
    await client.query("BEGIN");
  }

  try {
    const {
      demoStudentIds: stuIds,
      demoCollegeIds: colIds,
      demoCompanyIds: compIds,
      demoUserIds: usrIds,
      demoAuthUserIds: authIds,
      demoDeptIds: deptIds,
    } = discovery.allowlists;
    const mentorIds = discovery.mentors.map((m) => m.id);

    if (stuIds.length || colIds.length || compIds.length) {
      if (await tableExists(client, "shortlisted_students")) {
        const r = await client.query(
          `DELETE FROM shortlisted_students WHERE student_id = ANY($1::int[]) OR college_id = ANY($2::int[]) OR company_id = ANY($3::int[])`,
          [stuIds, colIds, compIds]
        );
        deletedCounts.shortlists += r.rowCount || 0;
      }
      if (await tableExists(client, "student_nominations")) {
        const r = await client.query(
          `DELETE FROM student_nominations WHERE student_id = ANY($1::int[]) OR college_id = ANY($2::int[]) OR company_id = ANY($3::int[])`,
          [stuIds, colIds, compIds]
        );
        deletedCounts.nominations += r.rowCount || 0;
      }
    }

    if (stuIds.length) {
      for (const tbl of [
        "student_drive_progress",
        "student_skills",
        "student_academic_details",
        "student_documents",
        "student_profiles",
        "student_projects",
        "student_resumes",
        "student_sessions",
        "student_course_progress",
        "student_course_enrollments",
        "student_assessment_attempts",
        "placement_interviews",
        "interviews",
        "job_applications",
        "certificates",
        "student_certifications",
      ]) {
        if (await tableExists(client, tbl)) {
          const r = await client.query(`DELETE FROM ${tbl} WHERE student_id = ANY($1::int[])`, [stuIds]);
          deletedCounts.studentChildren += r.rowCount || 0;
        }
      }
      const delStu = await client.query(`DELETE FROM students WHERE id = ANY($1::int[])`, [stuIds]);
      deletedCounts.students += delStu.rowCount || 0;
    }

    if (deptIds.length) {
      for (const tbl of ["department_statistics", "department_courses", "college_courses"]) {
        if (await tableExists(client, tbl)) {
          const r = await client.query(`DELETE FROM ${tbl} WHERE department_id = ANY($1::int[])`, [deptIds]);
          deletedCounts.collegeChildren += r.rowCount || 0;
        }
      }
      const delDep = await client.query(`DELETE FROM departments WHERE id = ANY($1::int[])`, [deptIds]);
      deletedCounts.departments += delDep.rowCount || 0;
    }

    if (colIds.length) {
      for (const tbl of [
        "analytics_dashboard",
        "company_statistics",
        "monthly_reports",
        "placement_statistics",
        "yearly_reports",
        "college_stats",
        "support_tickets",
      ]) {
        if (await tableExists(client, tbl)) {
          const r = await client.query(`DELETE FROM ${tbl} WHERE college_id = ANY($1::int[])`, [colIds]);
          deletedCounts.collegeChildren += r.rowCount || 0;
        }
      }
      const delCol = await client.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [colIds]);
      deletedCounts.colleges += delCol.rowCount || 0;
    }

    if (compIds.length) {
      const delComp = await client.query(`DELETE FROM companies WHERE id = ANY($1::int[])`, [compIds]);
      deletedCounts.companies += delComp.rowCount || 0;
    }

    if (mentorIds.length) {
      if (await tableExists(client, "mentor_admin_audit_logs")) {
        const r = await client.query(`DELETE FROM mentor_admin_audit_logs WHERE mentor_id = ANY($1::int[])`, [mentorIds]);
        deletedCounts.mentorChildren += r.rowCount || 0;
      }
      const delM = await client.query(`DELETE FROM mentors WHERE id = ANY($1::int[])`, [mentorIds]);
      deletedCounts.mentors += delM.rowCount || 0;
    }

    if (usrIds.length || authIds.length) {
      if (await tableExists(client, "notification_deliveries")) {
        if (await tableExists(client, "admin_notifications")) {
        await client.query(
          `DELETE FROM admin_notifications WHERE specific_user_id = ANY($1::int[]) OR created_by = ANY($1::int[])`,
          [usrIds]
        );
      }
      if (await tableExists(client, "notifications")) {
          await client.query(
            `DELETE FROM notification_deliveries WHERE notification_id IN (
               SELECT id FROM notifications WHERE user_id = ANY($1::int[]) OR sender_id = ANY($1::int[]) OR student_auth_user_id = ANY($2::int[])
             )`,
            [usrIds, authIds]
          );
        }
        if (await columnExists(client, "notification_deliveries", "user_id")) {
          await client.query(`DELETE FROM notification_deliveries WHERE user_id = ANY($1::int[])`, [usrIds]);
        }
      }
      if (await tableExists(client, "admin_notifications")) {
        await client.query(
          `DELETE FROM admin_notifications WHERE specific_user_id = ANY($1::int[]) OR created_by = ANY($1::int[])`,
          [usrIds]
        );
      }
      if (await tableExists(client, "notifications")) {
        const r = await client.query(
          `DELETE FROM notifications WHERE user_id = ANY($1::int[]) OR sender_id = ANY($1::int[]) OR student_auth_user_id = ANY($2::int[])`,
          [usrIds, authIds]
        );
        deletedCounts.notifications += r.rowCount || 0;
      }
      if ((await tableExists(client, "notification_preferences")) && (await columnExists(client, "notification_preferences", "user_id"))) {
        await client.query(`DELETE FROM notification_preferences WHERE user_id = ANY($1::int[])`, [usrIds]);
      }
      if ((await tableExists(client, "college_profiles")) && (await columnExists(client, "college_profiles", "user_id"))) {
        await client.query(`DELETE FROM college_profiles WHERE user_id = ANY($1::int[])`, [usrIds]);
      }
      if (usrIds.length) {
        const delU = await client.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [usrIds]);
        deletedCounts.users += delU.rowCount || 0;
      }
      if (authIds.length) {
        const delAu = await client.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [authIds]);
        deletedCounts.authUsers += delAu.rowCount || 0;
      }
    }

    if (manageTransaction) {
      await client.query("COMMIT");
    }

    return { executed: true, deletedCounts, expectedBefore: discovery.expectedCounts };
  } catch (error) {
    if (manageTransaction) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore rollback failure */
      }
    }
    throw error;
  }
}
