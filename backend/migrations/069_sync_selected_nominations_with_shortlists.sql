-- Link shortlist rows to their nomination and make nomination status match
-- shortlist "Selected" status. Safe to run more than once.

UPDATE shortlisted_students s
SET nomination_id = n.id
FROM student_nominations n
WHERE s.nomination_id IS NULL
  AND n.student_id = s.student_id
  AND n.company_id = s.company_id;

UPDATE student_nominations n
SET status = 'Selected',
    updated_at = NOW()
FROM shortlisted_students s
WHERE s.student_id = n.student_id
  AND s.company_id = n.company_id
  AND s.status = 'Selected'
  AND n.status <> 'Selected';
