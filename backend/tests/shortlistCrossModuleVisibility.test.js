import test, { after, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

import { pool } from '../config/db.js';
import {
  mapRecruitmentStageToStatuses,
  syncRecruitmentProgressToCollege,
} from '../services/recruitmentStatusSync.service.js';
import {
  getShortlistedStudents,
  getShortlistById,
  getShortlistByIdScoped,
  updateShortlist,
} from '../models/collegeShortlists.model.js';
import {
  getShortlistedStudentsService,
  getCompanyShortlistService,
  updateShortlistService,
  removeShortlistedStudentService,
} from '../services/collegeShortlists.service.js';
import { getAllNominations } from '../models/collegeNominations.model.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { nominateStudentService } from '../services/collegeNominations.service.js';
import { validateNomination as validateBackendNomination } from '../validators/collegeNominations.validator.js';
import {
  shortlistCandidate,
  rejectCandidate,
  moveCandidateStage,
  bulkShortlistCandidates,
  bulkRejectCandidates,
  bulkMoveCandidatesStage,
} from '../modules/company/services/companyCandidate.service.js';
import {
  createOffer,
  updateOfferStatus,
} from '../modules/company/repositories/companyOffer.repository.js';
import * as companyInterviewService from '../modules/company/services/companyInterview.service.js';
import { respondToOffer } from '../services/studentPlacement.service.js';

import {
  validateShortlist,
  validatePackage,
  validateNomination as validateFrontendNomination,
  validateDuplicateNomination,
} from '../../frontend/src/features/college/student-nomination/validations/studentNominationValidation.js';
import { getStatusStyles } from '../../frontend/src/features/college/student-nomination/constants/studentNominationConstants.js';
import { formatPackage } from '../../frontend/src/features/college/student-nomination/utils/studentNominationHelpers.js';

const NOMINATION_CHECK_STATUSES = new Set([
  'Nominated',
  'Shortlisted',
  'Selected',
  'Rejected',
  'Withdrawn',
]);

const SHORTLIST_CHECK_STATUSES = new Set([
  'Shortlisted',
  'Selected',
  'Rejected',
  'On Hold',
]);

function createStatefulMockDb() {
  const state = {
    unifiedTablesEnabled: true,
    nextShortlistId: 10,
    nextNominationId: 10,
    nextInterviewId: 10,
    nextOfferId: 10,
    recordedQueries: [],
    colleges: [
      { id: 2, name: 'Pragati Institute of Technology', user_id: 50 },
      { id: 3, name: 'External Tenant College', user_id: 51 },
    ],
    companies: [
      { id: 10, name: 'TechCorp Solutions', user_id: 60 },
      { id: 99, name: 'Other Corp', user_id: 61 },
    ],
    users: [
      { id: 50, auth_user_id: 50, email: 'college@pragati.com', full_name: 'Pragati TPO' },
      { id: 60, auth_user_id: 60, email: 'recruiter@techcorp.com', full_name: 'TechCorp Recruiter' },
      { id: 1001, auth_user_id: 1001, email: 'nom.student@pragati.com', full_name: 'Nominated Student' },
      { id: 1002, auth_user_id: 1002, email: 'direct.student@pragati.com', full_name: 'Direct Applicant' },
      { id: 1003, auth_user_id: 1003, email: 'other.student@external.edu', full_name: 'Other College Student' },
    ],
    students: [
      {
        id: 101,
        user_id: 1001,
        college_id: 2,
        name: 'Nominated Student',
        full_name: 'Nominated Student',
        enrollment_no: 'PRG2026001',
        department: 'CSE',
        course: 'B.Tech',
        cgpa: 8.6,
        batch: '2026',
        email: 'nom.student@pragati.com',
        placement_status: 'Eligible',
        placed_at: null,
        package: null,
      },
      {
        id: 102,
        user_id: 1002,
        college_id: 2,
        name: 'Direct Applicant',
        full_name: 'Direct Applicant',
        enrollment_no: 'PRG2026002',
        department: 'IT',
        course: 'B.Tech',
        cgpa: 8.9,
        batch: '2026',
        email: 'direct.student@pragati.com',
        placement_status: 'Eligible',
        placed_at: null,
        package: null,
      },
      {
        id: 201,
        user_id: 1003,
        college_id: 3,
        name: 'Other College Student',
        full_name: 'Other College Student',
        enrollment_no: 'EXT2026001',
        department: 'ECE',
        course: 'B.Tech',
        cgpa: 8.4,
        batch: '2026',
        email: 'other.student@external.edu',
        placement_status: 'Eligible',
        placed_at: null,
        package: null,
      },
    ],
    recruitment_drives: [
      {
        id: 5,
        company_id: 10,
        title: 'Graduate Engineer Drive',
        job_title: 'Software Engineer',
        salary_package: '12 LPA',
      },
      {
        id: 6,
        company_id: 99,
        title: 'Other Corp Drive',
        job_title: 'Systems Analyst',
        salary_package: '9 LPA',
      },
    ],
    student_nominations: [
      {
        id: 1,
        student_id: 101,
        company_id: 10,
        company_name: 'TechCorp Solutions',
        college_id: 2,
        drive_id: 5,
        role: 'Software Engineer',
        package: '12 LPA',
        status: 'Nominated',
        remarks: 'Recommended by TPO',
        nomination_date: new Date('2026-10-01T10:00:00Z'),
        updated_at: new Date('2026-10-01T10:00:00Z'),
      },
      {
        id: 2,
        student_id: 101,
        company_id: 99,
        company_name: 'Other Corp',
        college_id: 2,
        drive_id: 6,
        role: 'Systems Analyst',
        package: '9 LPA',
        status: 'Nominated',
        remarks: 'Second company',
        nomination_date: new Date('2026-10-01T10:00:00Z'),
        updated_at: new Date('2026-10-01T10:00:00Z'),
      },
    ],
    shortlisted_students: [],
    student_drive_progress: [
      {
        id: 501,
        student_id: 101,
        drive_id: 5,
        company_id: 10,
        college_id: 2,
        stage: 'applied',
        current_stage: 'application',
        created_at: new Date('2026-10-02T09:00:00Z'),
        stage_updated_at: new Date('2026-10-02T09:00:00Z'),
        updated_at: new Date('2026-10-02T09:00:00Z'),
      },
      {
        id: 502,
        student_id: 102,
        drive_id: 5,
        company_id: 10,
        college_id: 2,
        stage: 'applied',
        current_stage: 'application',
        created_at: new Date('2026-10-02T09:30:00Z'),
        stage_updated_at: new Date('2026-10-02T09:30:00Z'),
        updated_at: new Date('2026-10-02T09:30:00Z'),
      },
      {
        id: 503,
        student_id: 201,
        drive_id: 5,
        company_id: 10,
        college_id: 3,
        stage: 'Shortlisted',
        current_stage: 'shortlist',
        created_at: new Date('2026-10-02T10:00:00Z'),
        stage_updated_at: new Date('2026-10-02T10:00:00Z'),
        updated_at: new Date('2026-10-02T10:00:00Z'),
      },
    ],
    interviews: [],
    offers: [],
  };

  function computeEffectiveShortlistStatus({ shortlistStatus, sdpStage, offerStatus }) {
    const oUpper = String(offerStatus || '').toUpperCase();
    const sLower = String(sdpStage || '').toLowerCase();
    const ssLower = String(shortlistStatus || '').toLowerCase();

    if (
      oUpper === 'ACCEPTED' ||
      ['selected', 'hired', 'accepted'].includes(sLower) ||
      ssLower === 'selected'
    ) {
      return 'Selected';
    }
    if (
      ['DECLINED', 'REVOKED', 'EXPIRED'].includes(oUpper) ||
      ['rejected', 'declined', 'revoked', 'expired', 'fail', 'failed'].includes(sLower) ||
      ssLower === 'rejected'
    ) {
      return 'Rejected';
    }
    if (['PENDING', 'SENT'].includes(oUpper) || ['offered', 'offer_sent'].includes(sLower)) {
      return 'Offered';
    }
    if (ssLower === 'on hold') {
      return 'On Hold';
    }
    return shortlistStatus || 'Shortlisted';
  }

  function buildUnifiedShortlistRows(collegeId) {
    const rows = [];
    for (const ss of state.shortlisted_students) {
      const st = state.students.find((x) => x.id === ss.student_id);
      if (!st) continue;
      const effCollegeId = ss.college_id ?? st.college_id;
      if (Number(effCollegeId) !== Number(collegeId)) continue;
      const col = state.colleges.find((c) => c.id === effCollegeId);
      const comp = state.companies.find((c) => c.id === ss.company_id);
      const nom = state.student_nominations.find(
        (n) => n.id === ss.nomination_id || (n.student_id === ss.student_id && n.company_id === ss.company_id)
      );
      const sdp = state.student_drive_progress.find(
        (p) => p.student_id === ss.student_id && p.company_id === ss.company_id
      );
      const rd = sdp
        ? state.recruitment_drives.find((d) => d.id === sdp.drive_id)
        : nom?.drive_id
          ? state.recruitment_drives.find((d) => d.id === nom.drive_id)
          : null;
      const off = [...state.offers]
        .reverse()
        .find((o) => o.student_id === ss.student_id && (!rd || o.drive_id === rd.id));
      rows.push({
        shortlist_row_id: ss.id,
        id_key: String(ss.id),
        nomination_id: ss.nomination_id,
        student_id: ss.student_id,
        company_id: ss.company_id,
        company_name: ss.company_name || comp?.name || nom?.company_name || '',
        round: ss.round || sdp?.stage || 'Initial',
        status: computeEffectiveShortlistStatus({
          shortlistStatus: ss.status,
          sdpStage: sdp?.stage,
          offerStatus: off?.offer_status,
        }),
        raw_status: ss.status,
        shortlist_date: ss.shortlist_date,
        remarks: ss.remarks,
        created_at: ss.created_at,
        updated_at: ss.updated_at,
        college_id: effCollegeId,
        college_name: col?.name || null,
        student_name: st.name,
        enrollment_no: st.enrollment_no,
        department: st.department,
        course: st.course,
        cgpa: st.cgpa,
        batch: st.batch,
        email: st.email,
        drive_id: rd?.id || null,
        recruitment_drive_id: rd?.id || null,
        drive_title: rd?.title || null,
        role: rd?.job_title || nom?.role || rd?.title || null,
        package: off?.package || rd?.salary_package || nom?.package || null,
        offer_status: off?.offer_status || null,
        offer_letter_number: off?.offer_letter_number || null,
        recruitment_stage: sdp?.stage || ss.status,
        source_type: 'shortlisted_students',
      });
    }

    for (const sdp of state.student_drive_progress) {
      const rd = state.recruitment_drives.find((d) => d.id === sdp.drive_id);
      const st = state.students.find((x) => x.id === sdp.student_id);
      if (!rd || !st) continue;
      const effCollegeId = sdp.college_id ?? st.college_id;
      if (Number(effCollegeId) !== Number(collegeId)) continue;
      const companyId = sdp.company_id ?? rd.company_id;
      const alreadyInShortlist = state.shortlisted_students.some(
        (ss) => ss.student_id === sdp.student_id && ss.company_id === companyId
      );
      if (alreadyInShortlist) continue;
      const off = [...state.offers]
        .reverse()
        .find((o) => o.student_id === sdp.student_id && o.drive_id === sdp.drive_id);
      const stageLower = String(sdp.stage || '').toLowerCase();
      const currStageLower = String(sdp.current_stage || '').toLowerCase();
      const included =
        [
          'shortlisted',
          'shortlist',
          'interview',
          'interviews',
          'technical_interview',
          'hr_interview',
          'hr',
          'offered',
          'offer_sent',
          'selected',
          'hired',
          'accepted',
        ].includes(stageLower) ||
        ['shortlist', 'interviews', 'selection'].includes(currStageLower) ||
        Boolean(off);
      if (!included) continue;
      const col = state.colleges.find((c) => c.id === effCollegeId);
      const comp = state.companies.find((c) => c.id === companyId);
      rows.push({
        shortlist_row_id: null,
        id_key: `sdp_${sdp.id}`,
        nomination_id: null,
        student_id: sdp.student_id,
        company_id: companyId,
        company_name: comp?.name || '',
        round: sdp.stage || sdp.current_stage || 'Shortlisted',
        status: computeEffectiveShortlistStatus({
          shortlistStatus: null,
          sdpStage: sdp.stage,
          offerStatus: off?.offer_status,
        }),
        raw_status: sdp.stage || 'Shortlisted',
        shortlist_date: sdp.stage_updated_at || sdp.created_at,
        remarks: null,
        created_at: sdp.created_at,
        updated_at: sdp.stage_updated_at || sdp.created_at,
        college_id: effCollegeId,
        college_name: col?.name || null,
        student_name: st.name,
        enrollment_no: st.enrollment_no,
        department: st.department,
        course: st.course,
        cgpa: st.cgpa,
        batch: st.batch,
        email: st.email,
        drive_id: sdp.drive_id,
        recruitment_drive_id: sdp.drive_id,
        drive_title: rd.title,
        role: rd.job_title || rd.title,
        package: off?.package || rd.salary_package || null,
        offer_status: off?.offer_status || null,
        offer_letter_number: off?.offer_letter_number || null,
        recruitment_stage: sdp.stage || sdp.current_stage,
        source_type: 'student_drive_progress',
      });
    }
    return rows;
  }

  async function query(sqlText, params = []) {
    const sql = String(sqlText || '').trim();
    state.recordedQueries.push({ sql, params });

    if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql)) {
      return { rows: [], rowCount: 0 };
    }

    if (/FROM information_schema\.tables/i.test(sql)) {
      if (!state.unifiedTablesEnabled) {
        return { rows: [{ table_count: 0 }], rowCount: 1 };
      }
      if (/LIMIT 1/i.test(sql)) {
        return { rows: [{ '?column?': 1 }], rowCount: 1 };
      }
      const inMatch = /table_name IN \(([^)]+)\)/i.exec(sql);
      const count = inMatch ? inMatch[1].split(',').length : 5;
      return { rows: [{ table_count: count }], rowCount: 1 };
    }

    if (/UPDATE student_nominations/i.test(sql)) {
      const targetStatus = params[0];
      if (!NOMINATION_CHECK_STATUSES.has(targetStatus)) {
        const err = new Error(
          `new row for relation "student_nominations" violates check constraint "student_nominations_status_check" (got "${targetStatus}")`
        );
        err.code = '23514';
        throw err;
      }
      if (/WHERE id = \$2/i.test(sql)) {
        const id = Number(params[1]);
        let count = 0;
        for (const n of state.student_nominations) {
          if (n.id === id) {
            n.status = targetStatus;
            n.updated_at = new Date();
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (/ANY\(\$2::int\[\]\)/i.test(sql)) {
        const studentIds = params[1].map(Number);
        const companyId = Number(params[2]);
        let count = 0;
        for (const n of state.student_nominations) {
          if (studentIds.includes(n.student_id) && n.company_id === companyId && n.status !== targetStatus) {
            n.status = targetStatus;
            n.updated_at = new Date();
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
      if (/WHERE student_id = \$2 AND company_id = \$3/i.test(sql)) {
        const studentId = Number(params[1]);
        const companyId = Number(params[2]);
        let count = 0;
        for (const n of state.student_nominations) {
          if (n.student_id === studentId && n.company_id === companyId) {
            n.status = targetStatus;
            n.updated_at = new Date();
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }
    }

    if (/UPDATE shortlisted_students/i.test(sql)) {
      if (/WHERE student_id = ANY\(\$3::int\[\]\)/i.test(sql)) {
        const [targetStatus, roundVal, studentIds, companyId] = params;
        if (!SHORTLIST_CHECK_STATUSES.has(targetStatus)) {
          const err = new Error(
            `new row for relation "shortlisted_students" violates check constraint "shortlisted_students_status_check" (got "${targetStatus}")`
          );
          err.code = '23514';
          throw err;
        }
        let count = 0;
        for (const ss of state.shortlisted_students) {
          if (studentIds.map(Number).includes(ss.student_id) && ss.company_id === Number(companyId)) {
            ss.status = targetStatus;
            if (roundVal) ss.round = roundVal;
            ss.updated_at = new Date();
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }

      if (/WHERE id = \$4/i.test(sql)) {
        const [statusVal, roundVal, remarksVal, idVal, collegeIdVal] = params;
        if (statusVal && !SHORTLIST_CHECK_STATUSES.has(statusVal)) {
          const err = new Error(`Invalid shortlist status "${statusVal}"`);
          err.code = '23514';
          throw err;
        }
        const ss = state.shortlisted_students.find((x) => {
          const st = state.students.find((s) => s.id === x.student_id);
          const colId = x.college_id ?? st?.college_id;
          return x.id === Number(idVal) && colId === Number(collegeIdVal);
        });
        if (!ss) return { rows: [], rowCount: 0 };
        if (statusVal) ss.status = statusVal;
        if (roundVal) ss.round = roundVal;
        if (remarksVal) ss.remarks = remarksVal;
        ss.updated_at = new Date();
        return { rows: [{ ...ss }], rowCount: 1 };
      }
    }

    if (/INSERT INTO shortlisted_students/i.test(sql)) {
      const [studentIds, companyId, roundVal, shortlistStatus] = params;
      if (!SHORTLIST_CHECK_STATUSES.has(shortlistStatus)) {
        const err = new Error(
          `new row for relation "shortlisted_students" violates check constraint (got "${shortlistStatus}")`
        );
        err.code = '23514';
        throw err;
      }
      let inserted = 0;
      for (const nom of state.student_nominations) {
        if (!studentIds.map(Number).includes(nom.student_id) || nom.company_id !== Number(companyId)) continue;
        const dup = state.shortlisted_students.some(
          (ss) => ss.nomination_id === nom.id || (ss.student_id === nom.student_id && ss.company_id === nom.company_id)
        );
        if (dup) continue;
        const st = state.students.find((s) => s.id === nom.student_id);
        state.shortlisted_students.push({
          id: state.nextShortlistId++,
          nomination_id: nom.id,
          student_id: nom.student_id,
          company_id: nom.company_id,
          company_name: nom.company_name,
          round: roundVal || 'Initial',
          status: shortlistStatus,
          college_id: nom.college_id ?? st?.college_id,
          remarks: nom.remarks,
          shortlist_date: new Date(),
          created_at: new Date(),
          updated_at: new Date(),
        });
        inserted++;
      }
      return { rows: [], rowCount: inserted };
    }

    if (/DELETE FROM shortlisted_students/i.test(sql)) {
      const [idVal, collegeIdVal] = params;
      const idx = state.shortlisted_students.findIndex((ss) => {
        const st = state.students.find((s) => s.id === ss.student_id);
        return ss.id === Number(idVal) && (ss.college_id ?? st?.college_id) === Number(collegeIdVal);
      });
      if (idx === -1) return { rows: [], rowCount: 0 };
      const [removed] = state.shortlisted_students.splice(idx, 1);
      return { rows: [removed], rowCount: 1 };
    }

    if (/UPDATE student_drive_progress/i.test(sql)) {
      if (/FROM recruitment_drives rd/i.test(sql) && /sdp\.id = \$3/i.test(sql)) {
        const [stage, currentStage, sdpId, collegeId, roundVal, statusVal] = params;
        const sdp = state.student_drive_progress.find((p) => {
          const st = state.students.find((s) => s.id === p.student_id);
          return p.id === Number(sdpId) && (p.college_id ?? st?.college_id) === Number(collegeId);
        });
        if (!sdp) return { rows: [], rowCount: 0 };
        if (stage) sdp.stage = stage;
        if (currentStage) sdp.current_stage = currentStage;
        sdp.stage_updated_at = new Date();
        sdp.updated_at = new Date();
        const rd = state.recruitment_drives.find((d) => d.id === sdp.drive_id);
        return {
          rows: [
            {
              id: `sdp_${sdp.id}`,
              nomination_id: null,
              student_id: sdp.student_id,
              company_id: sdp.company_id ?? rd?.company_id,
              drive_id: sdp.drive_id,
              recruitment_drive_id: sdp.drive_id,
              round: roundVal ?? sdp.stage,
              status: statusVal ?? sdp.stage,
              updated_at: sdp.stage_updated_at,
              college_id: sdp.college_id ?? collegeId,
            },
          ],
          rowCount: 1,
        };
      }

      if (/FROM recruitment_drives rd/i.test(sql) && /sdp\.student_id = \$3/i.test(sql)) {
        const [stage, currentStage, studentId, companyId] = params;
        let count = 0;
        for (const sdp of state.student_drive_progress) {
          const rd = state.recruitment_drives.find((d) => d.id === sdp.drive_id);
          if (sdp.student_id === Number(studentId) && (sdp.company_id ?? rd?.company_id) === Number(companyId)) {
            sdp.stage = stage;
            sdp.current_stage = currentStage;
            sdp.stage_updated_at = new Date();
            sdp.updated_at = new Date();
            count++;
          }
        }
        return { rows: [], rowCount: count };
      }

      if (/WHERE id = ANY\(\$1::int\[\]\) AND company_id = \$2/i.test(sql)) {
        const [ids, companyId] = params;
        const isReject = /SET stage = 'Rejected'/i.test(sql);
        const rows = [];
        for (const sdp of state.student_drive_progress) {
          if (ids.map(Number).includes(sdp.id) && sdp.company_id === Number(companyId)) {
            sdp.stage = isReject ? 'Rejected' : 'Shortlisted';
            if (!isReject) sdp.current_stage = 'shortlist';
            sdp.stage_updated_at = new Date();
            sdp.updated_at = new Date();
            rows.push({ id: sdp.id, student_id: sdp.student_id });
          }
        }
        return { rows, rowCount: rows.length };
      }

      if (/WHERE id = ANY\(\$2::int\[\]\) AND company_id = \$3/i.test(sql)) {
        const [stage, ids, companyId] = params;
        const rows = [];
        for (const sdp of state.student_drive_progress) {
          if (ids.map(Number).includes(sdp.id) && sdp.company_id === Number(companyId)) {
            if (stage) sdp.stage = stage;
            sdp.stage_updated_at = new Date();
            sdp.updated_at = new Date();
            rows.push({ id: sdp.id, student_id: sdp.student_id, drive_id: sdp.drive_id, stage: sdp.stage });
          }
        }
        return { rows, rowCount: rows.length };
      }

      if (/WHERE id = \$1 AND company_id = \$2/i.test(sql) && !/SET\s+stage = \$1/i.test(sql)) {
        const [idVal, companyId] = params;
        const isReject = /SET stage = 'Rejected'/i.test(sql);
        const sdp = state.student_drive_progress.find(
          (p) => p.id === Number(idVal) && p.company_id === Number(companyId)
        );
        if (!sdp) return { rows: [], rowCount: 0 };
        sdp.stage = isReject ? 'Rejected' : 'Shortlisted';
        if (!isReject) sdp.current_stage = 'shortlist';
        sdp.stage_updated_at = new Date();
        sdp.updated_at = new Date();
        return { rows: [{ ...sdp }], rowCount: 1 };
      }

      if (/WHERE id = \$2 AND company_id = \$3/i.test(sql)) {
        const [stageVal, idVal, companyId] = params;
        const sdp = state.student_drive_progress.find(
          (p) => p.id === Number(idVal) && p.company_id === Number(companyId)
        );
        if (!sdp) return { rows: [], rowCount: 0 };
        sdp.stage = stageVal;
        sdp.stage_updated_at = new Date();
        sdp.updated_at = new Date();
        return { rows: [{ ...sdp }], rowCount: 1 };
      }

      if (/SET current_stage = 'interviews', stage = 'Interview'/i.test(sql)) {
        const [idVal] = params;
        const sdp = state.student_drive_progress.find((p) => p.id === Number(idVal));
        if (sdp) {
          sdp.current_stage = 'interviews';
          sdp.stage = 'Interview';
          sdp.stage_updated_at = new Date();
          sdp.updated_at = new Date();
        }
        return { rows: [], rowCount: sdp ? 1 : 0 };
      }

      if (/SET stage = 'Selected', current_stage = 'selection'/i.test(sql) && /WHERE id = \$1/i.test(sql)) {
        const [idVal] = params;
        const sdp = state.student_drive_progress.find((p) => p.id === Number(idVal));
        if (sdp) {
          sdp.stage = 'Selected';
          sdp.current_stage = 'selection';
          sdp.stage_updated_at = new Date();
          sdp.updated_at = new Date();
          return { rows: [{ student_id: sdp.student_id, company_id: sdp.company_id }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }

      if (/SET stage = 'Rejected', updated_at = NOW\(\)\s+WHERE id = \$1/i.test(sql)) {
        const [idVal] = params;
        const sdp = state.student_drive_progress.find((p) => p.id === Number(idVal));
        if (sdp) {
          sdp.stage = 'Rejected';
          sdp.stage_updated_at = new Date();
          sdp.updated_at = new Date();
          return { rows: [{ student_id: sdp.student_id, company_id: sdp.company_id }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }

      if (/SET\s+stage = \$1,\s+current_stage = 'selection'/i.test(sql)) {
        const [stageVal, sdpId, companyId] = params;
        const sdp = state.student_drive_progress.find(
          (p) => p.id === Number(sdpId) && p.company_id === Number(companyId)
        );
        if (sdp) {
          sdp.stage = stageVal;
          sdp.current_stage = 'selection';
          sdp.stage_updated_at = new Date();
          sdp.updated_at = new Date();
        }
        return { rows: [], rowCount: sdp ? 1 : 0 };
      }

      if (/WHERE student_id = \$1 AND drive_id = \$2/i.test(sql)) {
        const studentId = Number(params[0]);
        const driveId = Number(params[1]);
        const stageVal =
          params.length >= 3
            ? params[2]
            : /SET stage = 'selected'/i.test(sql)
              ? 'selected'
              : /SET stage = 'declined'/i.test(sql)
                ? 'declined'
                : 'offered';
        for (const sdp of state.student_drive_progress) {
          if (sdp.student_id === studentId && sdp.drive_id === driveId) {
            sdp.stage = stageVal;
            if (/current_stage = 'selection'/i.test(sql)) sdp.current_stage = 'selection';
            sdp.stage_updated_at = new Date();
            sdp.updated_at = new Date();
          }
        }
        return { rows: [], rowCount: 1 };
      }
    }

    if (/SELECT[\s\S]*FROM student_drive_progress sdp[\s\S]*WHERE sdp\.id = \$1/i.test(sql)) {
      const [sdpId, maybeSecond] = params;
      if (/COALESCE\(sdp\.college_id, e\.college_id\) = \$2/i.test(sql)) {
        const row = buildUnifiedShortlistRows(maybeSecond).find((r) => r.id_key === `sdp_${sdpId}`);
        if (!row) return { rows: [], rowCount: 0 };
        const { shortlist_row_id, id_key, ...rest } = row;
        return { rows: [{ ...rest, id: id_key }], rowCount: 1 };
      }
      const sdp = state.student_drive_progress.find((p) => p.id === Number(sdpId));
      if (!sdp) return { rows: [], rowCount: 0 };
      if (/WHERE sdp\.id = \$1 AND sdp\.company_id = \$2/i.test(sql) && sdp.company_id !== Number(maybeSecond)) {
        return { rows: [], rowCount: 0 };
      }
      const st = state.students.find((s) => s.id === sdp.student_id);
      const rd = state.recruitment_drives.find((d) => d.id === sdp.drive_id);
      const u = state.users.find((x) => x.id === st?.user_id);
      if (/eligible_students e/i.test(sql)) {
        const effCollegeId = sdp.college_id ?? st?.college_id;
        const row = buildUnifiedShortlistRows(effCollegeId).find((r) => r.id_key === `sdp_${sdpId}`);
        if (!row) return { rows: [], rowCount: 0 };
        const { shortlist_row_id, id_key, ...rest } = row;
        return { rows: [{ ...rest, id: id_key }], rowCount: 1 };
      }
      return {
        rows: [
          {
            id: sdp.id,
            student_id: sdp.student_id,
            drive_id: sdp.drive_id,
            company_id: sdp.company_id ?? rd?.company_id,
            job_title: rd?.job_title || rd?.title || 'Software Engineer',
            drive_title: rd?.title || 'Drive',
            student_user_id: u?.id || null,
          },
        ],
        rowCount: 1,
      };
    }

    if (/SELECT id, student_id, drive_id, company_id\s+FROM student_drive_progress\s+WHERE id = \$1 AND company_id = \$2/i.test(sql)) {
      const [candidateId, companyId] = params;
      const sdp = state.student_drive_progress.find(
        (p) => p.id === Number(candidateId) && p.company_id === Number(companyId)
      );
      return { rows: sdp ? [sdp] : [], rowCount: sdp ? 1 : 0 };
    }

    if (/SELECT id, student_id, drive_id, company_id\s+FROM student_drive_progress\s+WHERE student_id = \$1 AND company_id = \$2/i.test(sql)) {
      const [studentId, companyId] = params;
      const sdp = state.student_drive_progress.find(
        (p) => p.student_id === Number(studentId) && p.company_id === Number(companyId)
      );
      return { rows: sdp ? [sdp] : [], rowCount: sdp ? 1 : 0 };
    }

    if (/SELECT id\s+FROM recruitment_drives\s+WHERE id = \$1 AND company_id = \$2/i.test(sql)) {
      const [driveId, companyId] = params;
      const rd = state.recruitment_drives.find((d) => d.id === Number(driveId) && d.company_id === Number(companyId));
      return { rows: rd ? [{ id: rd.id }] : [], rowCount: rd ? 1 : 0 };
    }

    if (/FROM students\s+WHERE id = \$1/i.test(sql)) {
      const st = state.students.find((s) => s.id === Number(params[0]));
      return { rows: st ? [st] : [], rowCount: st ? 1 : 0 };
    }

    if (/SELECT s\.user_id, c\.name AS company_name/i.test(sql)) {
      const st = state.students.find((s) => s.id === Number(params[0]));
      const comp = state.companies.find((c) => c.id === Number(params[1]));
      return {
        rows: st ? [{ user_id: st.user_id, company_name: comp?.name || null }] : [],
        rowCount: st ? 1 : 0,
      };
    }

    if (/UPDATE students/i.test(sql)) {
      const [studentId, companyName, pkg] = params;
      const st = state.students.find((s) => s.id === Number(studentId));
      if (st) {
        st.placement_status = 'Placed';
        st.placed_at = companyName || st.placed_at;
        st.package = pkg || st.package;
      }
      return { rows: [], rowCount: st ? 1 : 0 };
    }

    if (/INSERT INTO offers/i.test(sql)) {
      if (params.length === 6) {
        const [companyId, driveId, studentId, jobTitle, salary, offerLetterNumber] = params;
        const exists = state.offers.some((o) => o.drive_id === Number(driveId) && o.student_id === Number(studentId));
        if (!exists) {
          state.offers.push({
            id: state.nextOfferId++,
            company_id: Number(companyId),
            drive_id: Number(driveId),
            student_id: Number(studentId),
            job_title: jobTitle,
            salary,
            package: salary,
            offer_letter_number: offerLetterNumber,
            status: 'pending',
            offer_status: 'PENDING',
            created_at: new Date(),
            updated_at: new Date(),
          });
        }
        return { rows: [], rowCount: exists ? 0 : 1 };
      }
      const [
        companyId,
        driveId,
        studentId,
        jobTitle,
        salary,
        pkg,
        offerLetterNumber,
        statusLower,
        offerStatus,
        joiningDate,
      ] = params;
      const newOffer = {
        id: state.nextOfferId++,
        company_id: Number(companyId),
        drive_id: Number(driveId),
        student_id: Number(studentId),
        job_title: jobTitle,
        salary,
        package: pkg,
        offer_letter_number: offerLetterNumber,
        status: statusLower,
        offer_status: offerStatus,
        joining_date: joiningDate,
        created_at: new Date(),
        updated_at: new Date(),
      };
      state.offers.push(newOffer);
      return { rows: [newOffer], rowCount: 1 };
    }

    if (/SELECT id\s+FROM offers\s+WHERE drive_id = \$1 AND student_id = \$2/i.test(sql)) {
      const [driveId, studentId] = params;
      const existing = state.offers.find((o) => o.drive_id === Number(driveId) && o.student_id === Number(studentId));
      return { rows: existing ? [{ id: existing.id }] : [], rowCount: existing ? 1 : 0 };
    }

    if (/SELECT o\.\*,[\s\S]*FROM offers o[\s\S]*WHERE o\.id = \$1 AND o\.student_id = \$2/i.test(sql)) {
      const [offerId, studentId] = params;
      const off = state.offers.find((o) => o.id === Number(offerId) && o.student_id === Number(studentId));
      if (!off) return { rows: [], rowCount: 0 };
      const rd = state.recruitment_drives.find((d) => d.id === off.drive_id);
      const comp = state.companies.find((c) => c.id === (off.company_id ?? rd?.company_id));
      const st = state.students.find((s) => s.id === off.student_id);
      const col = state.colleges.find((c) => c.id === st?.college_id);
      return {
        rows: [
          {
            ...off,
            resolved_company_id: off.company_id ?? rd?.company_id,
            company_name: comp?.name || null,
            company_user_id: comp?.user_id || null,
            student_college_id: st?.college_id || null,
            student_name: st?.name || 'Student',
            college_user_id: col?.user_id || null,
          },
        ],
        rowCount: 1,
      };
    }

    if (/UPDATE offers/i.test(sql)) {
      if (params.length === 3) {
        const [offerId, statusLower, offerStatus] = params;
        const off = state.offers.find((o) => o.id === Number(offerId));
        if (!off) return { rows: [], rowCount: 0 };
        off.status = statusLower;
        off.offer_status = offerStatus;
        off.updated_at = new Date();
        return { rows: [{ ...off }], rowCount: 1 };
      }
      if (params.length === 8) {
        const [companyId, jobTitle, salaryPkg, offerLetterNumber, statusLower, offerStatus, joiningDate, offerId] =
          params;
        const off = state.offers.find((o) => o.id === Number(offerId));
        if (!off) return { rows: [], rowCount: 0 };
        off.company_id = Number(companyId);
        off.job_title = jobTitle;
        off.salary = salaryPkg;
        off.package = salaryPkg;
        off.offer_letter_number = offerLetterNumber;
        off.status = statusLower;
        off.offer_status = offerStatus;
        if (joiningDate) off.joining_date = joiningDate;
        off.updated_at = new Date();
        return { rows: [{ ...off }], rowCount: 1 };
      }
      const [idVal, statusLower, offerStatus, pkg, role, joiningDate, companyId] = params;
      const off = state.offers.find((o) => {
        const rd = state.recruitment_drives.find((d) => d.id === o.drive_id);
        return o.id === Number(idVal) && (o.company_id === Number(companyId) || rd?.company_id === Number(companyId));
      });
      if (!off) return { rows: [], rowCount: 0 };
      off.status = statusLower;
      off.offer_status = offerStatus;
      if (pkg) {
        off.package = pkg;
        off.salary = pkg;
      }
      if (role) off.job_title = role;
      if (joiningDate) off.joining_date = joiningDate;
      off.updated_at = new Date();
      return { rows: [{ ...off }], rowCount: 1 };
    }

    if (/INSERT INTO interviews/i.test(sql)) {
      const [candidateId, studentId, driveId, title, scheduledAt, round] = params;
      const iv = {
        id: state.nextInterviewId++,
        application_id: Number(candidateId),
        student_id: studentId,
        drive_id: driveId,
        title,
        scheduled_at: scheduledAt,
        interview_type: round,
        status: 'scheduled',
        result: 'PENDING',
      };
      state.interviews.push(iv);
      return { rows: [iv], rowCount: 1 };
    }

    if (/UPDATE interviews i/i.test(sql)) {
      const [interviewId, companyId, resultStatus, statusVal, attendance] = params;
      const iv = state.interviews.find((x) => {
        const sdp = state.student_drive_progress.find((p) => p.id === x.application_id);
        return x.id === Number(interviewId) && sdp?.company_id === Number(companyId);
      });
      if (!iv) return { rows: [], rowCount: 0 };
      iv.result = resultStatus;
      iv.status = statusVal;
      iv.attendance = attendance;
      return { rows: [{ ...iv }], rowCount: 1 };
    }

    if (/SELECT u\.id AS user_id/i.test(sql) || /FROM users u/i.test(sql) || /INSERT INTO notifications/i.test(sql)) {
      return { rows: [], rowCount: 0 };
    }

    if (/WITH unified_shortlists AS/i.test(sql)) {
      const collegeId = params[0];
      let rows = buildUnifiedShortlistRows(collegeId);
      let idx = 1;
      if (/u\.company_id = \$\d+/i.test(sql)) {
        const companyId = Number(params[idx++]);
        rows = rows.filter((r) => Number(r.company_id) === companyId);
      }
      if (/1 = 0/i.test(sql)) {
        rows = [];
      } else if (/u\.recruitment_drive_id = \$\d+/i.test(sql)) {
        const driveId = Number(params[idx++]);
        rows = rows.filter((r) => Number(r.recruitment_drive_id) === driveId);
      }
      if (/LOWER\(u\.status\) = LOWER\(\$\d+\)/i.test(sql)) {
        const targetStatus = String(params[idx++]).toLowerCase();
        rows = rows.filter((r) => String(r.status || '').toLowerCase() === targetStatus);
      }
      if (/SELECT COUNT\(\*\)::int AS count/i.test(sql)) {
        return { rows: [{ count: rows.length }], rowCount: 1 };
      }
      return { rows, rowCount: rows.length };
    }

    if (/FROM shortlisted_students s[\s\S]*JOIN eligible_students e/i.test(sql)) {
      if (/WHERE s\.id = \$1\s+AND/i.test(sql)) {
        const [idVal, collegeIdVal] = params;
        const ss = state.shortlisted_students.find((x) => {
          const st = state.students.find((s) => s.id === x.student_id);
          return x.id === Number(idVal) && (x.college_id ?? st?.college_id) === Number(collegeIdVal);
        });
        if (!ss) return { rows: [], rowCount: 0 };
        const st = state.students.find((s) => s.id === ss.student_id);
        return { rows: [{ ...ss, student_name: st?.name, college_id: ss.college_id ?? st?.college_id }], rowCount: 1 };
      }
      if (/WHERE s\.id = \$1$/i.test(sql)) {
        const ss = state.shortlisted_students.find((x) => x.id === Number(params[0]));
        if (!ss) return { rows: [], rowCount: 0 };
        const st = state.students.find((s) => s.id === ss.student_id);
        return { rows: [{ ...ss, student_name: st?.name, college_id: ss.college_id ?? st?.college_id }], rowCount: 1 };
      }
      const collegeId = Number(params[0]);
      let rows = state.shortlisted_students
        .filter((ss) => {
          const st = state.students.find((s) => s.id === ss.student_id);
          return (ss.college_id ?? st?.college_id) === collegeId;
        })
        .map((ss) => {
          const st = state.students.find((s) => s.id === ss.student_id);
          return { ...ss, student_name: st?.name, college_id: ss.college_id ?? st?.college_id };
        });
      if (/SELECT COUNT\(\*\)/i.test(sql)) {
        return { rows: [{ count: String(rows.length) }], rowCount: 1 };
      }
      return { rows, rowCount: rows.length };
    }

    if (/FROM student_nominations n[\s\S]*JOIN eligible_students e/i.test(sql)) {
      const collegeId = Number(params[0]);
      let rows = state.student_nominations.filter((n) => n.college_id === collegeId);
      let idx = 1;
      if (/n\.status = \$\d+/i.test(sql)) {
        const statusFilter = params[idx++];
        rows = rows.filter((n) => n.status === statusFilter);
      }
      if (/n\.company_id = \$\d+/i.test(sql)) {
        const compFilter = Number(params[idx++]);
        rows = rows.filter((n) => n.company_id === compFilter);
      }
      if (/sdp\.drive_id = \$\d+/i.test(sql)) {
        const driveIdFilter = Number(params[idx++]);
        rows = rows.filter((n) =>
          state.student_drive_progress.some((p) => {
            const rd = state.recruitment_drives.find((d) => d.id === p.drive_id);
            const resolvedComp = p.company_id ?? rd?.company_id;
            return p.student_id === n.student_id && p.drive_id === driveIdFilter && resolvedComp === n.company_id;
          })
        );
      }
      if (/SELECT COUNT\(\*\)/i.test(sql)) {
        return { rows: [{ count: String(rows.length) }], rowCount: 1 };
      }
      return { rows, rowCount: rows.length };
    }

    if (/AS total_shortlisted/i.test(sql)) {
      const collegeId = Number(params[1]);
      if (state.unifiedTablesEnabled) {
        const rows = buildUnifiedShortlistRows(collegeId);
        const shortlistedCount = rows.length;
        const selectedCount = rows.filter((r) => r.status === 'Selected').length;
        return {
          rows: [
            {
              total_shortlisted: shortlistedCount,
              shortlisted_count: shortlistedCount,
              total_selected: selectedCount,
              selected_count: selectedCount,
            },
          ],
          rowCount: 1,
        };
      }
      const legacyCount = state.shortlisted_students.filter((ss) => ss.college_id === collegeId).length;
      return {
        rows: [
          {
            total_shortlisted: legacyCount,
            shortlisted_count: legacyCount,
            total_selected: 0,
            selected_count: 0,
          },
        ],
        rowCount: 1,
      };
    }

    if (/FROM eligible_students\s+WHERE id = \$1/i.test(sql)) {
      const [sid, cid, minCgpa] = params;
      const st = state.students.find(
        (s) => s.id === Number(sid) && s.college_id === Number(cid) && Number(s.cgpa) >= Number(minCgpa) && s.placement_status !== 'Placed'
      );
      return { rows: st ? [st] : [], rowCount: st ? 1 : 0 };
    }

    if (/FROM recruitment_drives rd[\s\S]*WHERE rd\.id = \$1/i.test(sql)) {
      const rd = state.recruitment_drives.find((d) => d.id === Number(params[0]));
      if (!rd) return { rows: [], rowCount: 0 };
      const comp = state.companies.find((c) => c.id === rd.company_id);
      return {
        rows: [
          {
            id: rd.id,
            company_id: rd.company_id,
            role: rd.job_title || rd.title,
            package: rd.salary_package,
            company_name: comp?.name || '',
          },
        ],
        rowCount: 1,
      };
    }

    if (/SELECT id, name FROM companies WHERE id = \$1/i.test(sql)) {
      const comp = state.companies.find((c) => c.id === Number(params[0]));
      return { rows: comp ? [{ id: comp.id, name: comp.name }] : [], rowCount: comp ? 1 : 0 };
    }

    if (/SELECT id, stage\s+FROM student_drive_progress\s+WHERE student_id = \$1 AND drive_id = \$2/i.test(sql)) {
      const [sid, did] = params;
      const sdp = state.student_drive_progress.find((p) => p.student_id === Number(sid) && p.drive_id === Number(did));
      return { rows: sdp ? [{ id: sdp.id, stage: sdp.stage }] : [], rowCount: sdp ? 1 : 0 };
    }

    if (/SELECT id, status\s+FROM student_nominations\s+WHERE student_id = \$1 AND company_id = \$2/i.test(sql)) {
      const [sid, cid] = params;
      const nom = state.student_nominations.find((n) => n.student_id === Number(sid) && n.company_id === Number(cid));
      return { rows: nom ? [{ id: nom.id, status: nom.status }] : [], rowCount: nom ? 1 : 0 };
    }

    if (/INSERT INTO student_nominations/i.test(sql)) {
      const [studentId, companyId, companyName, roleVal, pkgVal, _nomBy, remarksVal, collegeIdVal, driveIdVal] = params;
      const st = state.students.find((s) => s.id === Number(studentId) && s.college_id === Number(collegeIdVal));
      if (!st) return { rows: [], rowCount: 0 };
      const existing = state.student_nominations.find(
        (n) => n.student_id === Number(studentId) && n.company_id === Number(companyId)
      );
      if (existing) {
        existing.role = roleVal;
        existing.package = pkgVal;
        if (remarksVal !== undefined && remarksVal !== null) existing.remarks = remarksVal;
        if (driveIdVal) existing.drive_id = driveIdVal;
        if (existing.status === 'Rejected' || existing.status === 'Withdrawn') {
          existing.status = 'Nominated';
        }
        existing.updated_at = new Date();
        return { rows: [{ ...existing }], rowCount: 1 };
      }
      const created = {
        id: state.nextNominationId++,
        student_id: Number(studentId),
        company_id: Number(companyId),
        company_name: companyName,
        college_id: Number(collegeIdVal),
        drive_id: driveIdVal,
        role: roleVal,
        package: pkgVal,
        status: 'Nominated',
        remarks: remarksVal,
        nomination_date: new Date(),
        updated_at: new Date(),
      };
      state.student_nominations.push(created);
      return { rows: [created], rowCount: 1 };
    }

    if (/INSERT INTO student_drive_progress/i.test(sql)) {
      const [studentIds, driveId, companyId, collegeId] = params;
      let count = 0;
      for (const sid of studentIds.map(Number)) {
        const dup = state.student_drive_progress.some((p) => p.student_id === sid && p.drive_id === Number(driveId));
        if (!dup) {
          state.student_drive_progress.push({
            id: state.nextShortlistId++,
            student_id: sid,
            drive_id: Number(driveId),
            company_id: Number(companyId),
            college_id: Number(collegeId),
            stage: 'nominated',
            current_stage: 'application',
            created_at: new Date(),
            stage_updated_at: new Date(),
            updated_at: new Date(),
          });
          count++;
        }
      }
      return { rows: [], rowCount: count };
    }

    if (/UPDATE student_drive_progress[\s\S]*SET stage = 'nominated'/i.test(sql)) {
      const [studentIds, driveId] = params;
      for (const p of state.student_drive_progress) {
        if (
          studentIds.map(Number).includes(p.student_id) &&
          p.drive_id === Number(driveId) &&
          ['rejected', 'declined', 'revoked', 'expired', 'withdrawn'].includes(String(p.stage || '').toLowerCase())
        ) {
          p.stage = 'nominated';
          p.current_stage = 'application';
          p.stage_updated_at = new Date();
          p.updated_at = new Date();
        }
      }
      return { rows: [], rowCount: 1 };
    }

    throw new Error(`Unhandled SQL in mock executor: ${sql}`);
  }

  return {
    state,
    query,
    async connect() {
      return {
        query,
        release() {},
      };
    },
  };
}

let mockDb;
let queryMock;
let connectMock;

before(() => {
  mockDb = createStatefulMockDb();
  queryMock = mock.method(pool, 'query', (...args) => mockDb.query(...args));
  connectMock = mock.method(pool, 'connect', (...args) => mockDb.connect(...args));
});

beforeEach(() => {
  mockDb = createStatefulMockDb();
});

after(() => {
  queryMock?.mock.restore();
  connectMock?.mock.restore();
});

test('1. Stage mapping never emits Offered into CHECK-constrained nomination/shortlist tables', () => {
  assert.deepEqual(mapRecruitmentStageToStatuses('Shortlisted'), {
    nominationStatus: 'Shortlisted',
    shortlistStatus: 'Shortlisted',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('Interview'), {
    nominationStatus: 'Shortlisted',
    shortlistStatus: 'Shortlisted',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('Offered'), {
    nominationStatus: 'Shortlisted',
    shortlistStatus: 'Shortlisted',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('ACCEPTED'), {
    nominationStatus: 'Selected',
    shortlistStatus: 'Selected',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('DECLINED'), {
    nominationStatus: 'Rejected',
    shortlistStatus: 'Rejected',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('REVOKED'), {
    nominationStatus: 'Rejected',
    shortlistStatus: 'Rejected',
  });
  assert.deepEqual(mapRecruitmentStageToStatuses('EXPIRED'), {
    nominationStatus: 'Rejected',
    shortlistStatus: 'Rejected',
  });
});

test('2. College-nominated candidate shortlisted by Company appears in College shortlists without duplicate nominations', async () => {
  const beforeNomCount = mockDb.state.student_nominations.length;
  const updated = await shortlistCandidate(501, 10);
  assert.equal(updated.stage, 'Shortlisted');
  assert.equal(updated.current_stage, 'shortlist');

  assert.equal(mockDb.state.student_nominations.length, beforeNomCount);
  assert.equal(mockDb.state.student_nominations[0].status, 'Shortlisted');
  assert.equal(mockDb.state.shortlisted_students.length, 1);

  const res = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  assert.equal(res.shortlists.length, 1);
  assert.equal(res.shortlists[0].student_id, 101);
  assert.equal(res.shortlists[0].status, 'Shortlisted');
  assert.equal(res.shortlists[0].drive_id, 5);
  assert.equal(res.shortlists[0].role, 'Software Engineer');
  assert.equal(res.shortlists[0].package, '12 LPA');
  assert.equal(res.shortlists[0].college_name, 'Pragati Institute of Technology');
  assert.equal(typeof res.shortlists[0].id, 'number');
});

test('3. Direct-apply candidate shortlisted by Company appears in College shortlists with zero synthetic nominations', async () => {
  const beforeNomCount = mockDb.state.student_nominations.length;
  await shortlistCandidate(502, 10);

  // Must NOT create duplicate/synthetic student_nominations or break NOT NULL nomination_id
  assert.equal(mockDb.state.student_nominations.length, beforeNomCount);
  assert.equal(mockDb.state.shortlisted_students.length, 0);

  const res = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  assert.equal(res.shortlists.length, 1);
  assert.equal(res.shortlists[0].id, 'sdp_502');
  assert.equal(res.shortlists[0].student_id, 102);
  assert.equal(res.shortlists[0].student_name, 'Direct Applicant');
  assert.equal(res.shortlists[0].company_name, 'TechCorp Solutions');
  assert.equal(res.shortlists[0].drive_id, 5);
  assert.equal(res.shortlists[0].recruitment_drive_id, 5);
  assert.equal(res.shortlists[0].status, 'Shortlisted');
  assert.equal(res.shortlists[0].source_type, 'student_drive_progress');

  // Bulk shortlist also syncs both nominated & direct applicants cleanly
  await shortlistCandidate(501, 10);
  await bulkShortlistCandidates([501, 502], 10);
  const resBoth = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  assert.equal(resBoth.shortlists.length, 2);
});

test('4. Drive filtering supports rec_<id> and excludes cross-company leakage on nominations and shortlists', async () => {
  await bulkShortlistCandidates([501, 502], 10);

  const recShortlists = await getShortlistedStudentsService({ driveId: 'rec_5', page: 1, limit: 20 }, 2, mockDb);
  assert.equal(recShortlists.shortlists.length, 2);
  assert.ok(recShortlists.shortlists.every((r) => r.recruitment_drive_id === 5));

  const emptyDrive = await getShortlistedStudentsService({ driveId: 'rec_6', page: 1, limit: 20 }, 2, mockDb);
  assert.equal(emptyDrive.shortlists.length, 0);

  const companyFiltered = await getCompanyShortlistService(10, { driveId: 'rec_5', page: 1, limit: 20 }, 2, mockDb);
  assert.equal(companyFiltered.shortlists.length, 2);

  // Nomination #2 is for company 99, Nomination #1 is for company 10 on drive 5.
  // Drive 5 filter must match only company 10's nomination.
  const nomRes = await getAllNominations({ college_id: 2, drive_id: 'rec_5', limit: 20, offset: 0 }, mockDb);
  assert.equal(nomRes.rows.length, 1);
  assert.equal(nomRes.rows[0].company_id, 10);

  const nomSql = mockDb.state.recordedQueries.find((q) => /FROM student_nominations n[\s\S]*sdp\.drive_id/i.test(q.sql));
  assert.ok(nomSql);
  assert.match(nomSql.sql, /COALESCE\(sdp\.company_id,\s*rd\.company_id\)\s*=\s*n\.company_id/i);
});

test('5. Offer & interview lifecycle reflects Offered, Selected, and Rejected accurately without CHECK constraint violations', async () => {
  await bulkShortlistCandidates([501, 502], 10);

  // Interview scheduled keeps candidate in Shortlisted view with Interview round
  await companyInterviewService.scheduleInterview(10, {
    candidateId: 501,
    date: '2026-11-10',
    time: '10:00',
    round: 'Technical Round',
  });
  let list = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  const cand501AfterIv = list.shortlists.find((r) => r.student_id === 101);
  assert.equal(cand501AfterIv.status, 'Shortlisted');
  assert.equal(cand501AfterIv.round, 'Technical Round');

  // Moving candidate stage to Offered must NOT throw CHECK constraint error in student_nominations or shortlisted_students
  await moveCandidateStage(501, 10, null, 'Offered');
  list = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  const cand501Offered = list.shortlists.find((r) => r.student_id === 101);
  assert.equal(cand501Offered.status, 'Offered');
  assert.equal(cand501Offered.offer_status, 'PENDING');
  assert.equal(mockDb.state.student_nominations[0].status, 'Shortlisted');

  // Creating a PENDING offer on direct applicant 502 must show Offered (NOT prematurely Selected!)
  const directOffer = await createOffer(10, {
    candidateId: 502,
    driveId: 5,
    role: 'Software Engineer',
    package: '14 LPA',
    status: 'PENDING',
  });
  list = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  const cand502Offered = list.shortlists.find((r) => r.student_id === 102);
  assert.equal(cand502Offered.status, 'Offered');
  assert.equal(cand502Offered.offer_status, 'PENDING');
  assert.equal(cand502Offered.package, '14 LPA');

  // Student accepts directOffer -> both portals & College shortlists reflect Selected
  await respondToOffer(102, directOffer.id, 'ACCEPTED');
  list = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  assert.equal(list.shortlists.find((r) => r.student_id === 102).status, 'Selected');
  assert.equal(mockDb.state.students.find((s) => s.id === 102).placement_status, 'Placed');

  // Company revokes nomination student's offer -> reflects Rejected across nomination & shortlist
  const offer501 = mockDb.state.offers.find((o) => o.student_id === 101);
  await updateOfferStatus(offer501.id, 'REVOKED', 10);
  list = await getShortlistedStudentsService({ page: 1, limit: 20 }, 2, mockDb);
  assert.equal(list.shortlists.find((r) => r.student_id === 101).status, 'Rejected');
  assert.equal(mockDb.state.student_nominations[0].status, 'Rejected');

  // Interview FAIL and bulk ops propagate cleanly
  await companyInterviewService.updateResult(mockDb.state.interviews[0].id, 10, 'FAIL', 'present');
  assert.equal(mockDb.state.student_nominations[0].status, 'Rejected');

  await bulkMoveCandidatesStage([501], 10, null, 'Shortlisted');
  assert.equal(mockDb.state.student_nominations[0].status, 'Shortlisted');

  await bulkRejectCandidates([501], 10);
  assert.equal(mockDb.state.student_nominations[0].status, 'Rejected');

  await rejectCandidate(502, 10);
  assert.equal(mockDb.state.student_drive_progress.find((p) => p.id === 502).stage, 'Rejected');
});

test('6. College tenant isolation & sdp_<id> mutations + legacy schema fallback + statistics work cleanly', async () => {
  await shortlistCandidate(502, 10);

  // College 2 sees sdp_502; College 3 sees only its own sdp_503
  const c2List = await getShortlistedStudents({ college_id: 2, limit: 20, offset: 0 }, mockDb);
  assert.equal(c2List.total, 1);
  assert.equal(c2List.rows[0].id, 'sdp_502');

  const c3List = await getShortlistedStudents({ college_id: 3, limit: 20, offset: 0 }, mockDb);
  assert.equal(c3List.total, 1);
  assert.equal(c3List.rows[0].id, 'sdp_503');

  // Cross-tenant lookup/update/remove on sdp_503 by College 2 returns null / 403 (no PG 22P02 cast crash!)
  assert.equal(await getShortlistByIdScoped('sdp_503', 2, mockDb), null);
  assert.ok(await getShortlistById('sdp_503', mockDb));
  await assert.rejects(
    () => updateShortlistService('sdp_503', { status: 'Selected' }, 2, mockDb),
    (err) => err.statusCode === 403
  );
  await assert.rejects(
    () => removeShortlistedStudentService('sdp_503', 2, mockDb),
    (err) => err.statusCode === 403
  );
  await assert.rejects(
    () => updateShortlistService('sdp_999999', { status: 'Selected' }, 2, mockDb),
    (err) => err.statusCode === 404
  );

  // Own-tenant sdp_502 update succeeds
  const updatedOwn = await updateShortlistService('sdp_502', { status: 'Selected' }, 2, mockDb);
  assert.equal(updatedOwn.id, 'sdp_502');
  assert.equal(mockDb.state.student_drive_progress.find((p) => p.id === 502).stage, 'Selected');

  // Unified statistics match unified shortlist & selected counts
  const stats = await getNominationStatistics(2, mockDb);
  assert.equal(stats.total_shortlisted, 1);
  assert.equal(stats.total_selected, 1);

  // Minimal legacy schema fallback works without student_drive_progress/offers
  mockDb.state.unifiedTablesEnabled = false;
  const legacyRes = await getShortlistedStudents({ college_id: 2, limit: 20, offset: 0 }, mockDb);
  assert.equal(legacyRes.total, 0);
  assert.equal(await getShortlistByIdScoped('sdp_502', 2, mockDb), null);
  assert.equal(await updateShortlist('sdp_502', { status: 'Selected' }, 2, mockDb), null);
});

test('7. Frontend shortlist validation and Offered/Offer-outcome status styles are supported', () => {
  const validOffered = validateShortlist({ company_id: 10, status: 'OFFERED' });
  assert.equal(validOffered.isValid, true);

  const offeredStyle = getStatusStyles('Offered');
  assert.match(offeredStyle.badge.light, /sky/);
  assert.match(offeredStyle.badge.dark, /sky/);

  assert.equal(getStatusStyles('declined'), getStatusStyles('Rejected'));
  assert.equal(getStatusStyles('revoked'), getStatusStyles('Rejected'));
  assert.equal(getStatusStyles('expired'), getStatusStyles('Rejected'));
});

test('8. Frontend nomination validation supports LPA / Not specified drive packages and scoped duplicate checks', () => {
  assert.equal(validatePackage('8 LPA'), '');
  assert.equal(validatePackage('Not specified', { allowUnspecified: true }), '');
  assert.notEqual(validatePackage('Not specified', { allowUnspecified: false }), '');

  const formCheck = validateFrontendNomination({
    studentId: 102,
    companyId: 10,
    company: 'TechCorp Solutions',
    driveId: 'rec_5',
    role: 'Software Engineer',
    package: '8 LPA',
    driveMode: true,
  });
  assert.equal(formCheck.isValid, true);

  const existingNoms = [
    { id: 1, student_id: 101, company_id: 10, company_name: 'TechCorp Solutions', drive_id: 5, status: 'Nominated' },
    { id: 2, student_id: 102, company_id: 99, company_name: 'Other Corp', drive_id: 6, status: 'Rejected' },
  ];

  // Different company allowed
  assert.equal(
    validateDuplicateNomination(101, existingNoms, { companyId: 99, companyName: 'Other Corp', driveId: 'rec_6' }).isDuplicate,
    false
  );
  // Same active company/drive rejected
  assert.equal(
    validateDuplicateNomination(101, existingNoms, { companyId: 10, companyName: 'TechCorp Solutions', driveId: 'rec_5' }).isDuplicate,
    true
  );
  // Rejected nomination allows re-nomination
  assert.equal(
    validateDuplicateNomination(102, existingNoms, { companyId: 99, companyName: 'Other Corp', driveId: 'rec_6' }).isDuplicate,
    false
  );
});

test('9. Backend nomination validation and nominateStudentService support rec_<id>, prevent active duplicates, and preserve unrelated statuses', async () => {
  assert.equal(validateBackendNomination({ student_id: 102, recruitment_drive_id: 5 }).isValid, true);
  assert.equal(validateBackendNomination({ student_id: 102 }).isValid, false);

  // Add a fresh eligible student 105 not yet in student_drive_progress for drive 5
  mockDb.state.students.push({
    id: 105,
    user_id: 1005,
    college_id: 2,
    name: 'Fresh Nominee',
    enrollment_no: 'PRG2026105',
    department: 'CSE',
    course: 'B.Tech',
    cgpa: 8.7,
    batch: '2026',
    email: 'fresh@pragati.com',
    placement_status: 'Eligible',
  });

  const beforeNomCount = mockDb.state.student_nominations.length;
  const created = await nominateStudentService(
    {
      student_id: 105,
      college_id: 2,
      recruitment_drive_id: 5,
      package: '12 LPA',
      nominated_by: 50,
    },
    mockDb
  );
  assert.equal(created.company_id, 10);
  assert.equal(created.company_name, 'TechCorp Solutions');
  assert.equal(created.status, 'Nominated');
  assert.equal(mockDb.state.student_nominations.length, beforeNomCount + 1);
  assert.ok(mockDb.state.student_drive_progress.some((p) => p.student_id === 105 && p.drive_id === 5 && p.stage === 'nominated'));

  // Duplicate active nomination for same drive rejects cleanly with 409 without duplicating rows
  await assert.rejects(
    () =>
      nominateStudentService(
        { student_id: 105, college_id: 2, recruitment_drive_id: 5, company_id: 10, nominated_by: 50 },
        mockDb
      ),
    (err) => err.statusCode === 409
  );
  assert.equal(mockDb.state.student_nominations.length, beforeNomCount + 1);

  // Re-nominating a Rejected candidate updates without duplicating rows
  mockDb.state.student_nominations.find((n) => n.student_id === 105).status = 'Rejected';
  mockDb.state.student_drive_progress.find((p) => p.student_id === 105 && p.drive_id === 5).stage = 'Rejected';

  const renominated = await nominateStudentService(
    { student_id: 105, college_id: 2, recruitment_drive_id: 5, company_id: 10, nominated_by: 50 },
    mockDb
  );
  assert.equal(renominated.status, 'Nominated');
  assert.equal(mockDb.state.student_nominations.length, beforeNomCount + 1);
  assert.equal(mockDb.state.student_drive_progress.find((p) => p.student_id === 105 && p.drive_id === 5).stage, 'nominated');

  // Formatted drive packages render cleanly without duplicate LPA suffix
  assert.equal(formatPackage('8 LPA'), '₹8 LPA');
  assert.equal(formatPackage(12), '₹12 LPA');
  assert.equal(formatPackage('Not specified'), 'Not specified');
});
