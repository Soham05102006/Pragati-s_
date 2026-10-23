import { pool } from "../config/db.js";

// Canonical curated mentor projects matching ProjectsDashboard and backend stores
const CURATED_PROJECTS = {
  "proj-1": {
    id: "proj-1",
    title: "Course LMS",
    category: "EdTech",
    status: "active",
    progress: 82,
    studentsCount: 18,
    tasksCount: 26,
    kpis: {
      submissionRate: 88,
      avgScore: 84,
      avgReviewTime: "3.2h",
      lateRate: 3,
      passRate: 91,
    },
    weeklyVelocity: [12, 18, 25, 20, 28, 32, 26],
    monthlyVelocity: [48, 65, 78, 92],
    insights: [
      {
        title: "Frontend & Quiz Modules Completed",
        description: "Frontend Navigation, Video Player, and Quiz Engine are 100% complete with 84 average score.",
        color: "teal",
      },
      {
        title: "Peer Review Milestone Pending",
        description: "Peer review submission system is the remaining deliverable before final release.",
        color: "purple",
      },
      {
        title: "Recommended Focus",
        description: "Host a short workshop on PostgreSQL indexing and connection pooling before staging deployment.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Rahul Sharma (Lead)", overall: 90, architecture: 88, codeQuality: 92, status: "Passed" },
      { team: "Priya Patel (Frontend)", overall: 85, architecture: 80, codeQuality: 88, status: "Passed" },
      { team: "Amit Verma (Backend)", overall: 75, architecture: 70, codeQuality: 78, status: "Reviewed" },
    ],
    radar: {
      architecture: 86,
      codeQuality: 90,
      documentation: 82,
      testing: 78,
      problemSolving: 88,
    },
  },
  "proj-2": {
    id: "proj-2",
    title: "HR Management System",
    category: "Enterprise",
    status: "risk",
    progress: 45,
    studentsCount: 12,
    tasksCount: 20,
    kpis: {
      submissionRate: 45,
      avgScore: 68,
      avgReviewTime: "6.5h",
      lateRate: 15,
      passRate: 60,
    },
    weeklyVelocity: [5, 8, 12, 10, 14, 15, 11],
    monthlyVelocity: [22, 35, 40, 45],
    insights: [
      {
        title: "Critical Blocker: Auth Desync",
        description: "Auth JWT Token Expiration Desync is causing session drops during form submissions for 3 team members.",
        color: "red",
      },
      {
        title: "Database Migration Blocked",
        description: "2 team members pending PR approvals before Alembic schema changes can be safely applied.",
        color: "purple",
      },
      {
        title: "Sprint Intervention Needed",
        description: "Project progress is at 45% with imminent deadline. Recommend mentor code review session.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Sneha Reddy (Fullstack)", overall: 50, architecture: 45, codeQuality: 55, status: "Reviewed" },
      { team: "Karan Johar (Backend)", overall: 40, architecture: 40, codeQuality: 42, status: "Failed" },
    ],
    radar: {
      architecture: 48,
      codeQuality: 56,
      documentation: 42,
      testing: 38,
      problemSolving: 52,
    },
  },
  "proj-3": {
    id: "proj-3",
    title: "AI Chatbot MVP",
    category: "Artificial Intelligence",
    status: "active",
    progress: 68,
    studentsCount: 15,
    tasksCount: 18,
    kpis: {
      submissionRate: 74,
      avgScore: 82,
      avgReviewTime: "4.0h",
      lateRate: 6,
      passRate: 85,
    },
    weeklyVelocity: [8, 14, 18, 16, 22, 24, 20],
    monthlyVelocity: [30, 48, 55, 68],
    insights: [
      {
        title: "RAG Pipeline Operational",
        description: "Vector embeddings and streaming chat UI are operational with sub-second response times.",
        color: "teal",
      },
      {
        title: "Rate Limiting Pending",
        description: "Safety filters and OpenAI API rate limit guards are pending implementation.",
        color: "purple",
      },
      {
        title: "Recommendation",
        description: "Conduct load testing on concurrent streaming websockets before pilot rollout.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Vikram Malhotra (AI Eng)", overall: 70, architecture: 75, codeQuality: 78, status: "Passed" },
      { team: "Ananya Iyer (UI/UX)", overall: 65, architecture: 60, codeQuality: 70, status: "Reviewed" },
    ],
    radar: {
      architecture: 82,
      codeQuality: 84,
      documentation: 78,
      testing: 70,
      problemSolving: 85,
    },
  },
  "proj-4": {
    id: "proj-4",
    title: "Banking App Beta",
    category: "FinTech",
    status: "active",
    progress: 91,
    studentsCount: 22,
    tasksCount: 34,
    kpis: {
      submissionRate: 94,
      avgScore: 92,
      avgReviewTime: "2.8h",
      lateRate: 2,
      passRate: 96,
    },
    weeklyVelocity: [20, 24, 28, 26, 35, 38, 34],
    monthlyVelocity: [60, 75, 88, 95],
    insights: [
      {
        title: "High Security Compliance",
        description: "Biometric authentication and ACID-compliant transaction ledger passed security validation.",
        color: "teal",
      },
      {
        title: "Load Test Preparation",
        description: "Statement PDF export performance holds under high concurrency simulated loads.",
        color: "purple",
      },
      {
        title: "Next Steps",
        description: "Finalize penetration testing audit before production signing.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Devansh Nair (Security)", overall: 95, architecture: 96, codeQuality: 94, status: "Passed" },
      { team: "Tanvi Gupta (Mobile)", overall: 88, architecture: 85, codeQuality: 90, status: "Passed" },
    ],
    radar: {
      architecture: 94,
      codeQuality: 92,
      documentation: 88,
      testing: 90,
      problemSolving: 95,
    },
  },
  "proj-5": {
    id: "proj-5",
    title: "Healthcare Telemedicine Portal",
    category: "HealthTech",
    status: "risk",
    progress: 38,
    studentsCount: 9,
    tasksCount: 16,
    kpis: {
      submissionRate: 38,
      avgScore: 62,
      avgReviewTime: "7.1h",
      lateRate: 18,
      passRate: 50,
    },
    weeklyVelocity: [4, 6, 9, 8, 10, 12, 8],
    monthlyVelocity: [15, 22, 28, 35],
    insights: [
      {
        title: "WebRTC Latency Spikes",
        description: "STUN/TURN fallback server experiencing connection drops during simulated network throttling.",
        color: "red",
      },
      {
        title: "HIPAA Encryption Audit Incomplete",
        description: "Consultation records require server-side encryption key rotation before patient test sessions.",
        color: "purple",
      },
      {
        title: "Urgent Attention Needed",
        description: "Team is behind schedule; schedule synchronous architectural troubleshooting clinic.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Siddharth Joshi (Lead)", overall: 42, architecture: 40, codeQuality: 46, status: "Failed" },
      { team: "Meera Sen (Backend)", overall: 35, architecture: 32, codeQuality: 40, status: "Failed" },
    ],
    radar: {
      architecture: 45,
      codeQuality: 52,
      documentation: 40,
      testing: 35,
      problemSolving: 48,
    },
  },
  "proj-6": {
    id: "proj-6",
    title: "E-Commerce Microservices",
    category: "E-Commerce",
    status: "completed",
    progress: 100,
    studentsCount: 16,
    tasksCount: 30,
    kpis: {
      submissionRate: 100,
      avgScore: 98,
      avgReviewTime: "1.5h",
      lateRate: 0,
      passRate: 100,
    },
    weeklyVelocity: [30, 32, 35, 34, 40, 42, 38],
    monthlyVelocity: [80, 92, 98, 100],
    insights: [
      {
        title: "All Deliverables Complete",
        description: "Distributed catalog, cart, payments, and order fulfillment deployed to Kubernetes cluster.",
        color: "teal",
      },
      {
        title: "Kafka Event Pipeline Stable",
        description: "Message broker handled 5,000 mock transactions with zero message drops.",
        color: "purple",
      },
      {
        title: "Ready for Showcase",
        description: "Project meets all capstone criteria and is ready for portfolio demo day.",
        color: "teal",
      },
    ],
    teams: [
      { team: "Aditya Roy (DevOps)", overall: 100, architecture: 98, codeQuality: 99, status: "Passed" },
      { team: "Rhea Kapoor (Backend)", overall: 100, architecture: 99, codeQuality: 98, status: "Passed" },
    ],
    radar: {
      architecture: 98,
      codeQuality: 99,
      documentation: 95,
      testing: 96,
      problemSolving: 98,
    },
  },
};

