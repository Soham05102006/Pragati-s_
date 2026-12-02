import * as StudentModel from '../models/studentModel.js';
import { sanitizeInput } from '../validators/student.validator.js';
import { pool } from '../config/db.js';

// ─── Get all students ─────────────────────────────────────────────────────────
export const getStudents = async (filters = {}, pagination = {}) => {
  const { students, total, page, pageSize } = await StudentModel.getAllStudents(filters, pagination);
  return {
    success:    true,
    data:       students,
    pagination: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
  };
};

// ─── Get single student ───────────────────────────────────────────────────────
export const getStudent = async (id) => {
  const student = await StudentModel.getStudentById(id);
  if (!student) return { success: false, message: 'Student not found' };
  return { success: true, data: student };
};

// ─── Add new student ──────────────────────────────────────────────────────────
export const addStudent = async (rawData) => {
  const data   = sanitizeInput(rawData);
  const skills = Array.isArray(data.skills) ? data.skills : [];

  // Check duplicates
  const duplicate = await StudentModel.checkDuplicate(data.enrollmentNo, data.email);
  if (duplicate) {
    const cleanEnrollment = (data.enrollmentNo || '').trim().toLowerCase();
    const cleanEmail = (data.email || '').trim().toLowerCase();
    const dupEnrollment = (duplicate.enrollment_no || '').trim().toLowerCase();
    const dupEmail = (duplicate.email || '').trim().toLowerCase();

    const isEnrollmentMatch = cleanEnrollment && dupEnrollment && cleanEnrollment === dupEnrollment;
    const isEmailMatch = cleanEmail && dupEmail && cleanEmail === dupEmail;

    let message = 'A student with this enrollment number or email already exists';
    let conflictField = 'enrollmentNo';

    if (isEnrollmentMatch && isEmailMatch) {
      message = `A student with enrollment number "${data.enrollmentNo}" and email "${data.email}" already exists.`;
      conflictField = 'enrollmentNo';
    } else if (isEnrollmentMatch) {
      message = `A student with enrollment number "${data.enrollmentNo}" already exists.`;
      conflictField = 'enrollmentNo';
    } else if (isEmailMatch) {
      message = `A student with email "${data.email}" already exists.`;
      conflictField = 'email';
    }

    return { success: false, message, conflictField };
  }

  const student = await StudentModel.createStudent(data, skills);
  return { success: true, data: student, message: 'Student created successfully' };
};

// ─── Edit student ─────────────────────────────────────────────────────────────
export const editStudent = async (id, rawData) => {
  const data   = sanitizeInput(rawData);
  const skills = data.skills !== undefined ? (Array.isArray(data.skills) ? data.skills : []) : undefined;

  // Check duplicates (excluding self)
  if (data.enrollmentNo || data.email) {
    const duplicate = await StudentModel.checkDuplicate(
      data.enrollmentNo || '', data.email || '', id
    );
    if (duplicate) {
      const cleanEnrollment = (data.enrollmentNo || '').trim().toLowerCase();
      const cleanEmail = (data.email || '').trim().toLowerCase();
      const dupEnrollment = (duplicate.enrollment_no || '').trim().toLowerCase();
      const dupEmail = (duplicate.email || '').trim().toLowerCase();

      const isEnrollmentMatch = cleanEnrollment && dupEnrollment && cleanEnrollment === dupEnrollment;
      const isEmailMatch = cleanEmail && dupEmail && cleanEmail === dupEmail;

      let message = 'A student with this enrollment number or email already exists';
      let conflictField = 'enrollmentNo';

      if (isEnrollmentMatch && isEmailMatch) {
        message = `A student with enrollment number "${data.enrollmentNo}" and email "${data.email}" already exists.`;
      } else if (isEnrollmentMatch) {
        message = `A student with enrollment number "${data.enrollmentNo}" already exists.`;
      } else if (isEmailMatch) {
        message = `A student with email "${data.email}" already exists.`;
        conflictField = 'email';
      }

      return { success: false, message, conflictField };
    }
  }

  const student = await StudentModel.updateStudent(id, data, skills);
  if (!student) return { success: false, message: 'Student not found' };
  return { success: true, data: student, message: 'Student updated successfully' };
};

// ─── Remove student ───────────────────────────────────────────────────────────
export const removeStudent = async (id) => {
  const deleted = await StudentModel.deleteStudent(id);
  if (!deleted) return { success: false, message: 'Student not found' };
  return { success: true, message: 'Student deleted successfully' };
};

// ─── Search students ──────────────────────────────────────────────────────────
export const searchStudents = async (query, options = {}) => {
  const { page, pageSize, ...extraFilters } = options;
  return getStudents({ search: query, ...extraFilters }, { page, pageSize });
};

// ─── Filter students ──────────────────────────────────────────────────────────
export const filterStudents = async (filters, pagination = {}) => {
  return getStudents(filters, pagination);
};

// ─── Get student statistics ───────────────────────────────────────────────────
export const getStatistics = async (college = null, collegeId = null) => {
  const stats = await StudentModel.getStudentStatistics(college, collegeId);
  return { success: true, data: stats };
};

// ─── Academic details ─────────────────────────────────────────────────────────
export const getAcademicDetails = async (studentId) => {
  const exists = await StudentModel.getStudentById(studentId);
  if (!exists) return { success: false, message: 'Student not found' };

  const academic = await StudentModel.getAcademicDetails(studentId);
  const semesters = Array.isArray(academic?.semesters) ? academic.semesters : [];

  return {
    success: true,
    data: {
      ...(academic || {}),
      studentId: exists.id,
      name: exists.name,
      cgpa: exists.cgpa,
      semester: exists.semester,
      course: exists.course,
      department: exists.department,
      batch: exists.batch,
      tenth_percentage: academic?.tenth_percentage || null,
      twelfth_percentage: academic?.twelfth_percentage || null,
      backlogs: academic?.backlogs ?? 0,
      active_backlogs: academic?.active_backlogs ?? 0,
      semesters,
      academicPerformance: semesters,
    },
  };
};

