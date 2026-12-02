import { pool } from "../config/db.js";

export const SQL_DRIVE_STATUS_CASE = `
CASE 
  WHEN pd.status IN ('Active', 'Open', 'Upcoming') 
       AND pd.drive_date < CURRENT_DATE 
  THEN 'Completed'
  ELSE pd.status
END`;

const BASE_DRIVE_QUERY = `
  SELECT 
    pd.id,
    pd.college_id,
    pd.company,
    pd.role,
    pd.package,
    TO_CHAR(pd.drive_date, 'YYYY-MM-DD') AS drive_date,
    TO_CHAR(pd.deadline, 'YYYY-MM-DD') AS deadline,
    pd.location,
    pd.hiring_process,
    ${SQL_DRIVE_STATUS_CASE} AS status,
    pd.created_at,
    pd.updated_at,
    de.cgpa_cutoff,
    de.allowed_branches,
    de.eligible_courses,
    de.eligible_batches,
    de.skills,
    COALESCE(ds.total_applied, 0) AS total_applied,
    COALESCE(ds.total_selected, 0) AS total_selected,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', ir.id,
            'name', ir.round_name,
            'round_name', ir.round_name,
            'description', ir.description,
            'round_order', ir.round_order,
            'order', ir.round_order
          ) ORDER BY ir.round_order ASC
        )
        FROM interview_rounds ir
        WHERE ir.drive_id = pd.id
      ),
      '[]'::json
    ) AS rounds
  FROM placement_drives pd
  LEFT JOIN drive_eligibility de ON pd.id = de.drive_id
  LEFT JOIN drive_statistics ds ON pd.id = ds.drive_id
`;

export const getAllPlacementDrives = async ({ collegeId = null } = {}) => {
  const params = [];
  let whereClause = "";
  if (collegeId !== null && collegeId !== undefined) {
    params.push(Number(collegeId));
    whereClause = "WHERE (pd.college_id = $1 OR pd.college_id IS NULL)";
  }
  const result = await pool.query(
    `${BASE_DRIVE_QUERY} ${whereClause} ORDER BY pd.drive_date DESC`,
    params
  );
  return result.rows;
};

export const getPlacementDriveById = async (id) => {
  const result = await pool.query(
    `${BASE_DRIVE_QUERY} WHERE pd.id = $1`,
    [id]
  );
  return result.rows[0];
};

