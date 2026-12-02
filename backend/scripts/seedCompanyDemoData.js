import { pool } from '../config/db.js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
import { assertSafeDemoSeedExecution } from '../utils/demoSeedGuard.js';

export async function seedCompanyDemoData() {
  assertSafeDemoSeedExecution('seedCompanyDemoData.js');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🔄 Starting Company Demo Data Seeding...');

    // 1. Ensure Company records are properly linked and updated
    await client.query(`
      UPDATE companies
      SET 
        name = 'Pragati Technologies',
        email = 'company@pragati.com',
        location = 'Bangalore, Karnataka',
        industry = 'Information Technology',
        size = '500-1000 employees',
        status = 'approved',
        website = 'https://pragati.edu',
        description = 'Leading enterprise cloud and campus recruitment technology platform.',
        default_work_mode = 'Hybrid',
        currency = 'INR'
      WHERE id = 5;
    `);

    await client.query(`
      UPDATE companies
      SET 
        name = 'TechCorp India',
        email = 'recruiter@techcorp.com',
        location = 'Hyderabad, Telangana',
        industry = 'Information Technology',
        size = '1000+ employees',
        status = 'approved',
        website = 'https://techcorp.com',
        description = 'Global enterprise technology consulting and software engineering leader.',
        default_work_mode = 'Hybrid',
        currency = 'INR'
      WHERE id = 4;
    `);

    await client.query(`
      UPDATE companies
      SET 
        name = 'TechNova Solutions',
        email = 'contact@technova.com',
        location = 'Pune, Maharashtra',
        industry = 'Software Services',
        size = '100-500 employees',
        status = 'approved',
        website = 'https://technova.io',
        description = 'Next-generation AI and software development services.',
        default_work_mode = 'Remote',
        currency = 'INR'
      WHERE id = 1;
    `);

    // Clean existing drives and dependent data for clean re-seeding
    await client.query(`DELETE FROM offers WHERE company_id IN (1, 4, 5, 6);`);
    await client.query(`DELETE FROM student_drive_progress WHERE company_id IN (1, 4, 5, 6);`);
    await client.query(`DELETE FROM recruitment_drives WHERE company_id IN (1, 4, 5, 6);`);

    // 2. Insert Recruitment Drives for company 5 and company 4
    const companyIds = [5, 4];
    const createdDriveIds = [];

    for (const cId of companyIds) {
      const drivesData = [
        {
          title: 'Full Stack Web Developer 2026',
          jobTitle: 'Full Stack Web Developer',
          department: 'Engineering',
          salaryPackage: '12 LPA',
          workMode: 'Hybrid',
          location: 'Bangalore',
          status: 'active',
          currentStage: 'application',
          requiredSkills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript'],
          minGpa: 7.0,
          maxOpenings: 15,
          daysDeadline: 30,
        },
        {
          title: 'Cloud & DevOps Engineer Drive',
          jobTitle: 'Cloud & DevOps Engineer',
          department: 'Infrastructure',
          salaryPackage: '14 LPA',
          workMode: 'Remote',
          location: 'Bangalore',
          status: 'active',
          currentStage: 'screening',
          requiredSkills: ['AWS', 'Docker', 'Kubernetes', 'CI/CD'],
          minGpa: 7.5,
          maxOpenings: 8,
          daysDeadline: 25,
        },
        {
          title: 'AI & Data Science Specialist',
          jobTitle: 'AI & Data Science Specialist',
          department: 'Data Science',
          salaryPackage: '16 LPA',
          workMode: 'Onsite',
          location: 'Hyderabad',
          status: 'active',
          currentStage: 'training',
          requiredSkills: ['Python', 'PyTorch', 'SQL', 'FastAPI'],
          minGpa: 8.0,
          maxOpenings: 5,
          daysDeadline: 40,
        },
        {
          title: 'Frontend React Specialist',
          jobTitle: 'Frontend React Engineer',
          department: 'Frontend',
          salaryPackage: '10 LPA',
          workMode: 'Hybrid',
          location: 'Bangalore',
          status: 'completed',
          currentStage: 'selection',
          requiredSkills: ['React', 'TailwindCSS', 'JavaScript'],
          minGpa: 6.5,
          maxOpenings: 10,
          daysDeadline: -10,
        },
      ];

      for (const d of drivesData) {
        const driveRes = await client.query(
          `INSERT INTO recruitment_drives (
             company_id, title, job_title, department, salary_package,
             work_mode, location, status, current_stage, required_skills,
             min_gpa, max_openings, deadline, application_deadline, created_at, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW() + ($13 || ' days')::INTERVAL, NOW() + ($13 || ' days')::INTERVAL, NOW(), NOW())
           RETURNING id, company_id`,
          [
            cId,
            d.title,
            d.jobTitle,
            d.department,
            d.salaryPackage,
            d.workMode,
            d.location,
            d.status,
            d.currentStage,
            d.requiredSkills,
            d.minGpa,
            d.maxOpenings,
            d.daysDeadline,
          ]
        );
        createdDriveIds.push(driveRes.rows[0]);
      }
    }

    console.log(`✅ Seeded ${createdDriveIds.length} recruitment drives across companies.`);

    // 3. Link real students to drives in student_drive_progress
    const studentRes = await client.query(`SELECT id, college_id FROM students ORDER BY id ASC LIMIT 11`);
    const students = studentRes.rows;

    const stagesDistribution = [
      { stage: 'selected', currentStage: 'selection', score: 94.0, progress: 100.0, shortlisted: true },
      { stage: 'selected', currentStage: 'selection', score: 91.5, progress: 95.0, shortlisted: true },
      { stage: 'interviews', currentStage: 'interviews', score: 86.0, progress: 85.0, shortlisted: true },
      { stage: 'interviews', currentStage: 'interviews', score: 84.5, progress: 80.0, shortlisted: true },
      { stage: 'shortlist', currentStage: 'shortlist', score: 81.0, progress: 75.0, shortlisted: true },
      { stage: 'shortlist', currentStage: 'shortlist', score: 78.5, progress: 70.0, shortlisted: true },
      { stage: 'tested', currentStage: 'screening', score: 74.0, progress: 60.0, shortlisted: false },
      { stage: 'tested', currentStage: 'screening', score: 71.0, progress: 50.0, shortlisted: false },
      { stage: 'applied', currentStage: 'application', score: 68.0, progress: 30.0, shortlisted: false },
      { stage: 'applied', currentStage: 'application', score: 65.0, progress: 25.0, shortlisted: false },
      { stage: 'applied', currentStage: 'application', score: 62.0, progress: 20.0, shortlisted: false },
    ];

    const sdpRecords = [];
    const primaryDrives = createdDriveIds.filter(d => d.company_id === 5);

    for (let i = 0; i < students.length; i++) {
      const student = students[i];
      const targetDrive = primaryDrives[i % primaryDrives.length];
      const stageInfo = stagesDistribution[i % stagesDistribution.length];

      const sdpRes = await client.query(
        `INSERT INTO student_drive_progress (
           student_id, drive_id, company_id, college_id,
           stage, current_stage, assessment_score, training_completion,
           is_shortlisted, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
         RETURNING id, student_id, drive_id, company_id, stage`,
        [
          student.id,
          targetDrive.id,
          targetDrive.company_id,
          student.college_id || 1,
          stageInfo.stage,
          stageInfo.currentStage,
          stageInfo.score,
          stageInfo.progress,
          stageInfo.shortlisted,
        ]
      );
      sdpRecords.push(sdpRes.rows[0]);
    }

    console.log(`✅ Seeded ${sdpRecords.length} student drive progress records for company recruitment pipeline.`);

    // 4. Seed Interviews
    const interviewerUserRes = await client.query(`SELECT id FROM users WHERE role = 'company' LIMIT 1`);
    const interviewerId = interviewerUserRes.rows[0]?.id || 8;

    const interviewCandidates = sdpRecords.filter(r => r.stage === 'interviews' || r.stage === 'selected');
    for (let i = 0; i < interviewCandidates.length; i++) {
      const cand = interviewCandidates[i];
      const isCompleted = cand.stage === 'selected';
      await client.query(
        `INSERT INTO interviews (
           application_id, drive_id, student_id, interviewer_id,
           interview_type, meeting_link, feedback, result, attendance,
           scheduled_at, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
        [
          cand.id,
          cand.drive_id,
          cand.student_id,
          interviewerId,
          i % 2 === 0 ? 'Technical Round 1' : 'System Design & Problem Solving',
          'https://meet.google.com/rec-interview-' + cand.id,
          isCompleted ? 'Strong algorithmic foundation and solid backend project architecture.' : 'Scheduled for upcoming review.',
          isCompleted ? 'PASS' : 'PENDING',
          isCompleted ? 'present' : 'pending',
          isCompleted ? new Date(Date.now() - 86400000 * 2) : new Date(Date.now() + 86400000 * 3),
        ]
      );
    }
    console.log(`✅ Seeded ${interviewCandidates.length} interviews.`);

    // 5. Seed Offers
    const selectedCandidates = sdpRecords.filter(r => r.stage === 'selected');
    for (let i = 0; i < selectedCandidates.length; i++) {
      const cand = selectedCandidates[i];
      await client.query(
        `INSERT INTO offers (
           company_id, drive_id, student_id, job_title,
           salary, package, status, offer_status, joining_date,
           offer_letter_number, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, (NOW() + INTERVAL '90 days')::DATE, $9, NOW())`,
        [
          cand.company_id,
          cand.drive_id,
          cand.student_id,
          i === 0 ? 'Full Stack Web Developer' : 'Cloud & DevOps Engineer',
          i === 0 ? '12 LPA' : '14 LPA',
          i === 0 ? '12 LPA' : '14 LPA',
          i === 0 ? 'accepted' : 'sent',
          i === 0 ? 'ACCEPTED' : 'SENT',
          `OFF-PRAGATI-2026-${cand.company_id}-${cand.student_id}-${i + 1}`,
        ]
      );
    }
    console.log(`✅ Seeded ${selectedCandidates.length} job offers.`);

    // 6. Seed Notifications for company users
    const companyUserIds = [8, 7, 9];
    for (const uId of companyUserIds) {
      const sampleNotifications = [
        { title: 'Drive Published: Full Stack Web Developer 2026', message: 'Your campus recruitment drive is now live for all partnered colleges.', type: 'info' },
        { title: 'New Application Received', message: 'Candidate Rahul Sharma applied for Full Stack Web Developer.', type: 'info' },
        { title: 'Assessment Benchmark Cleared', message: 'Priya Patel scored 91.5% in technical assessment screening.', type: 'success' },
        { title: 'Interview Scheduled', message: 'System Design round scheduled with Arjun Kumar for upcoming drive.', type: 'info' },
        { title: 'Offer Accepted! 🎉', message: 'Candidate Rahul Sharma accepted the 12 LPA job offer letter.', type: 'success' }
      ];

      for (const n of sampleNotifications) {
        await client.query(
          `INSERT INTO notifications (user_id, title, message, type, is_read, link_url, created_at)
           VALUES ($1, $2, $3, $4, false, '', NOW() - INTERVAL '1 hour')`,
          [uId, n.title, n.message, n.type]
        );
      }
    }
    console.log('✅ Seeded notification history for company recruiters.');

    // 7. Seed Team Members for company 5 and company 4
    for (const cId of [5, 4]) {
      const team = [
        { name: 'Vikram Malhotra', email: 'vikram.recruiter@pragati.edu', role: 'Lead Technical Recruiter' },
        { name: 'Sarah Jenkins', email: 'sarah.engineering@pragati.edu', role: 'Engineering Manager' },
        { name: 'Neha Kulkarni', email: 'neha.talent@pragati.edu', role: 'Campus Talent Partner' },
      ];

      for (const t of team) {
        await client.query(
          `INSERT INTO company_team_members (id, company_id, full_name, email, role, is_active, created_at)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, true, NOW())
           ON CONFLICT DO NOTHING`,
          [cId, t.name, t.email, t.role]
        );
      }
    }
    console.log('✅ Seeded company team members.');

    await client.query('COMMIT');
    console.log('🎉 Successfully seeded comprehensive company testing data!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Failed to seed company demo data:', err.message);
  } finally {
    client.release();
  }
}

// Auto-run if executed directly
if (process.argv[1] && process.argv[1].includes('seedCompanyDemoData.js')) {
  seedCompanyDemoData().then(() => process.exit(0));
}
