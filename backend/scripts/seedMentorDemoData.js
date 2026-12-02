import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
import { assertSafeDemoSeedExecution } from "../utils/demoSeedGuard.js";

assertSafeDemoSeedExecution("seedMentorDemoData.js");

const mentorUserIdArg = process.argv.find((arg) => arg.startsWith("--mentor-user-id="));
const mentorUserId = Number(mentorUserIdArg?.split("=")[1]);

if (!Number.isInteger(mentorUserId) || mentorUserId <= 0) {
  console.error("Usage: npm run seed:mentor-demo -- --mentor-user-id=<mentor user id>");
  process.exit(1);
}

const demoStudents = [
  {
    name: "Aisha Menon",
    email: "demo.mentee.aisha@example.invalid",
    phone: "+91 90000 10001",
    skills: ["JavaScript", "React", "HTML"],
    progress: 25,
    completedLessons: 1,
  },
  {
    name: "Dev Patel",
    email: "demo.mentee.dev@example.invalid",
    phone: "+91 90000 10002",
    skills: ["JavaScript", "Node.js", "PostgreSQL"],
    progress: 50,
    completedLessons: 2,
  },
  {
    name: "Rohan Iyer",
    email: "demo.mentee.rohan@example.invalid",
    phone: "+91 90000 10003",
    skills: ["React", "REST APIs", "Git"],
    progress: 100,
    completedLessons: 4,
  },
];

const courseTitle = "Demo: Practical Full-Stack Product Engineering";
const quizTitle = "Demo: Web Systems Knowledge Check";
const challengeTitle = "Demo: Rate-Limited API Challenge";

const ensureDemoStudent = async (client, student) => {
  let userResult = await client.query(
    `SELECT u.id, u.role
     FROM users u
     WHERE LOWER(u.email) = LOWER($1)`,
    [student.email],
  );
  let user = userResult.rows[0];

  if (!user) {
    const conflictingAuthUser = await client.query(
      `SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1)`,
      [student.email],
    );
    if (conflictingAuthUser.rowCount) {
      throw new Error(`Demo email is already attached to an auth account: ${student.email}`);
    }

    const passwordHash = await bcrypt.hash(randomUUID(), 10);
    const authResult = await client.query(
      `INSERT INTO auth_users (uuid_id, email, password_hash, role)
       VALUES ($1, $2, $3, 'student')
       RETURNING id`,
      [randomUUID(), student.email, passwordHash],
    );
    userResult = await client.query(
      `INSERT INTO users (full_name, auth_user_id, email, role, phone)
       VALUES ($1, $2, $3, 'student', $4)
       RETURNING id, role`,
      [student.name, authResult.rows[0].id, student.email, student.phone],
    );
    user = userResult.rows[0];
  }

  if (String(user.role).toLowerCase() !== "student") {
    throw new Error(`Reserved demo email is not linked to a student account: ${student.email}`);
  }

  const existingStudent = await client.query(
    `SELECT id, user_id, name
     FROM students
     WHERE LOWER(email) = LOWER($1)`,
    [student.email],
  );
  if (existingStudent.rows[0]) {
    if (Number(existingStudent.rows[0].user_id) !== Number(user.id)) {
      throw new Error(`Demo student email belongs to another account: ${student.email}`);
    }
    return { ...existingStudent.rows[0], user_id: Number(user.id) };
  }

  const studentResult = await client.query(
    `INSERT INTO students (
       user_id, name, full_name, email, phone, status, profile_verified,
       skills, enrollment_year, graduation_year, course, batch, branch, department,
       semester, cgpa, bio, profile_completeness
     )
     VALUES (
       $1, $2, $2, $3, $4, 'verified', FALSE,
       $5::text[], EXTRACT(YEAR FROM CURRENT_DATE)::int, EXTRACT(YEAR FROM CURRENT_DATE)::int + 1,
       'Full-Stack Web Development', 'Demo-2026',
       'Computer Science', 'Software Engineering', 6, 8.2,
       'Persistent mentor-module demonstration account.', 72
     )
     RETURNING id, user_id, name`,
    [user.id, student.name, student.email, student.phone, student.skills],
  );
  return studentResult.rows[0];
};