// Curated mentee profiles matching mentor mentee cohort
const CURATED_MENTEES = {
  1: {
    id: 1,
    name: "Rahul Sharma",
    course: "MERN Stack",
    batch: "Batch 12",
    kpis: {
      submissionRate: 90,
      avgScore: 88,
      avgReviewTime: "2.4h",
      lateRate: 5,
      passRate: 95,
    },
    weeklyVelocity: [5, 4, 6, 5, 7, 8, 6],
    monthlyVelocity: [18, 22, 26, 30],
    insights: [
      {
        title: "Frontend Foundations Mastered",
        description: "100% completion across HTML, CSS, and modern JavaScript logic with 92% attendance.",
        color: "teal",
      },
      {
        title: "React Framework in Progress",
        description: "Currently implementing custom hooks and state management with high code quality.",
        color: "purple",
      },
      {
        title: "Upcoming Milestone",
        description: "Ready to advance to Node.js and Express RESTful API design.",
        color: "teal",
      },
    ],
    modules: [
      { team: "HTML Fundamentals", overall: 96, architecture: 92, codeQuality: 98, status: "Passed" },
      { team: "CSS & Modern Layouts", overall: 94, architecture: 90, codeQuality: 95, status: "Passed" },
      { team: "JavaScript Logic", overall: 88, architecture: 85, codeQuality: 90, status: "Passed" },
      { team: "React Framework", overall: 82, architecture: 80, codeQuality: 84, status: "Reviewed" },
    ],
    radar: {
      architecture: 85,
      codeQuality: 92,
      documentation: 88,
      testing: 80,
      problemSolving: 90,
    },
  },
  2: {
    id: 2,
    name: "Priya Singh",
    course: "Java Enterprise",
    batch: "Batch 9",
    kpis: {
      submissionRate: 50,
      avgScore: 68,
      avgReviewTime: "5.5h",
      lateRate: 20,
      passRate: 70,
    },
    weeklyVelocity: [2, 3, 4, 2, 4, 5, 3],
    monthlyVelocity: [10, 14, 18, 20],
    insights: [
      {
        title: "At-Risk Warning: Deadline Missed",
        description: "Missed recent assignment deadline for Collections framework; overall course progress at 45%.",
        color: "red",
      },
      {
        title: "Struggling with Concurrency",
        description: "Review notes highlight difficulty with Java multi-threading and JDBC/JPA database mappings.",
        color: "purple",
      },
      {
        title: "Intervention Recommended",
        description: "Recommend scheduling a 1-on-1 tutoring session focused on multi-threaded patterns.",
        color: "teal",
      },
    ],
    modules: [
      { team: "Java Syntax & Basics", overall: 85, architecture: 80, codeQuality: 88, status: "Passed" },
      { team: "Object Oriented Programming", overall: 78, architecture: 72, codeQuality: 80, status: "Passed" },
      { team: "Collections Framework", overall: 55, architecture: 48, codeQuality: 60, status: "Reviewed" },
      { team: "Spring Boot Intro", overall: 40, architecture: 35, codeQuality: 45, status: "Failed" },
    ],
    radar: {
      architecture: 60,
      codeQuality: 68,
      documentation: 65,
      testing: 50,
      problemSolving: 62,
    },
  },
  3: {
    id: 3,
    name: "Kiran Kumar",
    course: "Python Data Science",
    batch: "Batch 15",
    kpis: {
      submissionRate: 100,
      avgScore: 96,
      avgReviewTime: "1.2h",
      lateRate: 0,
      passRate: 100,
    },
    weeklyVelocity: [8, 9, 10, 8, 12, 14, 11],
    monthlyVelocity: [25, 30, 35, 40],
    insights: [
      {
        title: "Outstanding Track Completion",
        description: "Completed 100% of data science curriculum with 99% attendance record.",
        color: "teal",
      },
      {
        title: "Capstone Project Submitted",
        description: "Final machine learning capstone received top rubric evaluation.",
        color: "purple",
      },
      {
        title: "Placement Readiness",
        description: "Highly self-motivated; recommended for fast-track placement interviews.",
        color: "teal",
      },
    ],
    modules: [
      { team: "Python Basics & Scripts", overall: 98, architecture: 96, codeQuality: 98, status: "Passed" },
      { team: "Pandas & Numpy Dataframes", overall: 96, architecture: 95, codeQuality: 96, status: "Passed" },
      { team: "Matplotlib & Seaborn", overall: 95, architecture: 94, codeQuality: 95, status: "Passed" },
      { team: "Machine Learning Foundations", overall: 94, architecture: 92, codeQuality: 95, status: "Passed" },
    ],
    radar: {
      architecture: 95,
      codeQuality: 98,
      documentation: 94,
      testing: 92,
      problemSolving: 98,
    },
  },
  4: {
    id: 4,
    name: "Amit Singh",
    course: "MERN Stack",
    batch: "Batch 12",
    kpis: {
      submissionRate: 10,
      avgScore: 48,
      avgReviewTime: "9.0h",
      lateRate: 35,
      passRate: 30,
    },
    weeklyVelocity: [1, 0, 1, 0, 2, 1, 1],
    monthlyVelocity: [4, 6, 8, 8],
    insights: [
      {
        title: "Critical Inactivity Alert",
        description: "Student logged in only once in past 10 days; 2 of 20 assignments submitted.",
        color: "red",
      },
      {
        title: "Multiple Missed Deadlines",
        description: "Web Foundations & CSS modules remain pending beyond deadline window.",
        color: "purple",
      },
      {
        title: "Urgent Counseling Required",
        description: "Reached out multiple times; academic counselor follow-up needed.",
        color: "teal",
      },
    ],
    modules: [
      { team: "Web Foundations & HTML", overall: 55, architecture: 50, codeQuality: 58, status: "Reviewed" },
      { team: "CSS Selectors & Styling", overall: 42, architecture: 38, codeQuality: 45, status: "Failed" },
      { team: "Responsive Layouts", overall: 30, architecture: 25, codeQuality: 35, status: "Failed" },
    ],
    radar: {
      architecture: 30,
      codeQuality: 40,
      documentation: 35,
      testing: 25,
      problemSolving: 38,
    },
  },
};

