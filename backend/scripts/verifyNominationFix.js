import { pool } from '../config/db.js';
import { getNominationStatistics } from '../models/collegeNominationStatistics.model.js';
import { getEligibleStudents } from '../models/collegeEligibilities.model.js';
import { getAllNominations } from '../models/collegeNominations.model.js';
import { getShortlistedStudents } from '../models/collegeShortlists.model.js';

async function verify() {
  try {
    console.log('=== VERIFYING COLLEGE 2 (User college@pragati.com) ===');
    const stats2 = await getNominationStatistics(2);
    console.log('College 2 Stats:', stats2);

    const eligible2 = await getEligibleStudents({ collegeId: 2, limit: 10, offset: 0 });
    console.log('College 2 Eligible count:', eligible2.total, 'Rows count:', eligible2.rows.length);
    console.log('Eligible student:', eligible2.rows.map(r => ({ id: r.id, name: r.name, cgpa: r.cgpa })));

    const nom2 = await getAllNominations({ college_id: 2, limit: 10, offset: 0 });
    console.log('College 2 Nominations count:', nom2.total, 'Rows:', nom2.rows);

    const short2 = await getShortlistedStudents({ college_id: 2, limit: 10, offset: 0 });
    console.log('College 2 Shortlists count:', short2.total, 'Rows:', short2.rows);

    console.log('\n=== VERIFYING COLLEGE 1 ===');
    const stats1 = await getNominationStatistics(1);
    console.log('College 1 Stats:', stats1);
    const eligible1 = await getEligibleStudents({ collegeId: 1, limit: 10, offset: 0 });
    console.log('College 1 Eligible count:', eligible1.total);

    console.log('\n=== VERIFYING COLLEGE 3 ===');
    const stats3 = await getNominationStatistics(3);
    console.log('College 3 Stats:', stats3);
    const eligible3 = await getEligibleStudents({ collegeId: 3, limit: 10, offset: 0 });
    console.log('College 3 Eligible count:', eligible3.total);

    console.log('\n=== VERIFYING DRIVE SELECTION FOR COLLEGE 2 ===');
    // Drive 2: Microsoft (allows IT, CSE)
    const eligibleForDrive2 = await getEligibleStudents({ collegeId: 2, driveId: 2, limit: 10, offset: 0 });
    console.log('Drive 2 (IT/CSE) Eligible for College 2:', eligibleForDrive2.total, eligibleForDrive2.rows.map(r => ({ name: r.name, already_nominated: r.already_nominated })));

    // Drive 4: Wipro (allows Computer Science only)
    const eligibleForDrive4 = await getEligibleStudents({ collegeId: 2, driveId: 4, limit: 10, offset: 0 });
    console.log('Drive 4 (Computer Science only) Eligible for College 2:', eligibleForDrive4.total);

    // Consistency check:
    console.log('\n=== CONSISTENCY CHECK ===');
    const consistent = stats2.eligible_count === eligible2.total &&
                       stats2.nominated_count === nom2.total &&
                       stats2.shortlisted_count === short2.total;
    console.log('College 2 Summary Cards match Table Rows exactly:', consistent);
  } catch (err) {
    console.error('Verification error:', err);
  } finally {
    await pool.end();
  }
}

verify();

