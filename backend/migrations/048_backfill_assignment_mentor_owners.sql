WITH student_mentors AS (
  SELECT s.id AS student_id, mba.mentor_id
  FROM students s
  JOIN mentor_batch_assignments mba
    ON LOWER(BTRIM(mba.batch_id)) = LOWER(BTRIM(s.batch))
   AND mba.status = 'active'

  UNION

  SELECT sdp.student_id, m.id AS mentor_id
  FROM student_drive_progress sdp
  JOIN recruitment_drives rd ON rd.id = sdp.drive_id
  JOIN mentors m ON m.user_id = rd.mentor_id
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