const getOrCreateCourse = async (client, mentorId) => {
  let result = await client.query(
    `SELECT id FROM courses WHERE mentor_id = $1 AND title = $2 LIMIT 1`,
    [mentorId, courseTitle],
  );
  if (result.rows[0]) return Number(result.rows[0].id);

  result = await client.query(
    `INSERT INTO courses (
       mentor_id, title, description, short_description, category, subcategory,
       level, language, estimated_duration, visibility, pricing_model, currency,
       base_price, skill_tags, status, access_visibility, additional_categories,
       additional_tags, requirements, allow_self_enroll, require_approval,
       enable_certificate, downloadable_certificate, enable_discussion,
       enable_reviews, meta_title, meta_description
     )
     VALUES (
       $1, $2,
       'Build and review a production-style learning product with practical web engineering milestones.',
       'A six-week guided full-stack product build.',
       'Software Development', 'Full-Stack Development', 'Intermediate', 'English',
       '6 weeks', 'Published', 'Free', 'INR', 0,
       ARRAY['JavaScript', 'React', 'Node.js', 'PostgreSQL'],
       'published', 'Everyone', ARRAY['Web Development'],
       ARRAY['JavaScript', 'React', 'APIs', 'PostgreSQL'],
       'Working knowledge of JavaScript and basic Git.',
       TRUE, FALSE, TRUE, TRUE, TRUE, TRUE,
       $3, 'Persistent demo course for the Mentor Module.'
     )
     RETURNING id`,
    [mentorId, courseTitle, courseTitle],
  );
  return Number(result.rows[0].id);
};

const getOrCreateModule = async (client, courseId) => {
  let result = await client.query(
    `SELECT id FROM modules WHERE course_id = $1 AND title = $2 LIMIT 1`,
    [courseId, "Product foundations and API design"],
  );
  if (result.rows[0]) return Number(result.rows[0].id);

  result = await client.query(
    `INSERT INTO modules (course_id, title, order_index)
     VALUES ($1, 'Product foundations and API design', 1)
     RETURNING id`,
    [courseId],
  );
  return Number(result.rows[0].id);
};

const ensureLessons = async (client, moduleId) => {
  const lessonDefinitions = [
    ["Demo: Define a product problem", "Article", "Turn a user need into a concise problem statement.", 600],
    ["Demo: Design a REST API contract", "Lesson", "Model resources, validation, and error responses.", 900],
    ["Demo: Build a React data workflow", "Video", "Connect a React interface to an authenticated API.", 1200],
    ["Demo: Test a PostgreSQL-backed feature", "Lesson", "Verify persistence, ownership, and repeatable tests.", 900],
  ];
  const lessonIds = [];

  for (const [index, [title, type, description, durationSeconds]] of lessonDefinitions.entries()) {
    let result = await client.query(
      `SELECT id
       FROM lessons
       WHERE mentor_module_id = $1 AND title = $2
       LIMIT 1`,
      [moduleId, title],
    );
    if (!result.rows[0]) {
      result = await client.query(
        `INSERT INTO lessons (
           module_id, mentor_module_id, title, lesson_type, description,
           duration, duration_sec, status, order_index, lesson_order
         )
         SELECT cm.id, m.id, $2, $3, $4, $5, $6, 'published', $7, $7
         FROM modules m
         JOIN course_modules cm ON cm.source_mentor_module_id = m.id
         WHERE m.id = $1
         RETURNING id`,
        [moduleId, title, type, description, `${Math.ceil(durationSeconds / 60)} min`, durationSeconds, index + 1],
      );
    }
    if (!result.rows[0]) {
      throw new Error("Could not resolve the course module bridge while adding demo lessons.");
    }
    lessonIds.push(Number(result.rows[0].id));
  }

  return lessonIds;
};

const ensureAssessment = async (client, {
  mentorUserId: creatorId,
  title,
  type,
  difficulty = "Medium",
  totalMarks = 100,
  timeLimit = 30,
  activityType = null,
  description,
  activityConfiguration = {},
  activityTags = ["demo"],
}) => {
  const existing = await client.query(
    `SELECT id FROM assessments WHERE created_by = $1 AND title = $2 LIMIT 1`,
    [creatorId, title],
  );
  if (existing.rows[0]) return Number(existing.rows[0].id);

  const result = await client.query(
    `INSERT INTO assessments (
       title, description, type, difficulty, time_limit_minutes, total_marks,
       status, created_by, published_at, activity_type, activity_instructions,
       due_at, available_from, assign_to, activity_tags, activity_configuration,
       enable_discussion, allow_file_submissions, add_to_calendar,
       shuffle_questions, shuffle_options, max_attempts, passing_percentage,
       review_enabled
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, 'active', $7, NOW(), $8,
       'Complete the work independently and include a brief explanation of your approach.',
       NOW() + INTERVAL '10 days', NOW() - INTERVAL '1 day', 'All mentees',
       $9::text[], $10::jsonb, TRUE, TRUE, TRUE, TRUE, TRUE, 2, 60, TRUE
     )
     RETURNING id`,
    [
      title,
      description,
      type,
      difficulty,
      timeLimit,
      totalMarks,
      creatorId,
      activityType,
      activityTags,
      JSON.stringify(activityConfiguration),
    ],
  );
  return Number(result.rows[0].id);
};

