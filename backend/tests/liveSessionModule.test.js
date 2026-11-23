import test from "node:test";
import assert from "node:assert/strict";

import { validateAttendance, validateParticipant } from "../src/validators/index.js";
import participantModel from "../src/models/participantModel.js";
import scheduleModel from "../src/models/scheduleModel.js";
import participantRoutes from "../src/routes/participantRoutes.js";
import { pool } from "../config/db.js";
import { deriveSessionStatus, getAllSessions } from "../src/models/liveSessionModel.js";
import liveSessionService from "../src/services/liveSessionService.js";

test("attendance validator rejects an invalid attendance payload", () => {
  const { error } = validateAttendance.validate({ status: "Unknown" });

  assert.ok(error);
});

test("participant validator accepts a numeric student id", () => {
  const { error, value } = validateParticipant.validate({ studentId: 101 });

  assert.equal(error, undefined);
  assert.equal(value.studentId, 101);
});

test("participant model reads the full_name column from users", async () => {
  const originalQuery = pool.query;
  let capturedQuery = "";

  pool.query = async (text) => {
    capturedQuery = text;
    return { rows: [] };
  };

  try {
    await participantModel.getParticipants(42);
  } finally {
    pool.query = originalQuery;
  }

  assert.match(capturedQuery, /u\.full_name/);
  assert.doesNotMatch(capturedQuery, /u\.name/);
});

test("schedule model reads schedule data directly from session_schedules", async () => {
  const originalQuery = pool.query;
  let capturedQuery = "";

  pool.query = async (text) => {
    capturedQuery = text;
    return { rows: [] };
  };

  try {
    await scheduleModel.getSchedules();
  } finally {
    pool.query = originalQuery;
  }

  assert.match(capturedQuery, /FROM session_schedules ss/);
  assert.doesNotMatch(capturedQuery, /JOIN live_sessions ls/);
});

test("participant routes expose clean participant endpoints", () => {
  const stack = participantRoutes.stack || [];
  const routePaths = stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);

  assert.ok(routePaths.includes('/:id'));
  assert.ok(routePaths.includes('/:id/:studentId'));
});

// ─── 1. Future Session ────────────────────────────────────────────────────────
test("1. Future session status derives as Upcoming", () => {
  const now = new Date("2026-11-15T12:00:00Z").getTime();
  const session = {
    scheduledAt: "2026-11-15T14:00:00Z",
    duration: "60 minutes",
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(session, now), "Upcoming");
});

// ─── 2. Currently Active Session ──────────────────────────────────────────────
test("2. Currently active session status derives as Live", () => {
  const now = new Date("2026-11-15T12:30:00Z").getTime();
  const session = {
    scheduledAt: "2026-11-15T12:00:00Z",
    duration: "60 minutes",
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(session, now), "Live");
});

// ─── 3. Expired Session ───────────────────────────────────────────────────────
test("3. Expired session status derives as Completed", () => {
  const now = new Date("2026-11-15T14:00:00Z").getTime();
  const session = {
    scheduledAt: "2026-11-15T12:00:00Z",
    duration: "60 minutes",
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(session, now), "Completed");
});

// ─── 4. Explicitly Completed Session ─────────────────────────────────────────
test("4. Explicitly completed session remains Completed even if scheduled in future", () => {
  const now = new Date("2026-11-15T10:00:00Z").getTime();
  const session = {
    scheduledAt: "2026-11-15T14:00:00Z",
    duration: "60 minutes",
    status: "Completed",
  };
  assert.equal(deriveSessionStatus(session, now), "Completed");
});

// ─── 5. Cancelled Session ─────────────────────────────────────────────────────
test("5. Cancelled session remains Cancelled and is never reclassified", () => {
  const now = new Date("2026-11-15T12:30:00Z").getTime();
  const session = {
    scheduledAt: "2026-11-15T12:00:00Z",
    duration: "60 minutes",
    status: "Cancelled",
  };
  assert.equal(deriveSessionStatus(session, now), "Cancelled");
});

