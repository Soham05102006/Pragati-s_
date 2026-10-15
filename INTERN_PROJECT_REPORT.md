# Pragati Platform: Engineering & Database Handover Report

> **Audience:** Development Team & Interns  
> **Status:** Live & Synchronized with Shared Cloud Database  
> **Last Updated:** October 2026  

---

## 1. Executive Summary & Objective

In this phase of the Pragati platform development, the project has transitioned from fractured, incompatible local setups and deprecated services to a **single, unified cloud PostgreSQL database (Supabase)**. 

### Key Problems Solved:
1. **Database Fragmentation & Local Failures:** Developers and interns previously experienced authentication failures (`password authentication failed for user postgres`) and port collisions on local machines.
2. **Supabase IPv6 vs IPv4 Incompatibility:** Standard Supabase direct connections (`db.xxx.supabase.co:5432`) only publish IPv6 DNS records, leading to `ENOTFOUND` or network timeouts on standard Windows/IPv4 networks. This was resolved using the regional IPv4 pooler endpoint (`aws-0-ap-southeast-2.pooler.supabase.com:6543`).
3. **Migration Conflicts Resolved:** 45 database migrations were reviewed and aligned. Schema discrepancies in `student_projects` (migration `029`) and `student_nominations` status constraints were fixed.
4. **Zero Blank Screens:** All 5 core system modules (**Student, College, Company, Mentor, Admin**) have been seeded with realistic relational data and interconnected records.
5. **Unified Role Logins:** Created and verified master accounts with standardized credentials for all 5 roles so the entire team can test every portal immediately.

---

## 2. Shared Database Configuration for Interns

All team members must use the **shared Supabase cloud database** so everyone sees identical data and changes without maintaining local PostgreSQL installations.

### Required Backend `.env` Settings

Create or update `backend/.env` with the following configuration:

```env
PORT=5001
POSTGRESQL_URI=postgresql://postgres.hwkeajkewebzaoppsuvw:Pragati3003@aws-0-ap-southeast-2.pooler.supabase.com:6543/postgres
JWT_SECRET=wfhjfhfhcnowhqwihdnfw
CLIENT_URL=http://localhost:5173
NODE_ENV=development
JWT_EXPIRES_IN=1d
RESEND_API_KEY=4a9b8c1e-5c3d-4f2e-9b6a-7d8e9f0a1b2c
```

> [!IMPORTANT]
> **Do not change the port in `POSTGRESQL_URI` to 5432.** Port `6543` connects to the Supabase transaction pooler, which ensures reliable IPv4 routing across Windows, macOS, and Linux without DNS errors.

---

## 3. Database Architecture & Migrations Summary

The database was initialized through `node scripts/migrate.js` applying 45 ordered migrations:

| Range / Scripts | Modules Covered | Highlights |
| :--- | :--- | :--- |
| `001` - `003` | Core Auth & Admin | `auth_users`, `users`, `mentors`, admin dashboard schemas |
| `004` - `005` | College & Company Management | Department registries, recruitment drives, company tables |
| `006` - `008` | Assessments & Hiring | Question bank, test submissions, coding challenges, offers |
| `009` - `013` | Analytics & Reports | Placement statistics, dispute resolution, job postings, certificates |
| `014` - `023` | Announcements & Badges | College communication announcements, drive student nominations |
| `024` - `045` | Student Experience Engine | Live sessions, assignments, student projects, milestones, multi-stage interviews, notification preferences |

### Critical Schema Patches Applied:
- **`029_complete_student_capabilities.sql`**: Added compatibility alter rules so `student_projects` seamlessly supports both legacy portfolio definitions and the new milestones/grading engine.
- **`scripts/collegeStudentNominations.seed.js`**: Updated nomination status types (`Shortlisted`, `Selected`, `Nominated`, `Rejected`) and roles to strictly honor database check constraints.

---

## 4. Master Demo Credentials (For Testing)

All team members can log into any module using the uniform password: **`Pragati123`**.

| Role | Email | Password | Accessible Features |
| :--- | :--- | :--- | :--- |
| **Student** | `student@demo.edu` | `Pragati123` | Student Dashboard, Projects, Milestones, Coding Challenges, Live Sessions, Drive Applications |
| **College** | `college@demo.edu` | `Pragati123` | College Analytics Dashboard, Department-wise Placement Stats, Student Nominations, Reports |
| **Company / Recruiter** | `recruiter@techcorp.com` | `Pragati123` | Company Profile, Recruitment Drives, Candidate Pipeline, Interview Rounds, Evaluations |
| **Mentor** | `mentor@demo.edu` | `Pragati123` | Mentor Dashboard, Campus Recruitment Drives, Assigned Mentees, Feedback |
| **Admin** | `admin@pragati.edu` | `Pragati123` | Master Admin Dashboard, System Analytics, Global KPI Reports, Entity Management |

> [!TIP]
> On the student login page, you can also use the **"Explore as Demo Student"** button for immediate 1-click access without entering credentials.

---

## 5. Seeded Test Data Overview

To prevent empty or blank dashboard cards, the following live data exists in the shared database:

- **Students (10 Active Profiles):** `Demo Student`, `Rahul Sharma`, `Priya Patel`, `Arjun Kumar`, `Anish Gupta`, etc., populated with branch details, CGPA, and resume data.
- **Projects & Milestones (15 Records):** Full-stack portfolio and capstone projects with evaluation rubrics and submissions.
- **Companies (4 Active Profiles):** `TechNova Solutions`, `DataSphere Pvt Ltd`, `TechCorp India`, `Pragati Demo Technologies`.
- **Placement Drives:** Active campus drives (e.g., `Microsoft` - SDE 28 LPA, `Google` - Software Engineer).
- **College Analytics:** Pre-calculated batch statistics, department analytics for Computer Science & IT, and monthly placement figures.
- **Assessments & Submissions (10 Records):** Technical assessment suites, coding problems, and mock tests.

---

## 6. How to Run the Project Locally (Step-by-Step for Interns)

### Step 1: Clone & Open the Repository
```bash
git clone <repo-url>
cd Pragati
```

### Step 2: Backend Setup
```bash
cd backend
npm install
```
Ensure your `backend/.env` has the `POSTGRESQL_URI` specified in Section 2.

Start the backend server:
```bash
npm run dev
```
- **Backend URL:** `http://localhost:5001/`
- **Health Check:** Open `http://localhost:5001/` in your browser. It should respond with `{"message":"Backend is running"}`.

### Step 3: Frontend Setup
Open a second terminal window:
```bash
cd frontend
npm install
npm run dev
```
- **Frontend URL:** `http://localhost:5173/`

---

## 7. Useful Backend NPM Scripts

From the `backend/` directory:

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Runs backend in hot-reload development mode via nodemon |
| `npm run migrate` | Executes all 45 migrations against the configured database |
| `npm run seed:student-demo` | Populates demo assignments, sessions, and project data |
| `node scripts/seedRoles.js` | Resets or re-creates the master 5-role demo credentials |

---

## 8. Development Guidelines & Best Practices for Interns

1. **Do Not Re-drop Tables:** The shared database is actively used by all team members. Do not run destructive scripts (`DROP SCHEMA public CASCADE`) without team alignment.
2. **Use Existing Columns & Relations:** Consult existing models in `backend/models/` and migrations in `backend/migrations/` before writing raw SQL queries.
3. **Always Parameterize Queries:** When writing pg queries, use `$1, $2, ...` query placeholders to prevent SQL injection and typing issues.
4. **Handling Auth Tokens:** Protected routes require an `Authorization: Bearer <token>` header, generated via `/api/auth/*` login endpoints.
