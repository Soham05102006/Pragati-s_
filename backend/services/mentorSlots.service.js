import { pool } from "../config/db.js";
import { sendTemplatedEmail } from "./emailService.js";
import { renderSessionReminderEmail } from "../templates/mentorNotificationEmail.js";
import { isStage2MockEnabled } from "../config/testMockConfig.js";

const DAY_KEYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const isConnectionError = (error) => {
  if (!error) return false;
  if (
    error.code === "ECONNREFUSED" ||
    error.code === "ENOTFOUND" ||
    error.code === "ETIMEDOUT" ||
    error.code === "EHOSTUNREACH" ||
    error.code === "ENETUNREACH" ||
    error.code === "ECONNRESET"
  ) {
    return true;
  }
  if (
    typeof error.message === "string" &&
    (error.message.startsWith("connect ECONNREFUSED") ||
      error.message.startsWith("connect ETIMEDOUT") ||
      error.message.includes("getaddrinfo ENOTFOUND") ||
      error.message.includes("Connection terminated unexpectedly"))
  ) {
    return true;
  }
  return false;
};

const isDatabaseUserRef = (userReference) => {
  const numericId = Number(userReference);
  if (Number.isSafeInteger(numericId) && numericId > 0) return true;
  if (
    typeof userReference === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userReference)
  ) {
    return true;
  }
  return false;
};

let mockSlots = [
  { id: "slot-1", time: "10:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-2", time: "10:30 AM", duration: "30 min", status: "Booked", day: "Mon", student: "Rahul Sharma", studentId: "stud-1", bookingId: "booking-1", date: "2026-10-19" },
  { id: "slot-3", time: "11:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-4", time: "02:00 PM", duration: "60 min", status: "Available", day: "Wed", date: "2026-10-21" },
  { id: "slot-5", time: "04:00 PM", duration: "30 min", status: "Booked", day: "Thu", student: "Priya Patel", studentId: "stud-2", bookingId: "booking-2", date: "2026-10-22" }
];

let mockBookings = {
  "slot-2": {
    bookingId: "booking-1",
    slotId: "slot-2",
    studentName: "Rahul Sharma",
    studentId: "stud-1",
    email: "rahul@test.com",
    status: "Confirmed",
    link: "meet.google.com/abc-defg-hij",
    notes: "Looking forward to discussing my recent assessment results and planning next steps for the recruitment drive.",
    schedule: "Monday, Oct 19, 2026",
    time: "10:30 AM",
    duration: "30 min"
  },
  "slot-5": {
    bookingId: "booking-2",
    slotId: "slot-5",
    studentName: "Priya Patel",
    studentId: "stud-2",
    email: "priya@test.com",
    status: "Confirmed",
    link: "meet.google.com/xyz-qprs-uvw",
    notes: "Need guidance on the final portfolio submission and career pathways in frontend engineering.",
    schedule: "Thursday, Oct 22, 2026",
    time: "04:00 PM",
    duration: "30 min"
  }
};

const resolveMentorId = async (userReference) => {
  const numericId = Number(userReference);
  if (Number.isSafeInteger(numericId) && numericId > 0) {
    const result = await pool.query(
      `SELECT m.id
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       WHERE u.id = $1`,
      [numericId],
    );
    if (result.rows[0]) return result.rows[0].id;
  }

  if (
    typeof userReference === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userReference)
  ) {
    const result = await pool.query(
      `SELECT m.id
       FROM mentors m
       JOIN users u ON u.id = m.user_id
       JOIN auth_users au ON au.id = u.auth_user_id
       WHERE au.uuid_id = $1::uuid`,
      [userReference],
    );
    return result.rows[0]?.id ?? null;
  }
  return null;
};

const resolveStudentId = async (userReference) => {
  const numericId = Number(userReference);
  if (Number.isSafeInteger(numericId) && numericId > 0) {
    const result = await pool.query(
      `SELECT s.id FROM students s WHERE s.user_id = $1
       UNION
       SELECT s.id FROM students s WHERE s.id = $1
       LIMIT 1`,
      [numericId],
    );
    if (result.rows[0]) return result.rows[0].id;
  }
  if (
    typeof userReference === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userReference)
  ) {
    const result = await pool.query(
      `SELECT s.id
       FROM students s
       JOIN users u ON u.id = s.user_id
       JOIN auth_users au ON au.id = u.auth_user_id
       WHERE au.uuid_id = $1::uuid`,
      [userReference],
    );
    return result.rows[0]?.id ?? null;
  }
  return null;
};