// ─── 6. Missing Duration ──────────────────────────────────────────────────────
test("6. Missing or invalid duration falls back to 60 mins and does not remain Live indefinitely", () => {
  const now = new Date("2026-11-15T14:00:00Z").getTime();
  // Session started 2 hours ago with null duration -> end should be 1 hour ago -> Completed
  const oldSession = {
    scheduledAt: "2026-11-15T12:00:00Z",
    duration: null,
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(oldSession, now), "Completed");

  // Session started 20 minutes ago with null duration -> within 60 min fallback -> Live (not premature Completed)
  const recentSession = {
    scheduledAt: "2026-11-15T13:40:00Z",
    duration: null,
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(recentSession, now), "Live");

  // Future session with null duration -> remains Upcoming (not premature Completed or Live)
  const futureSession = {
    scheduledAt: "2026-11-15T15:00:00Z",
    duration: null,
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(futureSession, now), "Upcoming");

  // Session with unparseable duration string falls back gracefully to 60 mins
  const invalidDuration = {
    scheduledAt: "2026-11-15T13:40:00Z",
    duration: "unspecified duration",
    status: "Upcoming",
  };
  assert.equal(deriveSessionStatus(invalidDuration, now), "Live");
});

// ─── 7. Invalid Scheduling Information ────────────────────────────────────────
test("7. Invalid scheduling information preserves raw status or defaults to Upcoming", () => {
  const now = new Date("2026-11-15T12:00:00Z").getTime();
  const invalidSession = {
    scheduledAt: "invalid-date",
    status: "Scheduled",
  };
  assert.equal(deriveSessionStatus(invalidSession, now), "Upcoming");

  const cancelledInvalid = {
    scheduledAt: null,
    status: "Cancelled",
  };
  assert.equal(deriveSessionStatus(cancelledInvalid, now), "Cancelled");
});

// ─── 8. Upcoming Dashboard Filtering ──────────────────────────────────────────
test("8. Dashboard filtering excludes past and cancelled sessions and sorts chronologically", () => {
  const now = new Date("2026-11-15T12:00:00Z").getTime();
  const rawSessions = [
    { id: 1, title: "August Past", scheduledAt: "2026-08-15T10:00:00Z", duration: "60 min", status: "Upcoming" },
    { id: 2, title: "Future Later", scheduledAt: "2026-11-16T15:00:00Z", duration: "60 min", status: "Upcoming" },
    { id: 3, title: "Future Sooner", scheduledAt: "2026-11-15T14:00:00Z", duration: "60 min", status: "Upcoming" },
    { id: 4, title: "Cancelled Session", scheduledAt: "2026-11-15T13:00:00Z", duration: "60 min", status: "Cancelled" },
    { id: 5, title: "Live Session", scheduledAt: "2026-11-15T11:30:00Z", duration: "60 min", status: "Upcoming" },
  ];

  const processed = rawSessions
    .map((s) => ({ ...s, status: deriveSessionStatus(s, now) }))
    .filter((s) => s.status === "Upcoming" || s.status === "Live")
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));

  assert.equal(processed.length, 3);
  assert.equal(processed[0].title, "Live Session");
  assert.equal(processed[1].title, "Future Sooner");
  assert.equal(processed[2].title, "Future Later");
});

// ─── 9. Completed Session Excluded From Upcoming ──────────────────────────────
test("9. Completed session is strictly excluded from upcoming list", () => {
  const now = new Date("2026-11-15T12:00:00Z").getTime();
  const completedSession = {
    id: 10,
    title: "Old Session",
    scheduledAt: "2026-08-15T10:00:00Z",
    duration: "2 Hours",
    status: "Completed",
  };

  const status = deriveSessionStatus(completedSession, now);
  assert.equal(status, "Completed");
  assert.notEqual(status, "Upcoming");
  assert.notEqual(status, "Live");
});

// ─── 10. Session ID Navigation ────────────────────────────────────────────────
test("10. Session ID navigation query parameter is parsed correctly", () => {
  const parseTargetSessionId = (search) => {
    const params = new URLSearchParams(search);
    const raw = params.get("sessionId") || params.get("session");
    const num = Number(raw);
    return Number.isInteger(num) && num > 0 ? num : null;
  };

  assert.equal(parseTargetSessionId("?sessionId=42"), 42);
  assert.equal(parseTargetSessionId("?session=15"), 15);
  assert.equal(parseTargetSessionId("?sessionId=abc"), null);
  assert.equal(parseTargetSessionId(""), null);
  assert.equal(parseTargetSessionId("?other=1"), null);
});