const ensureQuestion = async (client, mentorId, question) => {
  let result = await client.query(
    `SELECT id FROM question_bank WHERE mentor_id = $1 AND body = $2 LIMIT 1`,
    [mentorId, question.body],
  );
  let questionId = result.rows[0]?.id;
  if (!questionId) {
    result = await client.query(
      `INSERT INTO question_bank (
         mentor_id, type, difficulty, body, options_json, correct_json, time_limit_sec
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
       RETURNING id`,
      [
        mentorId,
        question.type,
        question.difficulty,
        question.body,
        JSON.stringify(question.options),
        JSON.stringify(question.correct),
        question.timeLimit,
      ],
    );
    questionId = result.rows[0].id;
  }

  for (const tag of ["demo", "web-systems"]) {
    await client.query(
      `INSERT INTO question_tags (question_id, tag_name)
       SELECT $1::integer, $2::varchar(100)
       WHERE NOT EXISTS (
         SELECT 1 FROM question_tags WHERE question_id = $1::integer AND tag_name = $2::varchar(100)
       )`,
      [questionId, tag],
    );
  }
  return Number(questionId);
};

const ensureAssignment = async (client, mentorId, student, title, subject, dueDays) => {
  let result = await client.query(
    `SELECT id FROM assignments
     WHERE mentor_id = $1 AND student_id = $2 AND title = $3
     LIMIT 1`,
    [mentorId, student.id, title],
  );
  if (result.rows[0]) return Number(result.rows[0].id);

  result = await client.query(
    `INSERT INTO assignments (
       mentor_id, student_id, title, subject, description, due_date, total_marks,
       status, submission_type, grace_days, penalty_per_day, allow_resubmission,
       max_resubmissions
     )
     VALUES (
       $1, $2, $3, $4, $5, CURRENT_DATE + $6::integer, 100,
       'Open', 'both', 2, 5, TRUE, 2
     )
     RETURNING id`,
    [
      mentorId,
      student.id,
      title,
      subject,
      "Demo assignment: submit the implementation notes and a short test plan.",
      dueDays,
    ],
  );
  return Number(result.rows[0].id);
};

const ensureLiveSession = async (client, mentorId, title, isUpcoming) => {
  let result = await client.query(
    `SELECT id FROM live_sessions WHERE mentor_id = $1 AND title = $2 LIMIT 1`,
    [mentorId, title],
  );
  if (result.rows[0]) return Number(result.rows[0].id);

  const offset = isUpcoming ? 5 : -3;
  const status = isUpcoming ? "Upcoming" : "Completed";
  const sessionType = isUpcoming ? "webinar" : "interactive";
  result = await client.query(
    `INSERT INTO live_sessions (
       mentor_id, title, session_type, scheduled_at, trainer, date, time,
       duration, status, drive_id, room_name, meeting_url
     )
     VALUES (
       $1, $2, $3, NOW() + ($4::integer * INTERVAL '1 day'), $5,
       CURRENT_DATE + $4::integer, $6, '60 minutes', $7, NULL, $8, $9
     )
     RETURNING id`,
    [
      mentorId,
      title,
      sessionType,
      offset,
      "Demo Mentor",
      isUpcoming ? "02:00 PM" : "11:00 AM",
      status,
      isUpcoming ? "Demo Web Engineering Room" : "Demo Product Review Room",
      "https://meet.google.com/demo-mentor-session",
    ],
  );
  return Number(result.rows[0].id);
};

