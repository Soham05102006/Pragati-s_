# Pragati (UpToSkills) – Campus Placement, Learning & Communication Platform

**Pragati (UpToSkills)** is a full-stack, role-based campus placement, mentorship, and recruitment management platform built with **React, Vite, Tailwind CSS, Node.js, Express, and PostgreSQL**. It connects **Students, Mentors, Colleges, Companies, and Platform Admins** in a single unified system with secure RBAC, real-time in-app communication, verified onboarding, and a **Gmail API + Gemini AI Email Management** suite.

---

## Key Features & Engineering Highlights

### 1. Five Role-Based Portals & Strict RBAC
- **Student**: Profile onboarding, assessments, coding challenges, courses, certificates, placement drives, and in-app requests.
- **Mentor**: Mentee management, live sessions, project creation, question bank, forum, and request communication.
- **College**: Department/course management, student database & verification, mentor onboarding, placement drives, nominations, analytics, and reports.
- **Company**: Recruitment drives, candidate pipeline tracking (`student_drive_progress`), interviews, assessments, offers, notifications, and candidate email outreach.
- **Platform Admin**: College/company/student/mentor management, College ID assignment, dispute resolution, drive monitoring, announcements, and platform-wide email communication.

### 2. Gmail API (OAuth 2.0) & Gemini AI Email Management (`/admin/email` & `/company/email`)
- **Secure Gmail OAuth 2.0 (`gmail.send`)**:
  - Signed 15-minute JWT `state` protection on OAuth callback (`/api/v1/email/gmail/callback`).
  - Refresh tokens encrypted at rest using **AES-256-GCM** (`gmail_connections` table), with automatic access-token refresh and `invalid_grant` revocation detection.
- **Production MIME & Delivery Tracking**:
  - HTML sanitization (strips `<script>`, inline event handlers, and `javascript:` URIs) and automatic plain-text fallback.
  - Honest delivery status tracking (`accepted_by_gmail`, `retry_scheduled`, `failed`, `processing`, `pending`, `draft`) in `email_logs`, with bulk deduplication, batch pacing, and one-click retry.
- **Strict Tenant Isolation**:
  - **Admin** can target Students, Mentors, Colleges, Companies, or individual emails.
  - **Company** is strictly scoped to candidates and drives belonging to its own `company_id` (enforcing `403 Forbidden` on cross-company recipient, drive, or log access).
- **Gemini AI Writing Assistant (`gemini-flash-latest`) & Templates**:
  - Supports **Generate Draft**, **Improve Writing**, **Suggest Subject Lines**, and **Tone Rewriting**, plus 10 built-in reusable templates.
  - Strips PII (emails, phone numbers, long numeric IDs) before AI prompts and falls back gracefully if the API key is missing or quota-limited (`HTTP 429`).

### 3. In-App Request & Communication System & Notification Bell
- Role-aware request routing across Student, Mentor, College, Company, and Admin with threaded replies, attachments, status updates, and unique recipient view tracking.
- Navbar notification bell integration with database-persisted read state and single-click **Mark all read**.

### 4. Verified College, Student & Mentor Onboarding
- Platform Admin assigns unique alphanumeric College IDs (`profile_code`).
- Colleges pre-register students with unique Student IDs; Student signup verifies College ID + Student ID + email match.
- Unified Mentor creation and activation supported from both College Admin and Platform Admin portals.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite (`v8`), Tailwind CSS, React Router, Axios, React Icons |
| **Backend** | Node.js (ESM), Express `5`, PostgreSQL (`pg`), JSON Web Tokens (`jsonwebtoken`), Custom Sliding-Window Rate Limiter |
| **Database** | PostgreSQL (81+ incremental SQL migrations under `backend/migrations/`) |
| **Integrations** | Google Gmail API (OAuth 2.0 via native `fetch`), Google Gemini API (`gemini-flash-latest`), Resend (transactional email fallback) |
| **Testing** | Node.js built-in test runner (`node --test`) |

---

## Project Structure

```text
Pragati/
├── .env.example                 # Root environment template
├── backend/
│   ├── .env.example             # Backend environment template
│   ├── config/db.js             # PostgreSQL pool & safe test-target guards
│   ├── controllers/             # Route controllers (incl. emailSystem.controller.js)
│   ├── middleware/              # authMiddleware, roleMiddleware, rateLimit.middleware.js
│   ├── migrations/              # SQL migrations (001 through 081_gmail_email_system.sql)
│   ├── modules/                 # Modular domain services/routes (company, etc.)
│   ├── routes/                  # Express API route definitions
│   ├── scripts/migrate.js       # Idempotent SQL migration runner
│   ├── services/                # Business logic (gmailOAuth, gmailSend, geminiEmail, emailCampaign, requests, auth)
│   ├── tests/                   # Integration & unit tests (gmailEmailSystem.test.js, etc.)
│   └── server.js                # Express app entry point (PORT 5000)
└── frontend/
    ├── vite.config.js           # Vite dev server (PORT 5173) proxying /api -> 127.0.0.1:5000
    └── src/
        ├── features/
        │   ├── admin/           # Admin portal, sidebar, routes (/admin/email)
        │   ├── company/         # Company portal, sidebar, routes (/company/email)
        │   ├── college/         # College portal
        │   ├── mentor/          # Mentor portal
        │   ├── student/         # Student portal
        │   ├── email/           # Shared EmailManagementPage & emailService
        │   └── requests/        # Shared RequestCommunicationPage
        └── services/api.js      # Centralized Axios instance with auth interceptors
```

---

## Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** v20+ (tested on Node v24)
- **PostgreSQL** database (local or hosted, e.g., Supabase)

### 2. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` (never commit `.env` files with live secrets):

```env
PORT=5000
NODE_ENV=development
POSTGRESQL_URI=postgresql://<username>:<password>@<host>:<port>/<database>
JWT_SECRET=replace-with-strong-secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173

# Google Gmail API (OAuth 2.0) & Gemini AI Free Tier
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/v1/email/gmail/callback
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-flash-latest
```

> **Google Cloud Console Setup for Live Gmail Sending:**
> 1. Enable the **Gmail API** in Google Cloud Console.
> 2. Configure the **OAuth Consent Screen** (External) and add your test Gmail accounts under **Audience → Test users**.
> 3. Create an **OAuth 2.0 Web Application Client** with Authorized Redirect URI `http://localhost:5000/api/v1/email/gmail/callback`.

### 4. Run Database Migrations
```bash
cd backend
node scripts/migrate.js
```

### 5. Run the Application
```bash
# Terminal 1 – Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 – Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### 6. Run Tests & Production Build
```bash
# Backend Gmail + Gemini Integration Suite
cd backend
node --test tests/gmailEmailSystem.test.js

# Frontend Production Build
cd ../frontend
npm run build
```