export const createPlacementDrive = async (data) => {
  const {
    college_id = null,
    company,
    role,
    package: pkg,
    drive_date,
    deadline,
    status,
    location,
    hiring_process,
    eligibility,
    rounds,
  } = data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const driveResult = await client.query(
      `INSERT INTO placement_drives
      (college_id, company, role, package, drive_date, deadline, status, location, hiring_process)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        college_id ?? null,
        company,
        role,
        pkg,
        drive_date,
        deadline,
        status || "Upcoming",
        location || "Bangalore",
        hiring_process || "",
      ]
    );

    const newDrive = driveResult.rows[0];

    // Insert Eligibility if provided
    if (eligibility) {
      const cgpa = eligibility.cgpa !== undefined ? eligibility.cgpa : 6.0;
      let branches = eligibility.department || [];
      if (typeof branches === "string") {
        branches = branches.split(",").map((b) => b.trim());
      }
      await client.query(
        `INSERT INTO drive_eligibility
           (drive_id, cgpa_cutoff, allowed_branches, eligible_courses, eligible_batches, skills)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (drive_id) DO NOTHING`,
        [
          newDrive.id,
          cgpa,
          branches,
          eligibility.course || [],
          eligibility.batch || [],
          eligibility.skills || "",
        ]
      );
    }

    // Insert Rounds if provided
    if (Array.isArray(rounds) && rounds.length > 0) {
      for (let i = 0; i < rounds.length; i++) {
        const r = rounds[i];
        const roundName = r.round_name || r.name || `Round ${i + 1}`;
        const desc = r.description || "";
        const order = r.round_order || r.order || (i + 1);
        await client.query(
          `INSERT INTO interview_rounds (drive_id, round_name, description, round_order)
           VALUES ($1, $2, $3, $4)`,
          [newDrive.id, roundName, desc, order]
        );
      }
    }

    // Initialize statistics
    await client.query(
      `INSERT INTO drive_statistics (drive_id, total_applied, total_selected)
       VALUES ($1, 0, 0)
       ON CONFLICT (drive_id) DO NOTHING`,
      [newDrive.id]
    );

    await client.query("COMMIT");

    return await getPlacementDriveById(newDrive.id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

export const updatePlacementDrive = async (id, data) => {
  const {
    company,
    role,
    package: pkg,
    drive_date,
    deadline,
    status,
    location,
    hiring_process,
    eligibility,
    rounds,
  } = data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const setClauses = [];
    const values = [];
    let idx = 1;

    if (company !== undefined) { setClauses.push(`company = $${idx++}`); values.push(company); }
    if (role !== undefined) { setClauses.push(`role = $${idx++}`); values.push(role); }
    if (pkg !== undefined) { setClauses.push(`package = $${idx++}`); values.push(pkg); }
    if (drive_date !== undefined) { setClauses.push(`drive_date = $${idx++}`); values.push(drive_date); }
    if (deadline !== undefined) { setClauses.push(`deadline = $${idx++}`); values.push(deadline); }
    if (status !== undefined) { setClauses.push(`status = $${idx++}`); values.push(status); }
    if (location !== undefined) { setClauses.push(`location = $${idx++}`); values.push(location); }
    if (hiring_process !== undefined) { setClauses.push(`hiring_process = $${idx++}`); values.push(hiring_process); }

    let driveResult;
    if (setClauses.length > 0) {
      setClauses.push(`updated_at = CURRENT_TIMESTAMP`);
      values.push(id);
      driveResult = await client.query(
        `UPDATE placement_drives SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING *`,
        values
      );

      if (driveResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return null;
      }
    }

    // Update eligibility if provided
    if (eligibility) {
      const cgpa = eligibility.cgpa !== undefined ? eligibility.cgpa : 6.0;
      let branches = eligibility.department || [];
      if (typeof branches === "string") {
        branches = branches.split(",").map((b) => b.trim());
      }
      await client.query(
        `INSERT INTO drive_eligibility
           (drive_id, cgpa_cutoff, allowed_branches, eligible_courses, eligible_batches, skills)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (drive_id) DO UPDATE SET
           cgpa_cutoff = EXCLUDED.cgpa_cutoff,
           allowed_branches = EXCLUDED.allowed_branches,
           eligible_courses = EXCLUDED.eligible_courses,
           eligible_batches = EXCLUDED.eligible_batches,
           skills = EXCLUDED.skills`,
        [
          id,
          cgpa,
          branches,
          eligibility.course || [],
          eligibility.batch || [],
          eligibility.skills || "",
        ]
      );
    }

    // Upsert rounds (preserve IDs and timestamps)
    if (Array.isArray(rounds)) {
      for (let i = 0; i < rounds.length; i++) {
        const r = rounds[i];
        const roundName = r.round_name || r.name || `Round ${i + 1}`;
        const desc = r.description || "";
        await client.query(
          `INSERT INTO interview_rounds (drive_id, round_name, description, round_order)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (drive_id, round_order)
           DO UPDATE SET round_name = EXCLUDED.round_name,
                         description = EXCLUDED.description`,
          [id, roundName, desc, i + 1]
        );
      }
      await client.query(
        `DELETE FROM interview_rounds WHERE drive_id = $1 AND round_order > $2`,
        [id, rounds.length]
      );
    }

    await client.query("COMMIT");

    return await getPlacementDriveById(id);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

export const deletePlacementDrive = async (id) => {
  const result = await pool.query(
    "DELETE FROM placement_drives WHERE id=$1 RETURNING *",
    [id]
  );

  return result.rows[0];
};

export const searchPlacementDrives = async (query, { collegeId = null } = {}) => {
  const searchPattern = `%${query}%`;
  const params = [searchPattern];
  let collegeFilter = "";
  if (collegeId !== null && collegeId !== undefined) {
    params.push(Number(collegeId));
    collegeFilter = ` AND (pd.college_id = $${params.length} OR pd.college_id IS NULL)`;
  }

  const result = await pool.query(
    `${BASE_DRIVE_QUERY}
     WHERE (pd.company ILIKE $1 OR pd.role ILIKE $1)${collegeFilter}
     ORDER BY pd.drive_date DESC`,
    params
  );

  return result.rows;
};

export const getDriveStatistics = async ({ collegeId = null } = {}) => {
  const params = [];
  let whereClause = "";
  if (collegeId !== null && collegeId !== undefined) {
    params.push(Number(collegeId));
    whereClause = "WHERE (pd.college_id = $1 OR pd.college_id IS NULL)";
  }

  const result = await pool.query(
    `SELECT
      pd.id,
      pd.company,
      pd.role,
      pd.package,
      TO_CHAR(pd.drive_date, 'YYYY-MM-DD') AS drive_date,
      TO_CHAR(pd.deadline, 'YYYY-MM-DD') AS deadline,
      pd.status,
      COALESCE(ds.total_applied,0) AS registered_students,
      0 AS eligible_students,
      COALESCE(ds.total_selected,0) AS selected_students,
      0 AS rejected_students
    FROM placement_drives pd
    LEFT JOIN drive_statistics ds
      ON pd.id = ds.drive_id
    ${whereClause}
    ORDER BY pd.drive_date DESC;`,
    params
  );

  return result.rows;
};