const seed = async () => {
  const client = await pool.connect();
  let stage = "beginning seed transaction";
  const queryClient = client.query.bind(client);
  client.on("error", (error) => {
    console.error("Mentor demo-data database connection error:", error.message);
  });
  client.query = async (...args) => {
    try {
      return await queryClient(...args);
    } catch (error) {
      error.seedQuery = typeof args[0] === "string" ? args[0] : "";
      throw error;
    }
  };
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL statement_timeout = '30s'");
    await client.query("SELECT pg_advisory_xact_lock(480001, $1)", [mentorUserId]);

    stage = "resolving mentor account";
    const mentorResult = await client.query(
      `SELECT m.id AS mentor_id, u.id AS user_id, u.full_name, u.email
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       WHERE u.id = $1 AND LOWER(u.role) = 'mentor'`,
      [mentorUserId],
    );
    const mentor = mentorResult.rows[0];
    if (!mentor) {
      throw new Error(`Mentor user ${mentorUserId} was not found; no demo data was written.`);
    }
    const mentorId = Number(mentor.mentor_id);

    stage = "creating demo students";
    const students = [];
    for (const student of demoStudents) {
      students.push(await ensureDemoStudent(client, student));
    }

    stage = "creating demo course and lessons";
    const courseId = await getOrCreateCourse(client, mentorId);
    const moduleId = await getOrCreateModule(client, courseId);
    const lessonIds = await ensureLessons(client, moduleId);
    const trainingCourseResult = await client.query(
      `SELECT id FROM training_courses WHERE source_mentor_course_id = $1`,
      [courseId],
    );
    const trainingCourseId = trainingCourseResult.rows[0]?.id;
    if (!trainingCourseId) {
      throw new Error("The mentor course was not synchronized to the student learning catalog.");
    }

    stage = "enrolling demo students";
    for (const [index, student] of students.entries()) {
      await client.query(
        `INSERT INTO mentor_course_student_access (course_id, student_id, is_demo)
         VALUES ($1, $2, TRUE)
         ON CONFLICT (course_id, student_id) DO NOTHING`,
        [courseId, student.user_id],
      );
      await client.query(
        `INSERT INTO student_course_enrollments (student_id, course_id, status)
         VALUES ($1, $2, 'active')
         ON CONFLICT (student_id, course_id) DO NOTHING`,
        [student.user_id, trainingCourseId],
      );
      await client.query(
        `INSERT INTO student_course_progress (
           student_id, course_id, completed_lessons, total_lessons, progress
         )
         VALUES ($1, $2, $3, 4, $4)
         ON CONFLICT (student_id, course_id) DO NOTHING`,
        [student.user_id, trainingCourseId, demoStudents[index].completedLessons, demoStudents[index].progress],
      );
      for (const lessonId of lessonIds.slice(0, demoStudents[index].completedLessons)) {
        await client.query(
          `INSERT INTO lesson_progress (
             student_id, lesson_id, completed, completed_at, watched_seconds, total_seconds,
             progress_pct, last_viewed_at
           )
           SELECT $1, $2, TRUE, NOW() - INTERVAL '1 day', 600, 600, 100, NOW() - INTERVAL '1 day'
           WHERE NOT EXISTS (
             SELECT 1 FROM lesson_progress WHERE student_id = $1 AND lesson_id = $2
           )`,
          [student.user_id, lessonId],
        );
      }

      await client.query(
        `INSERT INTO mentor_student_notes (author_user_id, student_id, notes)
         VALUES ($1, $2, $3)
         ON CONFLICT (author_user_id, student_id) DO NOTHING`,
        [
          mentorUserId,
          student.id,
          `Demo record: ${demoStudents[index].name} is progressing through the full-stack product course.`,
        ],
      );
    }

    stage = "creating demo activities";
    const apiReviewAssessmentId = await ensureAssessment(client, {
      mentorUserId,
      title: "Demo: API Contract Review",
      type: "Technical",
      activityType: "assessment",
      timeLimit: 45,
      description: "Review a small REST API contract and explain validation, status codes, and error handling.",
      activityConfiguration: { demo: true, category: "web-systems" },
    });
    const activityStudentReference = await client.query(
      `SELECT target.relname AS table_name
       FROM pg_constraint fk
       JOIN pg_attribute source
         ON source.attrelid = fk.conrelid AND source.attnum = ANY(fk.conkey)
       JOIN pg_class target ON target.oid = fk.confrelid
       WHERE fk.conrelid = 'public.activity_submissions'::regclass
         AND fk.contype = 'f' AND source.attname = 'student_id'
       LIMIT 1`,
    );
    const activityStudentUsesUserId = activityStudentReference.rows[0]?.table_name === "users";
    await ensureAssessment(client, {
      mentorUserId,
      title: "Demo: Product Architecture Case Study",
      type: "Design",
      activityType: "case_study",
      timeLimit: 60,
      description: "Design a reliable service boundary for a growing learning product.",
      activityConfiguration: { demo: true, category: "system-design" },
    });
    for (const [index, score] of [86, 74].entries()) {
      const student = students[index];
      const activityStudentId = activityStudentUsesUserId ? student.user_id : student.id;
      await client.query(
        `INSERT INTO activity_submissions (
           student_id, assessment_id, activity_type, score, total_marks, percentage,
           status, time_taken_seconds, submitted_at
         )
         SELECT $1, $2, 'assessment', $3::integer, 100, $3::numeric, 'graded', 1800,
                NOW() - ($4::integer * INTERVAL '1 day')
         WHERE NOT EXISTS (
           SELECT 1 FROM activity_submissions
           WHERE assessment_id = $2 AND student_id = $1
         )`,
        [activityStudentId, apiReviewAssessmentId, score, index + 1],
      );
    }

    stage = "creating demo questions";
    const questions = [
      {
        type: "mcq",
        difficulty: "easy",
        body: "Which HTTP status code is commonly returned when a resource is created successfully?",
        options: [
          { id: "200", text: "200 OK" },
          { id: "201", text: "201 Created" },
          { id: "204", text: "204 No Content" },
          { id: "404", text: "404 Not Found" },
        ],
        correct: "201",
        timeLimit: 45,
      },
      {
        type: "mcq",
        difficulty: "medium",
        body: "Which PostgreSQL clause returns the inserted row from an INSERT statement?",
        options: [
          { id: "include", text: "INCLUDE" },
          { id: "returning", text: "RETURNING" },
          { id: "output", text: "OUTPUT" },
          { id: "yield", text: "YIELD" },
        ],
        correct: "returning",
        timeLimit: 60,
      },
      {
        type: "mcq",
        difficulty: "medium",
        body: "Where should a mentor identifier used for authorization come from in an authenticated request?",
        options: [
          { id: "body", text: "A client-supplied request body field" },
          { id: "query", text: "A URL query parameter" },
          { id: "auth", text: "The verified authenticated user context" },
          { id: "header", text: "An unverified custom header" },
        ],
        correct: "auth",
        timeLimit: 60,
      },
      {
        type: "mcq",
        difficulty: "hard",
        body: "Which database mechanism prevents two concurrent requests from reserving the same mentor time slot?",
        options: [
          { id: "ui", text: "A disabled button in the browser" },
          { id: "unique", text: "A unique database constraint on mentor, date, and time" },
          { id: "cache", text: "A local browser cache" },
          { id: "timeout", text: "A longer request timeout" },
        ],
        correct: "unique",
        timeLimit: 75,
      },
    ];
    const questionIds = [];
    for (const question of questions) {
      questionIds.push(await ensureQuestion(client, mentorId, question));
    }

    stage = "creating demo quiz and attempts";
    let quizResult = await client.query(
      `SELECT id FROM assessments WHERE created_by = $1 AND title = $2 LIMIT 1`,
      [mentorUserId, quizTitle],
    );
    let quizId = quizResult.rows[0]?.id;
    if (!quizId) {
      quizResult = await client.query(
        `INSERT INTO assessments (
           title, description, type, difficulty, time_limit_minutes, total_marks,
           status, created_by, published_at, shuffle_questions, shuffle_options,
           passing_percentage, review_enabled, max_attempts, activity_configuration
         )
         VALUES (
           $1, 'A short demonstration quiz covering API and database fundamentals.',
           'MCQ', 'Medium', 20, $2, 'active', $3, NOW(), FALSE, FALSE, 60, TRUE, 2, $4::jsonb
         )
         RETURNING id`,
        [
          quizTitle,
          questionIds.length,
          mentorUserId,
          JSON.stringify({
            quiz: {
              selectionMode: "selected",
              totalQuestions: questionIds.length,
              questionIds,
              passingPercentage: 60,
              demo: true,
            },
          }),
        ],
      );
      quizId = quizResult.rows[0].id;
    }
    for (const [order, questionId] of questionIds.entries()) {
      await client.query(
        `INSERT INTO assessment_question_bank (assessment_id, question_id, order_index)
         VALUES ($1, $2, $3)
         ON CONFLICT (assessment_id, question_id) DO NOTHING`,
        [quizId, questionId, order],
      );
    }

    const attemptAnswers = questions.map((question, index) => ({
      questionId: questionIds[index],
      questionText: question.body,
      selectedAnswer: question.correct,
      correctAnswer: question.correct,
      isCorrect: true,
      marks: 1,
      maxMarks: 1,
    }));
    const attemptDefinitions = [
      { score: 4, completed: true, student: students[0], daysAgo: 1 },
      { score: 3, completed: true, student: students[1], daysAgo: 2 },
      { score: null, completed: false, student: students[2], daysAgo: 0 },
    ];
    for (const [index, attempt] of attemptDefinitions.entries()) {
      await client.query(
        `INSERT INTO quiz_attempts (
           student_id, assessment_id, attempt_number, score, responses_json,
           started_at, completed_at
         )
         SELECT $1, $2, 1, $3, $4::jsonb, NOW() - ($5 * INTERVAL '1 day'),
                CASE WHEN $6 THEN NOW() - ($5 * INTERVAL '1 day') + INTERVAL '18 minutes' END
         WHERE NOT EXISTS (
           SELECT 1 FROM quiz_attempts
           WHERE student_id = $1 AND assessment_id = $2 AND attempt_number = 1
         )`,
        [
          attempt.student.user_id,
          quizId,
          attempt.score,
          JSON.stringify(attempt.completed ? attemptAnswers : attemptAnswers.slice(0, 2)),
          attempt.daysAgo,
          attempt.completed,
        ],
      );
    }

    stage = "creating demo coding challenge";
    let challengeResult = await client.query(
      `SELECT id FROM assessments WHERE created_by = $1 AND title = $2 LIMIT 1`,
      [mentorUserId, challengeTitle],
    );
    let challengeId = challengeResult.rows[0]?.id;
    if (!challengeId) {
      challengeResult = await client.query(
        `INSERT INTO assessments (
           title, description, type, difficulty, time_limit_minutes, total_marks,
           status, created_by, activity_type, activity_configuration
         )
         VALUES (
           $1,
           'Implement a small in-memory request limiter and describe the trade-offs of its keying strategy.',
           'Coding', 'Medium', 60, 100, 'draft', $2, 'coding', '{"demo":true}'::jsonb
         )
         RETURNING id`,
        [challengeTitle, mentorUserId],
      );
      challengeId = challengeResult.rows[0].id;
    }
    for (const [languageId, languageName] of [[63, "JavaScript"], [71, "Python"]]) {
      await client.query(
        `INSERT INTO coding_languages (challenge_id, language_id, language_name)
         SELECT $1, $2, $3
         WHERE NOT EXISTS (
           SELECT 1 FROM coding_languages WHERE challenge_id = $1 AND language_id = $2
         )`,
        [challengeId, languageId, languageName],
      );
    }
    const challengeCases = [
      ["user-1", "1", false, 40],
      ["user-1\nuser-1", "2", false, 35],
      ["user-2", "1", true, 25],
    ];
    for (const [input, expectedOutput, isHidden, weight] of challengeCases) {
      await client.query(
        `INSERT INTO coding_test_cases (
           challenge_id, input, expected_output, is_hidden, weight_pct, time_limit_ms
         )
         SELECT $1, $2, $3, $4, $5, 2000
         WHERE NOT EXISTS (
           SELECT 1 FROM coding_test_cases
           WHERE challenge_id = $1 AND input = $2 AND expected_output = $3
         )`,
        [challengeId, input, expectedOutput, isHidden, weight],
      );
    }

    stage = "creating demo mentor project";
    await client.query(
      `INSERT INTO mentor_projects (
         id, title, status, progress, students, tasks, deadline, category, skills,
         type, description, problem_statement, deliverables, rubrics, settings,
         issues, milestones, student_list, avatars, show_issues_button, updated_at, created_by
       )
       SELECT
         $1::varchar, 'Demo: Community Learning Marketplace', 'published', 45, 3, 4,
         TO_CHAR(CURRENT_DATE + 21, 'YYYY-MM-DD'), 'Full-Stack',
         '["React","Node.js","PostgreSQL"]'::jsonb, 'group',
         'Design a small marketplace where learners can publish peer-led workshops.',
         'Learners need a simple way to discover workshops and coordinate registrations.',
         '["Responsive workshop catalog","Mentor-reviewed API","Test plan"]'::jsonb,
         '[{"criterion":"Usability","weight":30},{"criterion":"API quality","weight":40},{"criterion":"Testing","weight":30}]'::jsonb,
         '{"teamSize":3,"reviewCadence":"weekly","demo":true}'::jsonb,
         '[]'::jsonb,
         '[{"title":"Requirements and wireframes","status":"completed"},{"title":"Catalog and API","status":"in progress"},{"title":"Testing and demo","status":"upcoming"}]'::jsonb,
         $2::jsonb, '[]'::jsonb, TRUE, NOW()::text, $3::varchar
       WHERE NOT EXISTS (SELECT 1 FROM mentor_projects WHERE id = $1::varchar)`,
      [
        `demo-mentor-${mentorUserId}-learning-marketplace`,
        JSON.stringify(students.map((student) => ({ id: student.id, name: student.name }))),
        String(mentorUserId),
      ],
    );

    stage = "creating demo assignments and reviews";
    const assignmentTitles = [
      "Demo: Write an API validation test plan",
      "Demo: Review a PostgreSQL data model",
      "Demo: Document a React loading and error state",
    ];
    const assignmentIds = [];
    for (const [index, student] of students.entries()) {
      assignmentIds.push(
        await ensureAssignment(
          client,
          mentorId,
          student,
          assignmentTitles[index],
          "Web Engineering",
          7 + index * 2,
        ),
      );
    }
    const submissionExamples = [
      { index: 0, status: "Submitted", score: 92, grade: "A" },
      { index: 1, status: "Late", score: 78, grade: "B" },
    ];
    for (const example of submissionExamples) {
      const assignmentId = assignmentIds[example.index];
      const student = students[example.index];
      await client.query(
        `INSERT INTO assignment_submissions (
           assignment_id, student_id, content, status, submitted_at,
           attempt_number, late_days, late_penalty
         )
         SELECT $1, $2, $3, $4, NOW() - INTERVAL '1 day', 1, $5, $6
         WHERE NOT EXISTS (
           SELECT 1 FROM assignment_submissions WHERE assignment_id = $1 AND student_id = $2
         )`,
        [
          assignmentId,
          student.id,
          "Demo submission: includes the requested design notes and verification checklist.",
          example.status,
          example.status === "Late" ? 1 : 0,
          example.status === "Late" ? 5 : 0,
        ],
      );
      await client.query(
        `INSERT INTO assignment_feedback (assignment_id, student_id, remarks, grade)
         SELECT $1, $2, $3, $4
         WHERE NOT EXISTS (
           SELECT 1 FROM assignment_feedback WHERE assignment_id = $1 AND student_id = $2
         )`,
        [assignmentId, student.id, "Demo review: clear reasoning and actionable test coverage.", example.grade],
      );
      await client.query(
        `INSERT INTO assignment_grades (assignment_id, student_id, score, remarks)
         SELECT $1, $2, $3, 'Demo rubric score.'
         WHERE NOT EXISTS (
           SELECT 1 FROM assignment_grades WHERE assignment_id = $1 AND student_id = $2
         )`,
        [assignmentId, student.id, example.score],
      );
    }

    stage = "creating demo student project submission";
    const projectTitle = "Demo: Learner Progress Dashboard";
    const projectMentorName = mentor.full_name || "Demo Mentor";
    let studentProjectResult = await client.query(
      `SELECT id
       FROM student_projects
       WHERE student_id = $1 AND mentor_name = $2 AND title = $3
       LIMIT 1`,
      [students[2].id, projectMentorName, projectTitle],
    );
    let studentProjectId = studentProjectResult.rows[0]?.id;
    if (!studentProjectId) {
      studentProjectResult = await client.query(
        `INSERT INTO student_projects (
           student_id, title, description, deadline, mentor_name, batch_name,
           duration_weeks, status, objectives, requirements, deliverables, tech_stack
         )
         VALUES (
           $1, $2, 'DEMO DATA: Build a dashboard that summarizes learner progress from stored course records.',
           NOW() + INTERVAL '14 days', $3, 'Demo-2026', 3, 'IN_PROGRESS',
           '["Display course progress","Show assignment completion","Provide accessible status summaries"]'::jsonb,
           '["React","REST API","PostgreSQL"]'::jsonb,
           '["Responsive dashboard","API integration","Verification checklist"]'::jsonb,
           '["React","Node.js","PostgreSQL"]'::jsonb
         )
         RETURNING id`,
        [students[2].id, projectTitle, projectMentorName],
      );
      studentProjectId = studentProjectResult.rows[0].id;
    }
    await client.query(
      `INSERT INTO project_submissions (
         project_id, student_id, version, github_url, deployment_url,
         description, documentation, additional_comments, status, submitted_at
       )
       SELECT $1, $2, 1, 'https://example.invalid/demo/learner-progress-dashboard',
              'https://example.invalid/demo/learner-progress-dashboard-preview',
              'DEMO DATA: First review submission with course completion and assignment summaries.',
              'DEMO DATA: Includes setup notes, API contract, and accessibility checklist.',
              'Seeded demo record; not a learner production submission.',
              'SUBMITTED', NOW() - INTERVAL '1 day'
       WHERE NOT EXISTS (
         SELECT 1 FROM project_submissions WHERE project_id = $1 AND version = 1
       )`,
      [studentProjectId, students[2].id],
    );
    await client.query(
      `INSERT INTO project_evaluations (project_id, score, status, feedback, evaluated_at)
       SELECT $1, 88, 'EVALUATED',
              'DEMO DATA: Strong progress summaries; add tests for empty and partial course records.',
              NOW() - INTERVAL '12 hours'
       WHERE NOT EXISTS (
         SELECT 1 FROM project_evaluations WHERE project_id = $1
       )`,
      [studentProjectId],
    );

    stage = "creating demo live sessions and attendance";
    const pastSessionId = await ensureLiveSession(
      client,
      mentorId,
      "Demo: Full-Stack Project Review",
      false,
    );
    await ensureLiveSession(client, mentorId, "Demo: PostgreSQL Office Hours", true);
    for (const [index, student] of students.entries()) {
      const attended = index !== 2;
      const status = index === 1 ? "Late" : attended ? "Present" : "Absent";
      await client.query(
        `INSERT INTO session_attendance (
           session_id, student_id, attended, status, attended_at
         )
         VALUES ($1, $2, $3, $4, NOW() - INTERVAL '3 days')
         ON CONFLICT (session_id, student_id) DO NOTHING`,
        [pastSessionId, student.user_id, attended, status],
      );
    }

    stage = "creating demo mentor slots";
    const demoBookingId = `${String(mentorId).padStart(8, "0")}-1111-4111-8111-000000000011`;
    const nextThursday = await client.query(
      `SELECT TO_CHAR(
         CURRENT_DATE + ((4 - EXTRACT(ISODOW FROM CURRENT_DATE)::int + 7) % 7) + 1,
         'YYYY-MM-DD'
       ) AS slot_date`,
    );
    const nextFriday = await client.query(
      `SELECT TO_CHAR(
         CURRENT_DATE + ((5 - EXTRACT(ISODOW FROM CURRENT_DATE)::int + 7) % 7) + 1,
         'YYYY-MM-DD'
       ) AS slot_date`,
    );
    await client.query(
      `INSERT INTO mentor_session_slots (
         mentor_id, slot_date, start_time, duration_minutes, status, student_id,
         student_name, student_email, booking_notes, meeting_url, booking_id
       )
       VALUES (
         $1, $2::date, '10:30', 45, 'Booked', $3, $4, $5,
         'Demo booking for a portfolio review.', $6,
         $7::uuid
       )
       ON CONFLICT DO NOTHING`,
      [
        mentorId,
        nextThursday.rows[0].slot_date,
        students[0].id,
        students[0].name,
        demoStudents[0].email,
        "https://meet.google.com/demo-mentor-session",
        demoBookingId,
      ],
    );
    await client.query(
      `INSERT INTO mentor_session_slots (
         mentor_id, slot_date, start_time, duration_minutes, status, booking_notes
       )
       VALUES ($1, $2::date, '14:00', 30, 'Available', 'Demo availability for an individual coaching session.')
       ON CONFLICT DO NOTHING`,
      [mentorId, nextFriday.rows[0].slot_date],
    );

    stage = "creating demo notification";
    await client.query(
      `INSERT INTO notifications (
         user_id, sender_id, title, message, type, is_read, link_url,
         recipient_name, recipient_email
       )
       SELECT $1::integer, $2::integer, $3::varchar, $4::text,
              'grade_released', FALSE, '/mentor/question-bank/attempts',
              $5::varchar, $6::varchar
       WHERE NOT EXISTS (
         SELECT 1 FROM notifications WHERE user_id = $1::integer AND title = $3::varchar
       )`,
      [
        mentorUserId,
        students[0].user_id,
        "Demo: Aisha completed the web systems quiz",
        "Aisha Menon submitted the Demo: Web Systems Knowledge Check. Review the saved attempt and feedback.",
        mentor.full_name || "Demo Mentor",
        mentor.email,
      ],
    );

    stage = "committing demo records";
    await client.query("COMMIT");

    stage = "verifying persisted demo records";
    const summary = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int
          FROM mentor_course_student_access access
          JOIN courses c ON c.id = access.course_id
          WHERE c.mentor_id = $1 AND access.is_demo = TRUE) AS demo_course_access,
         (SELECT COUNT(*)::int FROM question_bank WHERE mentor_id = $1 AND is_deleted = FALSE) AS questions,
         (SELECT COUNT(*)::int
          FROM assessments
          WHERE created_by = $2 AND title LIKE 'Demo:%' AND type = 'MCQ') AS quizzes,
         (SELECT COUNT(*)::int
          FROM quiz_attempts qa
          JOIN assessments a ON a.id = qa.assessment_id
          WHERE a.created_by = $2 AND a.title = $3) AS quiz_attempts,
         (SELECT COUNT(*)::int FROM mentor_session_slots WHERE mentor_id = $1 AND booking_notes LIKE 'Demo%') AS demo_slots,
         (SELECT COUNT(*)::int FROM mentor_projects WHERE created_by = $4::varchar AND title LIKE 'Demo:%') AS demo_projects,
         (SELECT COUNT(*)::int FROM assignments WHERE mentor_id = $1 AND title LIKE 'Demo:%') AS demo_assignments`,
      [mentorId, mentorUserId, quizTitle, String(mentorUserId)],
    );
    console.log(JSON.stringify({
      mentorUserId,
      mentorId,
      mentees: students.map(({ id, name }) => ({ id, name })),
      seeded: summary.rows[0],
    }, null, 2));
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Unable to roll back the mentor demo-data transaction:", rollbackError.message);
    }
    const position = error.position ? ` (position ${error.position})` : "";
    const context = error.where ? ` ${error.where}` : "";
    const statement = error.seedQuery ? ` Failed SQL: ${error.seedQuery}` : "";
    throw new Error(`${stage}: ${error.message}${position}.${context}${statement}`);
  } finally {
    client.release();
    await pool.end();
  }
};

seed().catch((error) => {
  console.error("Mentor demo-data seeding failed:", error.message);
  process.exitCode = 1;
});
