import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../config/db.js";
import { updatePlacementDrive } from "../models/placementDriveModel.js";

test("placement drive update persists form fields and reindexes edited rounds", async () => {
  const originalConnect = pool.connect;
  const originalQuery = pool.query;
  const statements = [];
  const roundValues = [];
  let updateValues;
  let eligibilityValues;
  const persistedDrive = {
    id: 11,
    company: "Example Corp",
    role: "Senior Engineer",
    package: "20 LPA",
    drive_date: "2026-10-15",
    deadline: "2026-10-10",
    status: "Open",
    location: "Pune",
    hiring_process: "Technical interview",
    cgpa_cutoff: "8.0",
    allowed_branches: ["Computer Science"],
    eligible_courses: ["M.Tech"],
    eligible_batches: ["2027"],
    skills: "Node.js",
    rounds: [],
  };

  pool.connect = async () => ({
    query: async (sql, values = []) => {
      statements.push(sql);
      if (sql.startsWith("UPDATE placement_drives")) {
        updateValues = values;
        return { rows: [{ id: 11 }] };
      }
      if (sql.includes("INSERT INTO drive_eligibility")) {
        eligibilityValues = values;
        return { rows: [] };
      }
      if (sql.includes("INSERT INTO interview_rounds")) {
        roundValues.push(values);
        return { rows: [] };
      }
      return { rows: [] };
    },
    release: () => {},
  });
  pool.query = async (sql, values = []) => {
    statements.push(sql);
    assert.match(sql, /WHERE pd\.id = \$1/);
    assert.deepEqual(values, [11]);
    return { rows: [persistedDrive] };
  };

  try {
    const updatedDrive = await updatePlacementDrive(11, {
      company: "Example Corp",
      role: "Senior Engineer",
      package: "20 LPA",
      drive_date: "2026-10-15",
      deadline: "2026-10-10",
      status: "Open",
      location: "Pune",
      hiring_process: "Technical interview",
      eligibility: {
        department: ["Computer Science"],
        course: ["M.Tech"],
        batch: ["2027"],
        cgpa: 8,
        skills: "Node.js",
      },
      rounds: [
        { name: "Technical", description: "Coding interview", order: 2 },
        { name: "HR", description: "Final interview", order: 4 },
      ],
    });

    assert.equal(updatedDrive, persistedDrive);
    assert.deepEqual(updateValues, [
      "Example Corp",
      "Senior Engineer",
      "20 LPA",
      "2026-10-15",
      "2026-10-10",
      "Open",
      "Pune",
      "Technical interview",
      11,
    ]);
    assert.deepEqual(eligibilityValues, [
      11,
      8,
      ["Computer Science"],
      ["M.Tech"],
      ["2027"],
      "Node.js",
    ]);
    const roundStatements = statements.filter((sql) =>
      sql.includes("INSERT INTO interview_rounds")
    );
    assert.equal(roundStatements.length, 2);
    assert.deepEqual(roundValues, [
      [11, "Technical", "Coding interview", 1],
      [11, "HR", "Final interview", 2],
    ]);
    assert.ok(statements.some((sql) => sql.includes("DELETE FROM interview_rounds")));
    assert.ok(statements.includes("COMMIT"));
  } finally {
    pool.connect = originalConnect;
    pool.query = originalQuery;
  }
});
