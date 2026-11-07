# STUDENT NOMINATION: DATABASE DIAGNOSTIC & DATA SYNCHRONIZATION AUDIT REPORT

**Project:** Pragati LMS  
**Module:** College Management → Student Nomination  
**Route:** `/college/student-nomination`  
**Date:** 2026-11-06  
**Status:** RESOLVED & VERIFIED

---

## 1. Executive Summary

| Item | Finding / Result |
| :--- | :--- |
| **PostgreSQL Connectivity** | **CONNECTED & HEALTHY** (`SELECT 1 AS database_connected;` returned `1`). Database: `postgres`, Schema: `public`. |
| **Observed Symptom** | Summary cards displayed `Eligible Students: 22`, `Nominated: 5`, `Waiting: 0`, `Shortlisted: 3`. Meanwhile, the table and tab badge displayed `1 eligible candidate` (`Soham Krishna Ghatole`). |
| **Primary Root Cause** | **Missing Tenant Isolation in Statistics & Nomination Endpoints**: `GET /api/college/nominations/statistics`, `GET /api/college/nominations`, and `GET /api/college/shortlists` executed global database queries with **no `college_id` filter**, leaking records from College 1 and College 3 into College 2 (`college@pragati.com`). |
| **Secondary Root Cause** | **Inconsistent Eligibility Calculation**: `getNominationStatistics` ran `(SELECT COUNT(*) FROM eligible_students)`, counting all 22 student rows in the database without applying the minimum CGPA filter, placement status restriction, or nomination status check used by the table query. |
| **Tertiary Root Cause** | **Drive Eligibility Disconnect**: When selecting a placement drive, `GET /api/college/nominations/eligible` ignored `driveId` in its service and model layer. |
| **Status After Fix** | **100% Consistent & Synchronized**: College 2 now shows **1 Eligible Student** on both the Summary Card, Tab Pill Badge, and Table rows. Nominated and Shortlisted counts are accurately isolated to College 2 (`0` nominations, `0` shortlists). |

---

## 2. Phase 1 — PostgreSQL Connectivity & Schema Verification

