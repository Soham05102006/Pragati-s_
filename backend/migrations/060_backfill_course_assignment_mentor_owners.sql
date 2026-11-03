-- 060_backfill_course_assignment_mentor_owners.sql
-- Backfill mentor ownership for assignments where mentees are associated through course access

WITH student_mentors AS (
  SELECT s.id AS student_id, mba.mentor_id
  FROM students s
  JOIN mentor_batch_assignments mba
    ON LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
   AND mba.status = 'active'
  WHERE mba.mentor_id IS NOT NULL

  UNION

  SELECT sdp.student_id, m.id AS mentor_id
  FROM student_drive_progress sdp
  JOIN recruitment_drives rd ON rd.id = sdp.drive_id
  JOIN mentors m ON m.user_id = rd.mentor_id
  WHERE m.id IS NOT NULL

  UNION

  SELECT s.id AS student_id, c.mentor_id
  FROM students s
  JOIN mentor_course_student_access mcsa
    ON mcsa.student_id = s.user_id
  JOIN courses c
    ON c.id = mcsa.course_id
  WHERE c.mentor_id IS NOT NULL
),
unambiguous_student_mentors AS (
  SELECT student_id, MIN(mentor_id) AS mentor_id
  FROM student_mentors
  GROUP BY student_id
  HAVING COUNT(DISTINCT mentor_id) = 1
)
UPDATE assignments a
SET mentor_id = usm.mentor_id
FROM unambiguous_student_mentors usm
WHERE a.student_id = usm.student_id
  AND a.mentor_id IS NULL;