export const updateAcademicDetails = async (studentId, data) => {
  const exists = await StudentModel.getStudentById(studentId);
  if (!exists) return { success: false, message: 'Student not found' };

  const academic = await StudentModel.upsertAcademicDetails(studentId, data);
  return { success: true, data: academic, message: 'Academic details updated' };
};

// ─── Placement History ────────────────────────────────────────────────────────
export const getPlacementHistory = async (studentId) => {
  const student = await StudentModel.getStudentById(studentId);
  if (!student) return { success: false, message: 'Student not found' };

  // Query nominations + drives + shortlists
  const nominationsRes = await pool.query(
    `SELECT
       dn.id,
       dn.drive_id,
       pd.company,
       pd.role,
       pd.package AS ctc,
       dn.nominated_at AS applied_date,
       COALESCE(ds.status, dn.status) AS status,
       ds.round
     FROM drive_nominations dn
     JOIN placement_drives pd ON pd.id = dn.drive_id
     LEFT JOIN drive_shortlists ds ON ds.drive_id = dn.drive_id AND ds.student_id = dn.student_id
     WHERE dn.student_id = $1
     ORDER BY dn.nominated_at DESC`,
    [studentId]
  );

  // Query direct job_applications
  const jobAppsRes = await pool.query(
    `SELECT
       ja.id,
       ja.company_name AS company,
       ja.job_title AS role,
       'Competitive' AS ctc,
       ja.applied_date,
       ja.status
     FROM job_applications ja
     WHERE ja.student_id = $1
     ORDER BY ja.applied_date DESC`,
    [studentId]
  );

  // Query placement_interviews
  const interviewsRes = await pool.query(
    `SELECT
       pi.id,
       pi.company_name,
       pi.job_title,
       pi.type AS round_name,
       pi.date_time AS date,
       pi.status,
       pi.feedback
     FROM placement_interviews pi
     WHERE pi.student_id = $1
     ORDER BY pi.date_time DESC`,
    [studentId]
  );

  const placements = [];

  // If student is marked Placed with placedAt, include that placed offer
  if (student.placementStatus === 'Placed' && student.placedAt) {
    placements.push({
      id: `placed-${student.id}`,
      company: student.placedAt,
      role: student.course ? `${student.course} Graduate Trainee` : 'Software Engineer',
      ctc: student.package || 'Competitive',
      appliedDate: student.updatedAt || student.createdAt || new Date().toISOString(),
      status: 'Placed',
      rounds: [],
    });
  }

  // Add drive nominations
  for (const row of nominationsRes.rows) {
    const isShortlisted = row.status === 'Shortlisted';
    const status = isShortlisted ? 'Interview Scheduled' : (row.status === 'Approved' || row.status === 'Nominated' ? 'Applied' : row.status);
    const rounds = row.round ? [{
      roundName: row.round,
      status: isShortlisted ? 'Scheduled' : 'Pending',
      date: row.applied_date,
      feedback: 'Nomination verified. Shortlisted for technical interview round.',
    }] : [];

    placements.push({
      id: `drive-${row.id}`,
      company: row.company,
      role: row.role || 'Software Engineer',
      ctc: row.ctc || 'Competitive',
      appliedDate: row.applied_date,
      status,
      rounds,
    });
  }

  // Add job applications if not duplicate of drive company
  for (const app of jobAppsRes.rows) {
    if (!placements.some((p) => p.company && p.company.toLowerCase() === app.company.toLowerCase())) {
      const interview = interviewsRes.rows.find((i) => i.company_name && i.company_name.toLowerCase() === app.company.toLowerCase());
      const rounds = interview ? [{
        roundName: interview.round_name || 'Technical Round',
        status: interview.status === 'SCHEDULED' ? 'Scheduled' : (interview.status === 'COMPLETED' ? 'Cleared' : 'Pending'),
        date: interview.date,
        feedback: interview.feedback || 'Technical interview round scheduled.',
      }] : [];

      placements.push({
        id: `app-${app.id}`,
        company: app.company,
        role: app.role || 'Software Engineer',
        ctc: app.ctc || 'Competitive',
        appliedDate: app.applied_date,
        status: app.status === 'SHORTLISTED' ? 'Interview Scheduled' : (app.status === 'APPLIED' ? 'Applied' : app.status),
        rounds,
      });
    }
  }

  return { success: true, data: placements };
};

// ─── Skills ───────────────────────────────────────────────────────────────────
export const getStudentSkills = async (studentId) => {
  const exists = await StudentModel.getStudentById(studentId);
  if (!exists) return { success: false, message: 'Student not found' };

  const skills = await StudentModel.getStudentSkills(studentId);
  return { success: true, data: skills };
};

export const addStudentSkill = async (studentId, skillName) => {
  const exists = await StudentModel.getStudentById(studentId);
  if (!exists) return { success: false, message: 'Student not found' };

  const skill = await StudentModel.addStudentSkill(studentId, skillName);
  return { success: true, data: skill, message: 'Skill added successfully' };
};

export const deleteStudentSkill = async (studentId, skillId) => {
  const deleted = await StudentModel.deleteStudentSkill(studentId, skillId);
  if (!deleted) return { success: false, message: 'Skill not found' };
  return { success: true, message: 'Skill deleted successfully' };
};
