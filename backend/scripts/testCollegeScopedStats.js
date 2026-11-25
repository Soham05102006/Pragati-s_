import { pool } from '../config/db.js';
import { MIN_CGPA_FOR_ELIGIBILITY } from '../constants/collegeStudentNominations.constants.js';

async function test() {
  try {
    for (const collegeId of [1, 2, 3, null]) {
      const params = [MIN_CGPA_FOR_ELIGIBILITY];
      let collegeFilter = '';
      if (collegeId) {
        params.push(collegeId);
        collegeFilter = 'AND s.college_id = $2';
      }

      const eligibleQuery = await pool.query(`
        SELECT COUNT(*) as eligible_count
        FROM students s
        WHERE s.cgpa >= $1
          AND s.placement_status != 'Placed'
          AND s.id NOT IN (
            SELECT student_id FROM student_nominations WHERE status NOT IN ('Rejected', 'Withdrawn')
          )
          ${collegeFilter}
      `, params);

      const nomParams = collegeId ? [collegeId] : [];
      const nomFilter = collegeId ? 'WHERE s.college_id = $1' : '';
      const nomQuery = await pool.query(`
        SELECT 
          COUNT(*) as total_nominated,
          COUNT(CASE WHEN sn.status = 'Approved' THEN 1 END) as approved_count,
          COUNT(CASE WHEN sn.status = 'Rejected' THEN 1 END) as rejected_count,
          COUNT(CASE WHEN sn.status IN ('Pending', 'Waiting', 'Nominated') THEN 1 END) as waiting_count
        FROM student_nominations sn
        JOIN students s ON s.id = sn.student_id
        ${nomFilter}
      `, nomParams);

      const slParams = collegeId ? [collegeId] : [];
      const slFilter = collegeId ? 'WHERE s.college_id = $1' : '';
      const slQuery = await pool.query(`
        SELECT 
          COUNT(*) as shortlisted_count,
          COUNT(CASE WHEN ss.status = 'Selected' THEN 1 END) as selected_count
        FROM shortlisted_students ss
        JOIN students s ON s.id = ss.student_id
        ${slFilter}
      `, slParams);

      console.log(`=== College ID ${collegeId} ===`);
      console.log('Eligible:', eligibleQuery.rows[0].eligible_count);
      console.log('Nominations:', nomQuery.rows[0]);
      console.log('Shortlists:', slQuery.rows[0]);
    }
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await pool.end();
  }
}

test();