### 2.1 Backend Database Configuration
- **Configuration File:** [`backend/config/db.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/config/db.js)
- **Driver:** `pg` (Node-Postgres Connection Pool)
- **Environment Variable:** `POSTGRESQL_URI` loaded via `dotenv` with IPv4-first DNS order.
- **Connection Pool Settings:**
  - `max`: 5 connections
  - `idleTimeoutMillis`: 30,000 ms
  - `connectionTimeoutMillis`: 15,000 ms
  - `ssl`: `{ rejectUnauthorized: false }` for cloud pooler connectivity.

### 2.2 Live Connectivity Test
A live diagnostic query was executed against the database pool:
```sql
SELECT 1 AS database_connected, current_database(), current_schema();
```
**Actual Result:**
```json
{
  "database_connected": 1,
  "current_database": "postgres",
  "current_schema": "public"
}
```
*Conclusion: The PostgreSQL database is fully connected, online, and responding normally.*

### 2.3 Required Tables & Views
The following tables and views were verified in `public`:
- `colleges`: 3 colleges registered (College 1: PIT [user_id: 1], College 2: Pragati [user_id: 5], College 3: Demo [user_id: 6]).
- `students`: 22 rows total across all colleges (College 1: 3, College 2: 2, College 3: 8, Unassigned: 9).
- `eligible_students`: PostgreSQL view over `students`.
- `placement_drives`: Active placement drives (Drive 1: Google, Drive 2: Microsoft, Drive 4: Wipro).
- `drive_eligibility`: CGPA cutoffs and allowed branch restrictions.
- `drive_nominations`: Drive-specific student nominations.
- `student_nominations`: Company student nominations (5 global rows: 4 belonging to College 1, 1 belonging to College 3, 0 belonging to College 2).
- `shortlisted_students`: Shortlisted candidate records (3 global rows belonging to College 1).

---

## 3. Phase 2 & 3 — Root Cause of the 22-vs-1 Mismatch

### 3.1 Trace of Summary Statistics Endpoint
- **UI Component:** [`NominationStatistics.jsx`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/frontend/src/features/college/student-nomination/components/nomination/NominationStatistics.jsx)
- **API Endpoint:** `GET /api/college/nominations/statistics`
- **Route:** `collegeStudentNominations.routes.js`
- **Controller:** `collegeNominationStatistics.controller.js`
- **Model:** `collegeNominationStatistics.model.js`

**Original Query:**
```sql
-- INCORRECT (GLOBAL & UNSCOPED):
SELECT
  (SELECT COUNT(*) FROM eligible_students) as total_eligible,
  (SELECT COUNT(*) FROM eligible_students) as eligible_count,
  (SELECT COUNT(*) FROM student_nominations) as total_nominated,
  (SELECT COUNT(*) FROM student_nominations) as nominated_count,
  ...
  (SELECT COUNT(*) FROM shortlisted_students) as total_shortlisted,
  (SELECT COUNT(*) FROM shortlisted_students) as shortlisted_count
```
**Flaws in Original Query:**
1. Did not accept or apply `college_id`. It counted the entire database globally across all institutions.
2. `eligible_students` is a view defined as `SELECT * FROM students s;`. Counting it directly returns the total number of all students in the database (**22**).
3. `student_nominations` counted all 5 nominations globally (College 1 had 4, College 3 had 1).
4. `shortlisted_students` counted all 3 shortlists globally (College 1 had 3).

### 3.2 Trace of Student Table Endpoint
- **UI Component:** [`StudentNominationPage.jsx`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/frontend/src/features/college/student-nomination/pages/StudentNominationPage.jsx)
- **API Endpoint:** `GET /api/college/nominations/eligible`
- **Controller:** `collegeEligibilities.controller.js`
- **Service:** `collegeEligibilities.service.js`
- **Model:** `collegeEligibilities.model.js`

**Actual Table Query:**
```sql
SELECT COUNT(*) FROM students 
WHERE cgpa >= 7.0
  AND placement_status != 'Placed'
  AND id NOT IN (
    SELECT student_id 
    FROM student_nominations 
    WHERE status NOT IN ('Rejected', 'Withdrawn')
  )
  AND college_id = 2;
```
**Why the Table Returned Exactly 1:**
- College 2 (`college@pragati.com`) has 2 students in the database:
  - `Prajwal Tulaskar` (ID 74): `placement_status = 'Placed'` (filtered out because already placed).
  - `Soham Krishna Ghatole` (ID 15): `cgpa = 9.00`, `placement_status = 'Eligible'`.
- Result: Exactly **1 student** is eligible.

**Summary of the Mismatch:**
The Summary Statistics card reported **22** (the global count of all students across all colleges without eligibility checks), while the Table correctly reported **1** (the eligible student belonging to College 2).

---

## 4. Phase 4 & 5 — Corrective Changes Implemented

### 4.1 Tenant-Isolation Helper
Added [`getCollegeId`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/utils/userResolver.js) in `backend/utils/userResolver.js` to reliably resolve the integer `college_id` from the logged-in JWT user token.

### 4.2 College-Scoped Nomination Statistics
Updated [`collegeNominationStatistics.model.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/models/collegeNominationStatistics.model.js):
- Added `collegeId` parameter.
- Applied identical eligibility business rules as `collegeEligibilities.model.js` (`cgpa >= MIN_CGPA_FOR_ELIGIBILITY`, `placement_status != 'Placed'`, and excluded active nominations).
- Scoped all counts (`eligible`, `nominated`, `waiting`, `approved`, `rejected`, `shortlisted`, `selected`) to `college_id = $collegeId`.

