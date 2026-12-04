import * as StudentModel from '../models/studentModel.js';
import { sanitizeInput } from '../validators/student.validator.js';
import { pool } from '../config/db.js';
import { sendTemplatedEmail } from './emailService.js';
import { renderWelcomeEmail } from '../templates/welcomeEmail.js';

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
  if (!data.studentCode && !data.enrollmentNo) { data.studentCode = await StudentModel.generateUniqueStudentCode(data.collegeId || null); data.enrollmentNo = data.studentCode; } else { data.studentCode = (data.studentCode || data.enrollmentNo).trim().toUpperCase(); data.enrollmentNo = (data.enrollmentNo || data.studentCode).trim().toUpperCase(); }
  const duplicate = await StudentModel.checkDuplicate(data.enrollmentNo, data.email, null, data.collegeId || null, data.studentCode);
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

  if (student?.email) {
    sendTemplatedEmail({
      to: student.email,
      template: renderWelcomeEmail({
        name: student.name || data.name || 'Student',
        role: 'student',
        collegeName: data.college || '',
        loginUrl: '/student/login',
      }),
      module: 'college',
      eventType: 'student_registration_confirmation',
      idempotencyKey: student.id ? `college-student-enrolled:${student.id}` : null,
      metadata: { studentId: student.id, collegeId: data.collegeId || null },
    }).catch((err) => console.warn('[student.service] Enrollment email deferred:', err.message));
  }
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

  const [
    nominationsRes,
    studentNomsRes,
    jobAppsRes,
    interviewsRes,
    companyInterviewsRes,
    offersRes,
  ] = await Promise.all([
    pool.query(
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
    ),
    pool.query(
      `SELECT
         sn.id,
         sn.drive_id,
         COALESCE(NULLIF(TRIM(sn.company_name), ''), c.name, pd.company) AS company,
         COALESCE(NULLIF(TRIM(sn.role), ''), pd.role, 'Software Engineer') AS role,
         COALESCE(sn.package::text, pd.package, 'Competitive') AS ctc,
         sn.nomination_date AS applied_date,
         COALESCE(ss.status, sn.status) AS status,
         ss.round,
         ss.remarks AS round_feedback
       FROM student_nominations sn
       LEFT JOIN shortlisted_students ss ON ss.nomination_id = sn.id AND ss.student_id = sn.student_id
       LEFT JOIN companies c ON c.id = sn.company_id
       LEFT JOIN placement_drives pd ON pd.id = sn.drive_id
       WHERE sn.student_id = $1
       ORDER BY sn.nomination_date DESC NULLS LAST, sn.id DESC`,
      [studentId]
    ),
    pool.query(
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
    ),
    pool.query(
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
    ),
    pool.query(
      `SELECT
         i.id,
         COALESCE(c.name, rd.title, 'Hiring Partner') AS company_name,
         COALESCE(NULLIF(TRIM(rd.job_title), ''), rd.title, i.title, 'Software Engineer') AS job_title,
         COALESCE(NULLIF(TRIM(rd.salary_package), ''), 'Competitive') AS ctc,
         COALESCE(NULLIF(TRIM(i.title), ''), NULLIF(TRIM(i.interview_type), ''), 'Interview Round') AS round_name,
         COALESCE(i.scheduled_at, i.created_at) AS date,
         i.status,
         i.result,
         i.feedback
       FROM interviews i
       LEFT JOIN student_drive_progress sdp ON sdp.id = i.application_id
       LEFT JOIN recruitment_drives rd ON rd.id = COALESCE(i.drive_id, sdp.drive_id)
       LEFT JOIN companies c ON c.id = rd.company_id
       WHERE COALESCE(i.student_id, sdp.student_id) = $1
       ORDER BY i.scheduled_at DESC NULLS LAST, i.id DESC`,
      [studentId]
    ),
    pool.query(
      `SELECT
         o.id,
         COALESCE(c.name, rd.title, 'Hiring Partner') AS company,
         COALESCE(NULLIF(TRIM(o.job_title), ''), NULLIF(TRIM(rd.job_title), ''), rd.title, 'Software Engineer') AS role,
         COALESCE(NULLIF(TRIM(o.salary), ''), NULLIF(TRIM(o.package), ''), 'Competitive') AS ctc,
         COALESCE(o.status, LOWER(o.offer_status), 'pending') AS status,
         o.joining_date,
         o.created_at AS applied_date
       FROM offers o
       LEFT JOIN recruitment_drives rd ON rd.id = o.drive_id
       LEFT JOIN companies c ON c.id = COALESCE(o.company_id, rd.company_id)
       WHERE o.student_id = $1
       ORDER BY o.created_at DESC NULLS LAST, o.id DESC`,
      [studentId]
    ),
  ]);

  const placements = [];
  const findByCompany = (name) => {
    const key = String(name || '').trim().toLowerCase();
    return key
      ? placements.find((p) => String(p.company || '').trim().toLowerCase() === key)
      : null;
  };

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

  // Add offers table entries
  for (const offer of offersRes.rows) {
    const offerStatusLower = String(offer.status || '').toLowerCase();
    const mappedStatus = offerStatusLower === 'accepted'
      ? 'Placed'
      : offerStatusLower === 'declined' || offerStatusLower === 'rejected'
      ? 'Rejected'
      : 'Offer Extended';
    const existing = findByCompany(offer.company);
    if (existing) {
      if (mappedStatus === 'Placed' || existing.status !== 'Placed') {
        existing.status = mappedStatus;
      }
      if (existing.ctc === 'Competitive' && offer.ctc) existing.ctc = offer.ctc;
      if (offer.role) existing.role = offer.role;
    } else {
      placements.push({
        id: `offer-${offer.id}`,
        company: offer.company,
        role: offer.role,
        ctc: offer.ctc,
        appliedDate: offer.applied_date,
        status: mappedStatus,
        rounds: [],
      });
    }
  }

  // Add student_nominations + shortlisted_students entries
  for (const row of studentNomsRes.rows) {
    const rawStatus = String(row.status || '').toLowerCase();
    const mappedStatus =
      rawStatus === 'selected' || rawStatus === 'placed'
        ? 'Placed'
        : rawStatus === 'shortlisted'
        ? 'Interview Scheduled'
        : rawStatus === 'rejected' || rawStatus === 'withdrawn'
        ? 'Rejected'
        : 'Applied';
    const rounds = row.round
      ? [{
          roundName: row.round,
          status: rawStatus === 'selected' || rawStatus === 'placed' ? 'Cleared' : rawStatus === 'shortlisted' ? 'Scheduled' : 'Pending',
          date: row.applied_date,
          feedback: row.round_feedback || 'Shortlist stage updated by college placement cell.',
        }]
      : [];

    const existing = findByCompany(row.company);
    if (existing) {
      if (rounds.length) existing.rounds.push(...rounds);
      if (existing.status === 'Applied' && mappedStatus !== 'Applied') {
        existing.status = mappedStatus;
      }
    } else if (row.company) {
      placements.push({
        id: `nom-${row.id}`,
        company: row.company,
        role: row.role || 'Software Engineer',
        ctc: row.ctc && !String(row.ctc).includes('LPA') && /^\d+(\.\d+)?$/.test(String(row.ctc).trim())
          ? `${row.ctc} LPA`
          : (row.ctc || 'Competitive'),
        appliedDate: row.applied_date,
        status: mappedStatus,
        rounds,
      });
    }
  }

  // Add drive nominations (drive_nominations + drive_shortlists)
  for (const row of nominationsRes.rows) {
    const isShortlisted = row.status === 'Shortlisted';
    const status = isShortlisted ? 'Interview Scheduled' : (row.status === 'Approved' || row.status === 'Nominated' ? 'Applied' : row.status);
    const rounds = row.round ? [{
      roundName: row.round,
      status: isShortlisted ? 'Scheduled' : 'Pending',
      date: row.applied_date,
      feedback: 'Nomination verified. Shortlisted for technical interview round.',
    }] : [];

    const existing = findByCompany(row.company);
    if (existing) {
      if (rounds.length) existing.rounds.push(...rounds);
    } else {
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
  }

  // Add job applications
  for (const app of jobAppsRes.rows) {
    if (!findByCompany(app.company)) {
      placements.push({
        id: `app-${app.id}`,
        company: app.company,
        role: app.role || 'Software Engineer',
        ctc: app.ctc || 'Competitive',
        appliedDate: app.applied_date,
        status: app.status === 'SHORTLISTED' ? 'Interview Scheduled' : (app.status === 'APPLIED' ? 'Applied' : app.status),
        rounds: [],
      });
    }
  }

  // Merge placement_interviews rounds
  for (const interview of interviewsRes.rows) {
    const round = {
      roundName: interview.round_name || 'Technical Round',
      status: interview.status === 'SCHEDULED' ? 'Scheduled' : (interview.status === 'COMPLETED' ? 'Cleared' : interview.status || 'Pending'),
      date: interview.date,
      feedback: interview.feedback || 'Technical interview round scheduled.',
    };
    const existing = findByCompany(interview.company_name);
    if (existing) {
      existing.rounds.push(round);
      if (existing.status === 'Applied') existing.status = 'Interview Scheduled';
    } else if (interview.company_name) {
      placements.push({
        id: `pi-${interview.id}`,
        company: interview.company_name,
        role: interview.job_title || 'Software Engineer',
        ctc: 'Competitive',
        appliedDate: interview.date,
        status: 'Interview Scheduled',
        rounds: [round],
      });
    }
  }

  // Merge company-scheduled interviews (interviews table)
  for (const iv of companyInterviewsRes.rows) {
    const normStatus = String(iv.result || iv.status || '').toLowerCase();
    const mappedRoundStatus =
      normStatus.includes('pass') || normStatus.includes('select') || normStatus === 'completed' || normStatus === 'cleared'
        ? 'Cleared'
        : normStatus.includes('fail') || normStatus.includes('reject')
        ? 'Rejected'
        : normStatus.includes('sched') || normStatus.includes('confirm') || normStatus === 'pending'
        ? 'Scheduled'
        : (iv.status || 'Scheduled');

    const round = {
      roundName: iv.round_name || 'Interview Round',
      status: mappedRoundStatus,
      date: iv.date,
      feedback: iv.feedback || 'Interview scheduled by recruiter.',
    };
    const existing = findByCompany(iv.company_name);
    if (existing) {
      existing.rounds.push(round);
      if (existing.status === 'Applied') existing.status = 'Interview Scheduled';
    } else if (iv.company_name) {
      placements.push({
        id: `iv-${iv.id}`,
        company: iv.company_name,
        role: iv.job_title || 'Software Engineer',
        ctc: iv.ctc || 'Competitive',
        appliedDate: iv.date,
        status: mappedRoundStatus === 'Rejected' ? 'Rejected' : 'Interview Scheduled',
        rounds: [round],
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