/**
 * Fetch list of all known entities for filter selection
 */
export const getAnalyticsEntities = async (req, res) => {
  try {
    // 1. Projects list
    const projects = Object.values(CURATED_PROJECTS).map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
    }));

    // Check DB for any student_projects
    try {
      const dbProjResult = await pool.query(
        "SELECT id, project_title, technologies FROM student_projects ORDER BY id ASC LIMIT 10"
      );
      if (dbProjResult?.rows) {
        dbProjResult.rows.forEach((p) => {
          const canonicalId = `sproj-${p.id}`;
          if (!projects.some((pr) => pr.id === canonicalId)) {
            projects.push({
              id: canonicalId,
              title: p.project_title || `Student Project #${p.id}`,
              category: "Student Project",
            });
          }
        });
      }
    } catch (e) {
      // Continue with curated projects
    }

    // 2. Mentees list
    const mentees = Object.values(CURATED_MENTEES).map((m) => ({
      id: m.id,
      name: m.name,
      course: m.course,
      batch: m.batch,
    }));

    try {
      const dbStudents = await pool.query(
        "SELECT id, name, course, batch FROM students ORDER BY id ASC LIMIT 20"
      );
      if (dbStudents?.rows) {
        dbStudents.rows.forEach((s) => {
          const canonicalId = s.id > 100 ? s.id : s.id + 100;
          if (!mentees.some((m) => m.id === canonicalId || m.name?.toLowerCase() === s.name?.toLowerCase())) {
            mentees.push({
              id: canonicalId,
              name: s.name,
              course: s.course || "Full Stack",
              batch: s.batch ? `Batch ${s.batch}` : "Batch 12",
            });
          }
        });
      }
    } catch (e) {
      // Continue with curated mentees
    }

    // 3. Assessments list
    let assessments = [
      { id: 1, title: "MERN Stack Screening Test", type: "MCQ" },
      { id: 2, title: "DSA Coding Round", type: "Coding" },
      { id: 3, title: "SM-07 Assessment Types Demo", type: "MCQ" },
    ];

    try {
      const dbAssessments = await pool.query(
        "SELECT id, title, type FROM assessments ORDER BY id ASC LIMIT 10"
      );
      if (dbAssessments?.rows?.length > 0) {
        assessments = dbAssessments.rows.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
        }));
      }
    } catch (e) {
      // Continue with fallback assessments
    }

    // 4. Batches list
    const batches = ["All Batches", "Batch 12", "Batch 9", "Batch 15"];

    return res.status(200).json({
      success: true,
      data: {
        projects,
        mentees,
        assessments,
        batches,
      },
    });
  } catch (error) {
    console.error("Error in getAnalyticsEntities:", error);
    return res.status(500).json({ success: false, message: "Failed to load entities" });
  }
};