// ─── 11. Pagination With Status Filters ───────────────────────────────────────
test("11. getAllSessions applies offset and limit to filtered sessions cleanly", async () => {
  const originalQuery = pool.query;

  pool.query = async (text, values) => {
    if (text.includes("to_regclass")) return { rows: [{ table_name: "student_drive_progress" }] };
    if (text.includes("FROM students")) return { rows: [{ userId: 2 }] };
    if (text.includes("FROM student_drive_progress")) return { rows: [{ driveId: null }] };
    if (text.includes("FROM live_sessions ls")) {
      return {
        rows: [
          { id: 1, title: "Past 1", scheduledAt: "2026-08-15T10:00:00Z", duration: "60 mins", status: "Upcoming", createdAt: "2026-08-01T00:00:00Z" },
          { id: 2, title: "Past 2", scheduledAt: "2026-08-18T10:00:00Z", duration: "60 mins", status: "Upcoming", createdAt: "2026-08-01T00:00:00Z" },
          { id: 3, title: "Future 1", scheduledAt: "2099-01-01T10:00:00Z", duration: "60 mins", status: "Upcoming", createdAt: "2026-08-01T00:00:00Z" },
          { id: 4, title: "Future 2", scheduledAt: "2099-01-02T10:00:00Z", duration: "60 mins", status: "Upcoming", createdAt: "2026-08-01T00:00:00Z" },
          { id: 5, title: "Future 3", scheduledAt: "2099-01-03T10:00:00Z", duration: "60 mins", status: "Upcoming", createdAt: "2026-08-01T00:00:00Z" },
        ],
      };
    }
    return { rows: [] };
  };

  try {
    // Request upcoming with limit 2, page 1
    const page1 = await getAllSessions(4, { status: "upcoming", limit: 2, page: 1 });
    assert.equal(page1.length, 2);
    assert.equal(page1[0].id, 3);
    assert.equal(page1[1].id, 4);

    // Request upcoming with limit 2, page 2
    const page2 = await getAllSessions(4, { status: "upcoming", limit: 2, page: 2 });
    assert.equal(page2.length, 1);
    assert.equal(page2[0].id, 5);

    // Request past sessions
    const past = await getAllSessions(4, { status: "past" });
    assert.equal(past.length, 2);
    assert.equal(past[0].id, 1);
    assert.equal(past[1].id, 2);
  } finally {
    pool.query = originalQuery;
  }
});
// ─── 12. Join Restrictions For Expired/Cancelled Sessions ─────────────────────
test("12. joinSession rejects expired and cancelled sessions with 403", async () => {
  const originalQuery = pool.query;
  let mockRow = null;

  pool.query = async (text, values) => {
    if (text.includes("FROM students")) return { rows: [{ userId: 2 }] };
    if (text.includes("to_regclass")) return { rows: [{ table_name: "student_drive_progress" }] };
    if (text.includes("FROM student_drive_progress")) return { rows: [{ driveId: null }] };
    if (text.includes("FROM live_sessions ls")) {
      return { rows: mockRow ? [mockRow] : [] };
    }
    return { rows: [] };
  };

  try {
    // Test cancelled session
    mockRow = {
      id: 99,
      mentor_id: 1,
      title: "Cancelled Live Class",
      session_type: "webinar",
      scheduled_at: "2026-11-15T12:00:00Z",
      trainer: "Mentor",
      date: "2026-11-15",
      time: "12:00 PM",
      duration: "60 minutes",
      status: "Cancelled",
      drive_id: null,
      meeting_url: "https://example.com/cancelled",
      room_name: "cancelled-room",
      created_at: "2026-11-01T00:00:00Z",
    };

    await assert.rejects(
      async () => {
        await liveSessionService.joinSession(99, 4, "Test Student");
      },
      (err) => err.status === 403 && /cancelled/i.test(err.message),
    );

    // Test completed / expired session
    mockRow = {
      id: 98,
      mentor_id: 1,
      title: "Expired Live Class",
      session_type: "webinar",
      scheduled_at: "2026-08-15T10:00:00Z",
      trainer: "Mentor",
      date: "2026-08-15",
      time: "10:00 AM",
      duration: "60 minutes",
      status: "Completed",
      drive_id: null,
      meeting_url: "https://example.com/expired",
      room_name: "expired-room",
      created_at: "2026-08-01T00:00:00Z",
    };

    await assert.rejects(
      async () => {
        await liveSessionService.joinSession(98, 4, "Test Student");
      },
      (err) => err.status === 403 && /ended/i.test(err.message),
    );
  } finally {
    pool.query = originalQuery;
  }
});
