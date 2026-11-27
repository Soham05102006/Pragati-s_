import { pool } from "../config/db.js";

const resolveStudent = async (user) => {
  if (!user) return null;
  const rawId = user.id ?? user.userId ?? user.uid ?? user.studentId;
  const numericId = parseInt(rawId, 10);
  if (!Number.isSafeInteger(numericId)) return null;

  // 1. Try matching by students.user_id (standard authenticated token identity)
  const byUser = await pool.query('SELECT * FROM students WHERE user_id = $1 LIMIT 1', [numericId]);
  if (byUser.rows[0]) return byUser.rows[0];

  // 2. Try matching by students.id directly
  const byId = await pool.query('SELECT * FROM students WHERE id = $1 LIMIT 1', [numericId]);
  return byId.rows[0] || null;
};

export const getStudentProfile = async (req, res) => {
  try {
    const student = await resolveStudent(req.user || { id: 1 });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found",
      });
    }

    const profileRes = await pool.query(
      `SELECT sp.*,
              s.name, s.email, s.phone, s.department, s.course, s.semester, s.batch,
              s.cgpa, s.placement_status, s.address, s.linkedin, s.github, s.profile_image
       FROM students s
       LEFT JOIN student_profiles sp ON sp.student_id = s.id
       WHERE s.id = $1`,
      [student.id]
    );

    res.status(200).json({
      success: true,
      data: profileRes.rows[0] || null,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch profile",
    });
  }
};

export const updateStudentProfile = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const student = await resolveStudent(req.user || { id: 1 });
    if (!student) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    const {
      name,
      phone,
      city,
      department,
      cgpa,
      skills,
      bio,
      avatarUrl,
      addressLine1,
      state,
      country,
      pincode
    } = req.body || {};

    let parsedCgpa = cgpa;
    if (cgpa === "") parsedCgpa = null;
    else if (cgpa !== undefined && cgpa !== null) parsedCgpa = Number(cgpa);

    // 1. Update core students table
    await client.query(
      `UPDATE students SET
         name = COALESCE($1, name),
         phone = COALESCE($2, phone),
         department = COALESCE($3, department),
         cgpa = COALESCE($4, cgpa),
         updated_at = NOW()
       WHERE id = $5`,
      [name || null, phone || null, department || null, parsedCgpa !== undefined ? parsedCgpa : null, student.id]
    );

    // 2. Upsert into student_profiles
    await client.query(
      `INSERT INTO student_profiles (student_id, city, bio, avatar_url, address_line1, state, country, pincode, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (student_id) DO UPDATE SET
         city = COALESCE(EXCLUDED.city, student_profiles.city),
         bio = COALESCE(EXCLUDED.bio, student_profiles.bio),
         avatar_url = COALESCE(EXCLUDED.avatar_url, student_profiles.avatar_url),
         address_line1 = COALESCE(EXCLUDED.address_line1, student_profiles.address_line1),
         state = COALESCE(EXCLUDED.state, student_profiles.state),
         country = COALESCE(EXCLUDED.country, student_profiles.country),
         pincode = COALESCE(EXCLUDED.pincode, student_profiles.pincode),
         updated_at = NOW()`,
      [student.id, city || null, bio || null, avatarUrl || null, addressLine1 || null, state || null, country || null, pincode || null]
    );

    // 3. Update student_skills if provided
    if (Array.isArray(skills) && skills.length > 0) {
      for (const skill of skills) {
        const skillName = typeof skill === 'string' ? skill : skill?.skill_name || skill?.name;
        if (skillName) {
          await client.query(
            `INSERT INTO student_skills (student_id, skill_name)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [student.id, skillName]
          );
        }
      }
    }

    await client.query('COMMIT');

    const result = await pool.query(
      `SELECT sp.*,
              s.name, s.email, s.phone, s.department, s.course, s.semester, s.batch,
              s.cgpa, s.placement_status, s.address, s.linkedin, s.github, s.profile_image
       FROM students s
       LEFT JOIN student_profiles sp ON sp.student_id = s.id
       WHERE s.id = $1`,
      [student.id]
    );

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message
    });
  } finally {
    client.release();
  }
};