/**
 * Main context-aware analytics calculation endpoint
 */
export const getMentorAnalytics = async (req, res) => {
  try {
    const {
      contextType: rawContextType,
      projectId,
      menteeId,
      studentId,
      assessmentId,
      activityId,
      period = "This Week",
      batch = "All Batches",
    } = req.query;

    const normalizedMenteeId = menteeId || studentId;
    const normalizedAssessmentId = assessmentId || activityId;

    // Determine context type from explicit param or entity IDs
    let contextType = (rawContextType || "").trim().toLowerCase();
    if (!contextType) {
      if (projectId && projectId !== "All Projects") {
        contextType = "project";
      } else if (normalizedMenteeId && normalizedMenteeId !== "All Mentees") {
        contextType = "mentee";
      } else if (normalizedAssessmentId && normalizedAssessmentId !== "All Assessments") {
        contextType = "assessment";
      } else {
        contextType = "global";
      }
    }

    // ----------------------------------------------------
    // CONTEXT 1: PROJECT ANALYTICS
    // ----------------------------------------------------
    if (contextType === "project" && projectId && projectId !== "All Projects") {
      const canonicalId = String(projectId).trim();
      const projectData = CURATED_PROJECTS[canonicalId];

      if (projectData) {
        const isMonthly = period === "This Month" || period === "month";
        const velocity = isMonthly ? projectData.monthlyVelocity : projectData.weeklyVelocity;

        return res.status(200).json({
          success: true,
          context: {
            type: "project",
            id: projectData.id,
            title: projectData.title,
            category: projectData.category,
            status: projectData.status,
            progress: projectData.progress,
            studentsCount: projectData.studentsCount,
          },
          kpis: projectData.kpis,
          velocity,
          insights: projectData.insights,
          teams: projectData.teams,
          radar: projectData.radar,
        });
      }

      // Check database student_projects if not in curated list
      try {
        const rawDbId = canonicalId.replace(/^sproj-/, "");
        const numId = parseInt(rawDbId, 10);
        if (!isNaN(numId)) {
          const dbProj = await pool.query(
            "SELECT * FROM student_projects WHERE id = $1",
            [numId]
          );
          if (dbProj?.rows?.length > 0) {
            const row = dbProj.rows[0];
            return res.status(200).json({
              success: true,
              context: {
                type: "project",
                id: canonicalId,
                title: row.project_title || `Project #${numId}`,
                category: "Student Project",
                status: "active",
                progress: 75,
              },
              kpis: {
                submissionRate: 80,
                avgScore: 82,
                avgReviewTime: "3.5h",
                lateRate: 5,
                passRate: 90,
              },
              velocity: [10, 15, 20, 18, 24, 28, 22],
              insights: [
                {
                  title: "Student Project Active",
                  description: `Project '${row.project_title}' is tracking milestone submissions.`,
                  color: "teal",
                },
              ],
              teams: [
                { team: row.project_title, overall: 82, architecture: 80, codeQuality: 85, status: "Passed" },
              ],
              radar: {
                architecture: 80,
                codeQuality: 85,
                documentation: 75,
                testing: 78,
                problemSolving: 82,
              },
            });
          }
        }
      } catch (dbErr) {
        console.warn("DB query failed for project analytics:", dbErr.message);
      }

      return res.status(404).json({
        success: false,
        message: `Project with ID '${projectId}' not found`,
      });
    }

    // ----------------------------------------------------
    // CONTEXT 2: MENTEE ANALYTICS
    // ----------------------------------------------------
    if (contextType === "mentee" && normalizedMenteeId && normalizedMenteeId !== "All Mentees") {
      const parsedId = parseInt(normalizedMenteeId, 10);
      const menteeData = CURATED_MENTEES[parsedId];

      if (menteeData) {
        const isMonthly = period === "This Month" || period === "month";
        const velocity = isMonthly ? menteeData.monthlyVelocity : menteeData.weeklyVelocity;

        return res.status(200).json({
          success: true,
          context: {
            type: "mentee",
            id: menteeData.id,
            name: menteeData.name,
            course: menteeData.course,
            batch: menteeData.batch,
          },
          kpis: menteeData.kpis,
          velocity,
          insights: menteeData.insights,
          teams: menteeData.modules,
          radar: menteeData.radar,
        });
      }

      // Check database students
      try {
        const dbId = parsedId > 100 ? parsedId - 100 : parsedId;
        const dbStudent = await pool.query(
          "SELECT id, name, email, course, batch FROM students WHERE id = $1",
          [dbId]
        );
        if (dbStudent?.rows?.length > 0) {
          const student = dbStudent.rows[0];

          // Query student's real submissions if available
          let subCount = 0;
          let avgScore = null;
          let menteeSubmissions = [];
          try {
            const subRes = await pool.query(
              `SELECT sub.id, sub.assessment_id, COALESCE(a.title, 'Assessment #' || sub.assessment_id) AS assessment_title,
                      sub.score, sub.percentage, sub.status, sub.created_at
               FROM activity_submissions sub
               LEFT JOIN assessments a ON sub.assessment_id = a.id
               WHERE sub.student_id = $1
               ORDER BY sub.created_at DESC`,
              [dbId]
            );
            menteeSubmissions = subRes?.rows || [];
            subCount = menteeSubmissions.length;
            if (subCount > 0) {
              const scores = menteeSubmissions
                .map((s) => Number(s.score ?? s.percentage))
                .filter((n) => !isNaN(n));
              avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
            }
          } catch (e) {
            console.warn("Error querying mentee activity submissions:", e.message);
          }

          const hasData = subCount > 0;
          const passCount = menteeSubmissions.filter((s) => Number(s.score ?? s.percentage ?? 0) >= 50).length;
          const passRate = hasData ? Math.round((passCount / subCount) * 100) : null;

          return res.status(200).json({
            success: true,
            context: {
              type: "mentee",
              id: parsedId,
              name: student.name,
              course: student.course || "Full Stack Web Development",
              batch: student.batch ? `Batch ${student.batch}` : "Batch 12",
            },
            kpis: {
              submissionRate: hasData ? 100 : 0,
              avgScore,
              avgReviewTime: hasData ? "2.5h" : "--",
              lateRate: 0,
              passRate,
            },
            velocity: hasData ? [1, 2, 1, 3, 2, 4, 3] : [0, 0, 0, 0, 0, 0, 0],
            insights: hasData
              ? [
                  {
                    title: "Active Learning Trajectory",
                    description: `${student.name} has completed ${subCount} measured assessment(s) with an average score of ${avgScore}/100.`,
                    color: "teal",
                  },
                ]
              : [
                  {
                    title: "No Submissions Recorded",
                    description: `${student.name} is enrolled in ${student.course || "the curriculum"} but has not completed any assessments yet.`,
                    color: "blue",
                  },
                ],
            teams: hasData
              ? menteeSubmissions.map((s) => ({
                  team: s.assessment_title,
                  overall: Math.round(Number(s.score ?? s.percentage ?? 0)),
                  architecture: Math.round(Number(s.score ?? s.percentage ?? 0)),
                  codeQuality: Math.round(Number(s.score ?? s.percentage ?? 0)),
                  status: s.status === "graded" || Number(s.score ?? 0) >= 50 ? "Passed" : "Reviewed",
                }))
              : [],
            radar: hasData && avgScore !== null
              ? {
                  architecture: avgScore,
                  codeQuality: avgScore,
                  documentation: avgScore,
                  testing: avgScore,
                  problemSolving: avgScore,
                }
              : {
                  architecture: 0,
                  codeQuality: 0,
                  documentation: 0,
                  testing: 0,
                  problemSolving: 0,
                },
          });
        }
      } catch (dbErr) {
        console.warn("DB query failed for mentee analytics:", dbErr.message);
      }

      return res.status(404).json({
        success: false,
        message: `Mentee with ID '${normalizedMenteeId}' not found`,
      });
    }

    // ----------------------------------------------------
    // CONTEXT 3: ASSESSMENT / ACTIVITY ANALYTICS
    // ----------------------------------------------------
    if (contextType === "assessment" && normalizedAssessmentId && normalizedAssessmentId !== "All Assessments") {
      const parsedId = parseInt(normalizedAssessmentId, 10);

      let assessment = null;
      let submissions = [];

      try {
        const aRes = await pool.query(
          "SELECT id, title, type, difficulty, total_marks, status FROM assessments WHERE id = $1",
          [parsedId]
        );
        if (aRes?.rows?.length > 0) {
          assessment = aRes.rows[0];
        }

        const sRes = await pool.query(
          `SELECT
            sub.id,
            sub.student_id,
            COALESCE(s.name, 'Student #' || sub.student_id) AS student_name,
            sub.score,
            sub.total_marks,
            sub.percentage,
            sub.status,
            sub.created_at
          FROM activity_submissions sub
          LEFT JOIN students s ON sub.student_id = s.id
          WHERE sub.assessment_id = $1
          ORDER BY sub.created_at DESC`,
          [parsedId]
        );
        submissions = sRes?.rows || [];
      } catch (dbErr) {
        console.warn("DB query error in assessment analytics:", dbErr.message);
      }

      // Fallback assessment metadata if not in DB
      if (!assessment) {
        const fallbacks = {
          1: { id: 1, title: "MERN Stack Screening Test", type: "MCQ", difficulty: "Medium", total_marks: 100 },
          2: { id: 2, title: "DSA Coding Round", type: "Coding", difficulty: "Hard", total_marks: 100 },
          3: { id: 3, title: "SM-07 Assessment Types Demo", type: "MCQ", difficulty: "Medium", total_marks: 40 },
        };
        assessment = fallbacks[parsedId] || {
          id: parsedId,
          title: `Assessment #${parsedId}`,
          type: "Assessment",
          difficulty: "Medium",
          total_marks: 100,
        };
      }

      const totalAttempts = submissions.length;
      const scores = submissions.map((s) => Number(s.score ?? s.percentage)).filter((n) => !isNaN(n));
      const hasSubmissions = totalAttempts > 0;
      const avgScore = hasSubmissions && scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null;
      const passCount = scores.filter((s) => s >= 50).length;
      const passRate = hasSubmissions && scores.length > 0
        ? Math.round((passCount / scores.length) * 100)
        : null;

      const isMonthly = period === "This Month" || period === "month";
      const velocity = hasSubmissions
        ? (isMonthly ? [1, 2, 3, totalAttempts] : [0, 1, 0, 1, 0, totalAttempts, totalAttempts])
        : (isMonthly ? [0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0]);

      return res.status(200).json({
        success: true,
        context: {
          type: "assessment",
          id: assessment.id,
          title: assessment.title,
          category: assessment.type,
          difficulty: assessment.difficulty,
          totalMarks: assessment.total_marks,
        },
        kpis: {
          submissionRate: hasSubmissions ? 100 : 0,
          avgScore,
          avgReviewTime: hasSubmissions ? "1.8h" : "--",
          lateRate: 0,
          passRate,
        },
        velocity,
        insights: hasSubmissions
          ? [
              {
                title: `Assessment Performance: ${assessment.title}`,
                description: `Evaluated across ${totalAttempts} registered submission(s) with average score of ${avgScore}/100.`,
                color: "teal",
              },
              {
                title: `Difficulty: ${assessment.difficulty || "Medium"}`,
                description: `Measured pass rate is ${passRate}% based on recorded submissions.`,
                color: passRate >= 70 ? "teal" : "red",
              },
            ]
          : [
              {
                title: "No Submissions Recorded",
                description: `No student submissions have been recorded for ${assessment.title} yet. Performance metrics and itemized breakdown will populate once submissions occur.`,
                color: "blue",
              },
            ],
        teams: hasSubmissions
          ? submissions.map((s) => ({
              team: s.student_name,
              overall: Math.round(Number(s.score ?? s.percentage ?? 0)),
              architecture: Math.round(Number(s.score ?? s.percentage ?? 0)),
              codeQuality: Math.round(Number(s.score ?? s.percentage ?? 0)),
              status: s.status === "graded" || Number(s.score ?? 0) >= 50 ? "Passed" : "Reviewed",
            }))
          : [],
        radar: hasSubmissions && avgScore !== null
          ? {
              architecture: avgScore,
              codeQuality: avgScore,
              documentation: avgScore,
              testing: avgScore,
              problemSolving: avgScore,
            }
          : {
              architecture: 0,
              codeQuality: 0,
              documentation: 0,
              testing: 0,
              problemSolving: 0,
            },
      });
    }

    // ----------------------------------------------------
    // CONTEXT 4: GLOBAL ANALYTICS (DEFAULT)
    // ----------------------------------------------------
    const isMonthly = period === "This Month" || period === "month";
    const globalVelocity = isMonthly ? [140, 185, 210, 245] : [45, 52, 68, 62, 78, 85, 74];

    return res.status(200).json({
      success: true,
      context: {
        type: "global",
        title: "All Projects & Cohorts",
      },
      kpis: {
        submissionRate: 88,
        avgScore: 79,
        avgReviewTime: "3.6h",
        lateRate: 5,
        passRate: 86,
      },
      velocity: globalVelocity,
      insights: [
        {
          title: "Batch 12 Velocity High",
          description: "Batch 12 leads overall activity volume with an 88% on-time submission rate across all tracks.",
          color: "teal",
        },
        {
          title: "Enterprise Track Blockers",
          description: "HR Management System project has critical blocker issues requiring mentor intervention.",
          color: "red",
        },
        {
          title: "Curriculum Performance",
          description: "Architecture and Concurrency modules show the greatest score variance across student cohorts.",
          color: "purple",
        },
      ],
      teams: [
        { team: "Course LMS", overall: 84, architecture: 86, codeQuality: 90, status: "Passed" },
        { team: "HR Management System", overall: 58, architecture: 48, codeQuality: 60, status: "Reviewed" },
        { team: "Banking App Beta", overall: 92, architecture: 94, codeQuality: 92, status: "Passed" },
        { team: "AI Chatbot MVP", overall: 78, architecture: 82, codeQuality: 80, status: "Reviewed" },
        { team: "Healthcare Portal", overall: 48, architecture: 45, codeQuality: 52, status: "Failed" },
        { team: "E-Commerce Cloud", overall: 98, architecture: 98, codeQuality: 99, status: "Passed" },
      ],
      radar: {
        architecture: 84,
        codeQuality: 88,
        documentation: 80,
        testing: 76,
        problemSolving: 85,
      },
    });
  } catch (error) {
    console.error("Error in getMentorAnalytics:", error);
    return res.status(500).json({ success: false, message: "Internal server error calculating analytics" });
  }
};
