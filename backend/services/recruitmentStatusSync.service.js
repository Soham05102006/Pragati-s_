const SHORTLIST_OR_LATER_STAGES = new Set([
  'shortlisted',
  'shortlist',
  'interview',
  'interviews',
  'technical_interview',
  'hr_interview',
  'hr',
  'offered',
  'selected',
  'hired',
  'accepted',
]);

/**
 * Maps a recruitment pipeline stage/offer outcome to valid CHECK-constrained statuses
 * for student_nominations and shortlisted_students without fabricating duplicate nominations.
 */
export const mapRecruitmentStageToStatuses = (stage) => {
  const s = String(stage || '').trim().toLowerCase();
  if (['selected', 'hired', 'accepted'].includes(s)) {
    return { nominationStatus: 'Selected', shortlistStatus: 'Selected' };
  }
  if (['rejected', 'declined', 'revoked', 'expired', 'fail', 'failed'].includes(s)) {
    return { nominationStatus: 'Rejected', shortlistStatus: 'Rejected' };
  }
  if (
    SHORTLIST_OR_LATER_STAGES.has(s) ||
    ['pass', 'passed', 'cleared', 'offer_sent', 'pending', 'sent'].includes(s)
  ) {
    // student_nominations CHECK constraint only allows ('Nominated','Shortlisted','Selected','Rejected','Withdrawn')
    // and shortlisted_students only allows ('Shortlisted','Selected','Rejected','On Hold')
    return { nominationStatus: 'Shortlisted', shortlistStatus: 'Shortlisted' };
  }
  return { nominationStatus: null, shortlistStatus: null };
};

/**
 * Synchronizes existing student_nominations and shortlisted_students rows when company
 * recruitment or offer status changes. Never creates unsolicited/duplicate nominations
 * for students who applied directly without a nomination.
 */
export const syncRecruitmentProgressToCollege = async (
  db,
  { studentIds = [], companyId, stage, round = null } = {}
) => {
  const parsedCompanyId = Number(companyId);
  const validStudentIds = Array.from(
    new Set(
      (Array.isArray(studentIds) ? studentIds : [studentIds])
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  );
  if (!Number.isInteger(parsedCompanyId) || parsedCompanyId <= 0 || validStudentIds.length === 0) {
    return;
  }

  const { nominationStatus, shortlistStatus } = mapRecruitmentStageToStatuses(stage);
  if (!nominationStatus && !shortlistStatus) return;

  if (nominationStatus) {
    await db.query(
      `UPDATE student_nominations
       SET status = $1,
           updated_at = NOW()
       WHERE student_id = ANY($2::int[])
         AND company_id = $3
         AND status <> $1`,
      [nominationStatus, validStudentIds, parsedCompanyId]
    );
  }

  if (shortlistStatus) {
    await db.query(
      `UPDATE shortlisted_students
       SET status = $1,
           round = COALESCE($2, round),
           updated_at = NOW()
       WHERE student_id = ANY($3::int[])
         AND company_id = $4`,
      [shortlistStatus, round || null, validStudentIds, parsedCompanyId]
    );

    if (shortlistStatus === 'Shortlisted' || shortlistStatus === 'Selected') {
      // Backfill shortlisted_students ONLY for students that already have an existing nomination row
      // so NOT NULL nomination_id constraints are respected and no duplicate nominations are created.
      await db.query(
        `INSERT INTO shortlisted_students (
           nomination_id,
           student_id,
           company_id,
           company_name,
           round,
           status,
           college_id,
           remarks,
           shortlist_date,
           updated_at
         )
         SELECT
           n.id,
           n.student_id,
           n.company_id,
           n.company_name,
           COALESCE($3, 'Initial'),
           $4,
           COALESCE(n.college_id, s.college_id),
           n.remarks,
           NOW(),
           NOW()
         FROM student_nominations n
         JOIN students s ON s.id = n.student_id
         WHERE n.student_id = ANY($1::int[])
           AND n.company_id = $2
           AND NOT EXISTS (
             SELECT 1
             FROM shortlisted_students ss
             WHERE ss.nomination_id = n.id
                OR (ss.student_id = n.student_id AND ss.company_id = n.company_id)
           )`,
        [validStudentIds, parsedCompanyId, round || 'Initial', shortlistStatus]
      );
    }
  }
};
