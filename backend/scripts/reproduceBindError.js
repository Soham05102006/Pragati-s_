import { getEligibleStudents } from '../models/collegeEligibilities.model.js';
import { getAllNominations } from '../models/collegeNominations.model.js';
import { getStudentsService } from '../services/collegeNominations.service.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { pool } from '../config/db.js';

async function test() {
  console.log('Testing eligible students with driveId...');
  try {
    const el = await getEligibleStudents({
      collegeId: 2,
      driveId: 54,
      limit: 10,
      offset: 0
    });
    console.log('Eligible students success:', el.total);
  } catch (err) {
    console.error('Eligible students error:', err.message);
  }

  console.log('\nTesting nominations with driveId...');
  try {
    const nom = await getStudentsService({
      driveId: 54,
      limit: 10,
      page: 1
    }, 2);
    console.log('Nominations success:', nom.nominations.length);
  } catch (err) {
    console.error('Nominations error:', err.message);
  }

  console.log('\nTesting nomination statistics with driveId/collegeId...');
  try {
    const stats = await getNominationStatistics(2, 54);
    console.log('Stats success:', stats);
  } catch (err) {
    console.error('Stats error:', err.message);
  }

  await pool.end();
}

test();