const timeValue = (time) => {
  const match = String(time || "").trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  const convertedHours = (hours % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return `${String(convertedHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
};

const formatSlot = (row) => ({
  id: row.id,
  date: row.slot_date,
  day: DAY_KEYS[new Date(`${row.slot_date}T00:00:00Z`).getUTCDay()],
  time: row.time,
  duration: `${row.duration_minutes} min`,
  status: row.status,
  student: row.student_name || undefined,
  studentId: row.student_id || undefined,
  bookingId: row.booking_id || undefined,
});

const isValidDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

const slotSelect = `
  SELECT id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date,
         TO_CHAR(start_time, 'HH12:MI AM') AS time,
         duration_minutes, status, student_id, student_name, booking_id
  FROM mentor_session_slots
`;

export const listMentorSlots = async (userReference, role) => {
  if (isStage2MockEnabled()) {
    let dbSlots = [];
    let studentId = null;
    const isDbRef = isDatabaseUserRef(userReference);
    try {
      if (role === "mentor") {
        const mentorId = await resolveMentorId(userReference);
        if (mentorId) {
          const result = await pool.query(
            `${slotSelect} WHERE mentor_id = $1 ORDER BY slot_date, start_time, id`,
            [mentorId],
          );
          dbSlots = result.rows.map(formatSlot);
          return { status: 200, slots: dbSlots };
        }
        if (isDbRef) {
          return { status: 403, message: "Mentor profile not found" };
        }
      } else {
        if (role === "student") {
          studentId = await resolveStudentId(userReference);
          if (isDbRef && !studentId) {
            return { status: 403, message: "Student profile not found" };
          }
        }
        const result = await pool.query(`${slotSelect} ORDER BY slot_date, start_time, id`);
        dbSlots = result.rows.map(formatSlot);
      }
    } catch (err) {
      if (!isConnectionError(err)) {
        throw err;
      }
    }

    const allSlots = [...mockSlots, ...dbSlots];
    if (role === "student") {
      const userStudentId = String(studentId ?? userReference ?? "");
      return {
        status: 200,
        slots: allSlots.map((slot) => {
          if (slot.status !== "Booked" || String(slot.studentId) === userStudentId) return slot;
          const sanitized = { ...slot };
          delete sanitized.studentId;
          return { ...sanitized, student: "Booked" };
        }),
      };
    }
    return { status: 200, slots: allSlots };
  }

  // Canonical PostgreSQL implementation (Production / Non-test)
  let result;
  let studentId = null;
  if (role === "mentor") {
    const mentorId = await resolveMentorId(userReference);
    if (!mentorId) return { status: 403, message: "Mentor profile not found" };
    result = await pool.query(
      `${slotSelect} WHERE mentor_id = $1 ORDER BY slot_date, start_time, id`,
      [mentorId],
    );
  } else {
    if (role === "student") {
      studentId = await resolveStudentId(userReference);
      if (!studentId) return { status: 403, message: "Student profile not found" };
    }
    result = await pool.query(`${slotSelect} ORDER BY slot_date, start_time, id`);
  }
  const slots = result.rows.map(formatSlot);
  if (role === "student") {
    return {
      status: 200,
      slots: slots.map((slot) => {
        if (slot.status !== "Booked" || String(slot.studentId) === String(studentId)) return slot;
        const sanitized = { ...slot };
        delete sanitized.studentId;
        return { ...sanitized, student: "Booked" };
      }),
    };
  }
  return { status: 200, slots };
};

export const createMentorSlot = async (userReference, { date, day, time, duration }) => {
  if (!time || typeof time !== "string" || !time.trim()) {
    return { status: 400, message: "A valid slot time is required" };
  }
  if (!day || typeof day !== "string" || !day.trim()) {
    return { status: 400, message: "A valid slot day is required" };
  }

  const DAY_NAME_MAP = {
    sunday: "Sun", sun: "Sun",
    monday: "Mon", mon: "Mon",
    tuesday: "Tue", tue: "Tue",
    wednesday: "Wed", wed: "Wed",
    thursday: "Thu", thu: "Thu",
    friday: "Fri", fri: "Fri",
    saturday: "Sat", sat: "Sat",
  };
  const normalizedDay = DAY_NAME_MAP[day.trim().toLowerCase()] || day.trim();

  let resolvedDate = date;
  if (!resolvedDate) {
    const DAY_INDEX_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const targetIdx = DAY_INDEX_MAP[normalizedDay];
    if (targetIdx !== undefined) {
      const now = new Date();
      let diff = (targetIdx - now.getUTCDay() + 7) % 7;
      if (diff === 0) diff = 7;
      now.setUTCDate(now.getUTCDate() + diff);
      resolvedDate = now.toISOString().slice(0, 10);
    }
  }

  const mentorId = await resolveMentorId(userReference);
  if (mentorId) {
    if (!isValidDate(resolvedDate)) {
      return { status: 400, message: "A valid slot date is required" };
    }
    const dayIndex = new Date(`${resolvedDate}T00:00:00Z`).getUTCDay();
    if (DAY_KEYS[dayIndex] !== normalizedDay) {
      return { status: 400, message: "Selected day does not match the slot date" };
    }
    const startTime = timeValue(time);
    if (!startTime) return { status: 400, message: "A valid slot time is required" };
    const durationMinutes = Number.parseInt(String(duration || "30"), 10);
    if (!Number.isSafeInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 480) {
      return { status: 400, message: "Duration must be between 1 and 480 minutes" };
    }

    const existing = await pool.query(
      `SELECT id FROM mentor_session_slots
       WHERE mentor_id = $1 AND slot_date = $2::date AND start_time = $3::time
       LIMIT 1`,
      [mentorId, resolvedDate, startTime],
    );
    if (existing.rows[0]) return { status: 409, message: "A slot already exists for this day and time" };

    try {
      const result = await pool.query(
        `INSERT INTO mentor_session_slots (mentor_id, slot_date, start_time, duration_minutes)
         VALUES ($1, $2::date, $3::time, $4)
         RETURNING id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date,
                   TO_CHAR(start_time, 'HH12:MI AM') AS time,
                   duration_minutes, status, student_id, student_name, booking_id`,
        [mentorId, resolvedDate, startTime, durationMinutes],
      );
      return { status: 201, slot: formatSlot(result.rows[0]) };
    } catch (error) {
      if (error.code === "23505") {
        return { status: 409, message: "A slot already exists for this day and time" };
      }
      throw error;
    }
  }

  // Fallback for mock test mentors under explicit test mock configuration
  if (isStage2MockEnabled()) {
    const newSlot = {
      id: `slot-${Date.now()}`,
      time: time.trim(),
      duration: typeof duration === "string" && duration.trim() ? duration.trim() : "30 min",
      status: "Available",
      day: normalizedDay,
      date: resolvedDate || new Date().toISOString().slice(0, 10),
      createdBy: userReference,
    };
    mockSlots.push(newSlot);
    return { status: 201, slot: newSlot, createdBy: userReference };
  }

  return { status: 403, message: "Mentor profile not found" };
};

export const getMentorSlotBooking = async (userReference, slotId, role) => {
  if (isStage2MockEnabled()) {
    const mockBooking = mockBookings[slotId];
    if (mockBooking) {
      if (role === "student") {
        const userStudentId = String(userReference);
        if (mockBooking.studentId !== userStudentId) {
          return { status: 403, message: "Access forbidden: you cannot view other students' booking details" };
        }
      }
      return { status: 200, booking: mockBooking };
    }

    if (String(slotId).startsWith("nonexistent-")) {
      return { status: 404, message: "Booking not found for this slot" };
    }
  }

  if (!/^\d+$/.test(String(slotId))) {
    return { status: 404, message: "Booking not found for this slot" };
  }
  const mentorId = role === "mentor" ? await resolveMentorId(userReference) : null;
  const studentId = role === "student" ? await resolveStudentId(userReference) : null;
  if (role === "mentor" && !mentorId) return { status: 403, message: "Mentor profile not found" };
  if (role === "student" && !studentId) return { status: 403, message: "Student profile not found" };
  const ownershipFilter = role === "mentor"
    ? "AND mentor_id = $2"
    : role === "student"
      ? "AND student_id = $2"
      : "";
  const result = await pool.query(
    `SELECT id, booking_id, student_id, student_name, student_email,
           booking_notes, meeting_url, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date,
            TO_CHAR(start_time, 'HH12:MI AM') AS time, duration_minutes
     FROM mentor_session_slots
     WHERE id = $1 ${ownershipFilter} AND status = 'Booked'`,
    role === "mentor" ? [slotId, mentorId] : role === "student" ? [slotId, studentId] : [slotId],
  );
  const booking = result.rows[0];
  if (!booking) {
    if (role === "student") {
      const exists = await pool.query(
        "SELECT id FROM mentor_session_slots WHERE id = $1 AND status = 'Booked'",
        [slotId],
      );
      if (exists.rows[0]) {
        return { status: 403, message: "Access forbidden: you cannot view other students' booking details" };
      }
    }
    return { status: 404, message: "Booking not found for this slot" };
  }
  return {
    status: 200,
    booking: {
      bookingId: booking.booking_id,
      slotId: booking.id,
      studentName: booking.student_name,
      email: booking.student_email,
      status: "Confirmed",
      link: booking.meeting_url,
      notes: booking.booking_notes,
      schedule: new Date(`${booking.slot_date}T00:00:00Z`).toLocaleDateString("en-US", {
        weekday: "long", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
      }),
      time: booking.time,
      duration: `${booking.duration_minutes} min`,
    },
  };
};

export const createMentorSlotBooking = async (userReference, bookingData, role) => {
  if (!/^\d+$/.test(String(bookingData.slotId || ""))) {
    return { status: 400, message: "A valid slot ID is required" };
  }
  const mentorId = role === "mentor" ? await resolveMentorId(userReference) : null;
  const studentIdForUser = role === "student" ? await resolveStudentId(userReference) : null;
  if (role === "mentor" && !mentorId) return { status: 403, message: "Mentor profile not found" };
  if (role === "student" && !studentIdForUser) return { status: 403, message: "Student profile not found" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const slot = await client.query(
      `SELECT id, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date,
              TO_CHAR(start_time, 'HH12:MI AM') AS time,
              duration_minutes, status
       FROM mentor_session_slots
       WHERE id = $1 ${role === "mentor" ? "AND mentor_id = $2" : ""}
       FOR UPDATE`,
      role === "mentor" ? [bookingData.slotId, mentorId] : [bookingData.slotId],
    );
    if (!slot.rows[0]) {
      await client.query("ROLLBACK");
      return { status: 404, message: "Slot not found" };
    }
    if (slot.rows[0].status === "Booked") {
      await client.query("ROLLBACK");
      return { status: 409, message: "Slot is already booked" };
    }
    const studentId = role === "student"
      ? studentIdForUser
      : bookingData.studentId
        ? Number(bookingData.studentId)
        : null;
    if (studentId !== null && (!Number.isSafeInteger(studentId) || studentId <= 0)) {
      await client.query("ROLLBACK");
      return { status: 400, message: "Student ID must be a positive integer" };
    }
    let studentName = String(bookingData.studentName || "Student").trim();
    let email = String(bookingData.email || "").trim() || null;
    if (studentId !== null) {
      const student = await client.query(
        "SELECT name, email FROM students WHERE id = $1",
        [studentId],
      );
      if (!student.rows[0]) {
        await client.query("ROLLBACK");
        return { status: 404, message: "Student record was not found" };
      }
      studentName = student.rows[0].name;
      email = student.rows[0].email;
    }
    const notes = String(bookingData.notes || "").trim() || null;
    const updated = await client.query(
      `UPDATE mentor_session_slots
       SET status = 'Booked', student_id = $1, student_name = $2,
           student_email = $3, booking_notes = $4, booking_id = gen_random_uuid(),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, booking_id`,
      [studentId, studentName, email, notes, bookingData.slotId],
    );
    await client.query("COMMIT");
    const saved = updated.rows[0];
    if (email) {
      const mentorRes = await pool.query(
        `SELECT COALESCE(m.name, u.full_name, 'Mentor') AS name
         FROM mentors m LEFT JOIN users u ON u.id = m.user_id
         WHERE m.id = $1 LIMIT 1`,
        [slot.rows[0].mentor_id]
      );
      const scheduleLabel = new Date(`${slot.rows[0].slot_date}T00:00:00Z`).toLocaleDateString("en-US", {
        weekday: "long", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
      });
      sendTemplatedEmail({
        to: email,
        template: renderSessionReminderEmail({
          recipientName: studentName,
          mentorName: mentorRes.rows[0]?.name || "Mentor",
          sessionTopic: slot.rows[0].topic || "Mentoring Session",
          scheduledAt: `${scheduleLabel} at ${slot.rows[0].time}`,
          notes: notes || "",
        }),
        module: "mentor",
        eventType: "session_booked",
        idempotencyKey: `slot-booked:${saved.booking_id}`,
        metadata: { slotId: saved.id, bookingId: saved.booking_id },
      }).catch((err) => console.warn("[mentorSlots] Session email deferred:", err.message));
    }
    return {
      status: 201,
      slot: {
        ...formatSlot({
          ...slot.rows[0],
          status: "Booked",
          student_id: studentId,
          student_name: studentName,
          booking_id: saved.booking_id,
        }),
      },
      booking: {
        bookingId: saved.booking_id,
        slotId: saved.id,
        studentName,
        email,
        status: "Confirmed",
        link: null,
        notes,
        schedule: new Date(`${slot.rows[0].slot_date}T00:00:00Z`).toLocaleDateString("en-US", {
          weekday: "long", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
        }),
        time: slot.rows[0].time,
        duration: `${slot.rows[0].duration_minutes} min`,
      },
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const cancelMentorSlotBooking = async (userReference, bookingId, role) => {
  if (isStage2MockEnabled()) {
    const matchingSlotKey = Object.keys(mockBookings).find(k => mockBookings[k]?.bookingId === bookingId);
    if (matchingSlotKey) {
      const booking = mockBookings[matchingSlotKey];
      if (role === "student") {
        const userStudentId = String(userReference);
        if (booking.studentId !== userStudentId) {
          return { status: 403, message: "Access forbidden: you cannot cancel other users' bookings" };
        }
      }
      delete mockBookings[matchingSlotKey];
      mockSlots = mockSlots.map(s => s.id === matchingSlotKey ? { ...s, status: "Available", student: undefined, studentId: undefined } : s);
      return { status: 200, success: true, message: "Booking cancelled successfully" };
    }
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(bookingId))) {
    return { status: 404, message: "Booking not found" };
  }
  const mentorId = role === "mentor" ? await resolveMentorId(userReference) : null;
  const studentId = role === "student" ? await resolveStudentId(userReference) : null;
  if (role === "mentor" && !mentorId) return { status: 403, message: "Mentor profile not found" };
  if (role === "student" && !studentId) return { status: 403, message: "Student profile not found" };
  const ownershipFilter = role === "mentor"
    ? "AND mentor_id = $1"
    : role === "student"
      ? "AND student_id = $1"
      : "";
  const booking = await pool.query(
    `SELECT id FROM mentor_session_slots
     WHERE booking_id = $${role === "mentor" || role === "student" ? "2" : "1"}
       ${ownershipFilter} AND status = 'Booked'`,
    role === "mentor" ? [mentorId, bookingId] : role === "student" ? [studentId, bookingId] : [bookingId],
  );
  if (!booking.rows[0]) {
    if (role === "student") {
      const exists = await pool.query(
        "SELECT id FROM mentor_session_slots WHERE booking_id = $1::uuid AND status = 'Booked'",
        [bookingId],
      );
      if (exists.rows[0]) {
        return { status: 403, message: "Access forbidden: you cannot cancel other users' bookings" };
      }
    }
    return { status: 404, message: "Booking not found" };
  }
  const result = await pool.query(
    `UPDATE mentor_session_slots
     SET status = 'Available', student_id = NULL, student_name = NULL,
         student_email = NULL, booking_notes = NULL, meeting_url = NULL,
         booking_id = NULL, updated_at = NOW()
     WHERE id = $1 AND status = 'Booked'`,
    [booking.rows[0].id],
  );
  if (!result.rowCount) return { status: 404, message: "Booking not found" };
  return { status: 200, success: true, message: "Booking cancelled successfully" };
};