```sql
-- CORRECTED & TENANT-ISOLATED SQL:
SELECT
  (
    SELECT COUNT(*)
    FROM students s
    WHERE s.cgpa >= $1
      AND s.placement_status != 'Placed'
      AND s.id NOT IN (
        SELECT sn.student_id 
        FROM student_nominations sn
        WHERE sn.status NOT IN ('Rejected', 'Withdrawn')
      )
      AND s.college_id = $2
  )::int as eligible_count,
  (
    SELECT COUNT(*)
    FROM student_nominations sn
    JOIN students s ON s.id = sn.student_id
    WHERE s.college_id = $2
  )::int as nominated_count,
  (
    SELECT COUNT(*)
    FROM student_nominations sn
    JOIN students s ON s.id = sn.student_id
    WHERE sn.status IN ('Pending', 'Waiting', 'Nominated')
      AND s.college_id = $2
  )::int as waiting_count,
  (
    SELECT COUNT(*)
    FROM shortlisted_students ss
    JOIN students s ON s.id = ss.student_id
    WHERE s.college_id = $2
  )::int as shortlisted_count
```

### 4.3 College-Scoped Nominations & Shortlists
- Updated [`collegeNominations.controller.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/controllers/collegeNominations.controller.js) and [`collegeNominations.service.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/services/collegeNominations.service.js) to resolve and pass `collegeId`.
- Updated [`collegeShortlists.controller.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/controllers/collegeShortlists.controller.js) and [`collegeShortlists.service.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/services/collegeShortlists.service.js) to resolve and pass `collegeId`.

### 4.4 Drive-Specific Filtering Integration
- Updated [`collegeEligibilities.service.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/services/collegeEligibilities.service.js) and [`collegeEligibilities.model.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/backend/models/collegeEligibilities.model.js):
  - When `driveId` is selected: queries drive-specific eligibility (`drive_eligibility.cgpa_cutoff` and `allowed_branches`), and populates `already_nominated` boolean via `LEFT JOIN drive_nominations`.
  - When no drive is selected: falls back to college global eligible candidate pool.

### 4.5 Immediate Cache Synchronization
- Updated [`useStudentNomination.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/frontend/src/features/college/student-nomination/hooks/useStudentNomination.js) and [`useShortlistedStudents.js`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/frontend/src/features/college/student-nomination/hooks/useShortlistedStudents.js):
  - Added invalidation of `["nominationStatistics"]` on all mutation actions (`bulkNominate`, `nominateStudent`, `updateNomination`, `removeNomination`, `markStudentSelected`, `removeShortlist`).
- Updated [`NominationStatistics.jsx`](file:///c:/Users/sneha/Desktop/pragati5/Pragati/frontend/src/features/college/student-nomination/components/nomination/NominationStatistics.jsx) with 30-second stale time to guarantee persistent real-time accuracy.

---

## 5. Phase 6 — Verification Across Scenarios

| Scenario | College ID | Database Count | Summary Card Count | Table Row Count | Match |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Logged-in College (College 2)** | `2` | Eligible: 1<br>Nominated: 0<br>Shortlisted: 0 | Eligible: 1<br>Nominated: 0<br>Shortlisted: 0 | 1 candidate (`Soham Krishna Ghatole`) | **PASS (100% Match)** |
| **PIT (College 1)** | `1` | Eligible: 0<br>Nominated: 4<br>Shortlisted: 3 | Eligible: 0<br>Nominated: 4<br>Shortlisted: 3 | 0 candidates | **PASS (Tenant Isolated)** |
| **Demo Admin (College 3)** | `3` | Eligible: 2<br>Nominated: 1<br>Shortlisted: 0 | Eligible: 2<br>Nominated: 1<br>Shortlisted: 0 | 2 candidates | **PASS (Tenant Isolated)** |
| **Drive 2 (Microsoft: IT, CSE)** | `2` | Eligible: 1 | — | 1 candidate | **PASS** |
| **Drive 4 (Wipro: CS only)** | `2` | Eligible: 0 | — | 0 candidates (Branch filtered) | **PASS** |

---

## 6. Regression & Build Validation

1. **Backend Regression Test Suite:**
   ```bash
   node --test tests/collegeModuleRegression.test.js
   ```
   **Output:** `pass 11, fail 0 (Duration: ~2.5s)`
2. **Frontend Production Build:**
   ```bash
   npm.cmd run build
   ```
   **Output:** `✓ built in 48s (4,023 modules transformed, 0 errors)`

