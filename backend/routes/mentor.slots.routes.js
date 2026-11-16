import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import {
  cancelMentorSlotBooking,
  createMentorSlot,
  createMentorSlotBooking,
  getMentorSlotBooking,
  listMentorSlots,
} from "../services/mentorSlots.service.js";

const router = Router();
router.use(authMiddleware);

let mockSlots = [
  { id: "slot-1", time: "10:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-2", time: "10:30 AM", duration: "30 min", status: "Booked", day: "Mon", student: "Rahul Sharma", studentId: "stud-1", date: "2026-10-19" },
  { id: "slot-3", time: "11:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-4", time: "02:00 PM", duration: "60 min", status: "Available", day: "Wed", date: "2026-10-21" },
  { id: "slot-5", time: "04:00 PM", duration: "30 min", status: "Booked", day: "Thu", student: "Priya Patel", studentId: "stud-2", date: "2026-10-22" }
];

const mockBookings = {
  "slot-2": {
    bookingId: "booking-1",
    studentName: "Rahul Sharma",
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
    studentName: "Priya Patel",
    email: "priya@test.com",
    status: "Confirmed",
    link: "meet.google.com/xyz-qprs-uvw",
    notes: "Need guidance on the final portfolio submission and career pathways in frontend engineering.",
    schedule: "Thursday, Oct 22, 2026",
    time: "04:00 PM",
    duration: "30 min"
  }
};

const sendResult = (res, result) => {
  if (result.status >= 400) {
    return res.status(result.status).json({
      success: false,
      message: result.message,
    });
  }
  return res.status(result.status).json({ success: true, message: result.message });
};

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

const isDatabaseUserReference = (userReference) => {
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

router.get("/weekly", async (req, res, next) => {
  try {
    if (!["mentor", "student", "admin"].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: "Access forbidden: insufficient permissions" });
    }
    const userRole = req.user.role;
    const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
    const isProduction = process.env.NODE_ENV === "production";
    const userRef = req.user.userId || req.user.id || req.user.uid;

    let dbSlots = [];
    if (isProduction || isDatabaseUserReference(userRef)) {
      try {
        const result = await listMentorSlots(userRef, userRole);
        if (result && result.status >= 400) {
          return sendResult(res, result);
        }
        if (result && result.status === 200 && Array.isArray(result.slots)) {
          dbSlots = result.slots;
        }
      } catch (error) {
        if (isProduction || !isConnectionError(error)) {
          return res.status(500).json({ success: false, message: "Failed to load slots" });
        }
      }
    }

    const combined = isProduction
      ? dbSlots
      : [...mockSlots, ...dbSlots.filter((d) => !mockSlots.some((m) => m.id === d.id))];

    if (userRole === "student") {
      const sanitized = combined.map((s) => {
        if (s.status === "Booked" && String(s.studentId) !== userStudentId) {
          const copy = { ...s };
          delete copy.studentId;
          return { ...copy, student: "Booked" };
        }
        return s;
      });
      return res.json(sanitized);
    }
    return res.json(combined);
  } catch (error) {
    next(error);
  }
});

router.post("/", roleMiddleware("mentor", "admin"), async (req, res, next) => {
  try {
    const { time, day, date, duration } = req.body || {};
    if (!time || typeof time !== "string" || !time.trim()) {
      return res.status(400).json({ success: false, message: "Time is required" });
    }
    if (!day || typeof day !== "string" || !day.trim()) {
      return res.status(400).json({ success: false, message: "Day is required" });
    }
    if (!date || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      return res.status(400).json({ success: false, message: "A valid slot date is required" });
    }
    const parsedDate = new Date(`${date.trim()}T00:00:00Z`);
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date.trim()) {
      return res.status(400).json({ success: false, message: "A valid slot date is required" });
    }

    const isProduction = process.env.NODE_ENV === "production";
    const userRef = req.user.userId || req.user.id || req.user.uid;

    if (isProduction || isDatabaseUserReference(userRef)) {
      try {
        const result = await createMentorSlot(userRef, req.body);
        if (result && result.status) {
          if (result.status >= 400) return sendResult(res, result);
          return res.status(result.status).json({
            ...result.slot,
            createdBy: req.user.id || req.user.userId,
          });
        }
      } catch (error) {
        if (isProduction || !isConnectionError(error)) {
          return res.status(500).json({ success: false, message: "Failed to create slot" });
        }
      }
    }

    if (isProduction) {
      return res.status(500).json({ success: false, message: "Slot creation service unavailable" });
    }

    const newSlot = {
      id: `slot-${Date.now()}`,
      time: time.trim(),
      duration: typeof duration === "string" && duration.trim() ? duration.trim() : "30 min",
      status: "Available",
      day: day.trim(),
      date: date.trim(),
      createdBy: req.user.id || req.user.userId,
    };
    mockSlots.push(newSlot);
    return res.status(201).json(newSlot);
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:slotId", roleMiddleware("mentor", "admin", "student"), async (req, res, next) => {
  try {
    const { slotId } = req.params;
    if (!slotId || typeof slotId !== "string" || !slotId.trim()) {
      return res.status(400).json({ success: false, message: "Valid slotId is required" });
    }

    const isProduction = process.env.NODE_ENV === "production";
    if (slotId.startsWith("slot-") || mockBookings[slotId]) {
      if (isProduction) {
        return res.status(404).json({ success: false, message: "Booking not found for this slot" });
      }
      const booking = mockBookings[slotId];
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found for this slot" });
      }

      if (req.user?.role === "student") {
        const slot = mockSlots.find((s) => s.id === slotId);
        const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
        if (!slot || String(slot.studentId) !== userStudentId) {
          return res.status(403).json({
            success: false,
            message: "Access forbidden: you cannot view other students' booking details",
          });
        }
      }

      return res.json(booking);
    }

    const result = await getMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      slotId,
      req.user.role,
    );
    if (result.status >= 400) return sendResult(res, result);
    return res.json(result.booking);
  } catch (error) {
    next(error);
  }
});

router.post("/bookings", roleMiddleware("mentor", "admin", "student"), async (req, res, next) => {
  try {
    const isProduction = process.env.NODE_ENV === "production";
    const { slotId, notes, email } = req.body || {};
    const isStudent = req.user?.role === "student";
    const authStudentId = String(req.user?.studentId ?? req.user?.id ?? "");
    const authStudentName = req.user?.name || "Student";

    // For students, never allow client-supplied studentId or studentName to override verified authentication claims
    const targetStudentId = isStudent
      ? authStudentId
      : (req.body?.studentId ? String(req.body.studentId) : authStudentId);
    const targetStudentName = isStudent
      ? authStudentName
      : (req.body?.studentName && typeof req.body.studentName === "string" && req.body.studentName.trim()
          ? req.body.studentName.trim()
          : authStudentName);

    if (slotId && String(slotId).startsWith("slot-")) {
      if (isProduction) {
        return res.status(404).json({ success: false, message: "Slot not found" });
      }
      const slot = mockSlots.find((s) => String(s.id) === String(slotId));
      if (!slot) return res.status(404).json({ success: false, message: "Slot not found" });
      if (slot.status === "Booked") return res.status(400).json({ success: false, message: "Slot is already booked" });

      slot.status = "Booked";
      slot.student = targetStudentName;
      slot.studentId = targetStudentId;

      const bookingId = `booking-${Date.now()}`;
      mockBookings[slot.id] = {
        bookingId,
        studentName: targetStudentName,
        email: email && typeof email === "string" ? email.trim() : `${targetStudentName.toLowerCase().replace(/[^a-z0-9]/g, ".")}@example.com`,
        status: "Confirmed",
        link: "meet.google.com/" + Math.random().toString(36).substring(2, 5) + "-" + Math.random().toString(36).substring(2, 6),
        notes: notes && typeof notes === "string" && notes.trim() ? notes.trim() : `Session booked for ${targetStudentName}`,
        schedule: `${slot.day}, ${slot.date || "Upcoming"}`,
        time: slot.time,
        duration: slot.duration,
      };

      return res.status(201).json({
        success: true,
        message: "Booking confirmed successfully",
        slot,
        booking: mockBookings[slot.id],
      });
    }

    const bookingPayload = isStudent
      ? { ...req.body, studentId: targetStudentId, studentName: targetStudentName }
      : req.body || {};

    const result = await createMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      bookingPayload,
      req.user.role,
    );
    if (result.status >= 400) return sendResult(res, result);
    return res.status(result.status).json({
      success: true,
      message: "Booking confirmed successfully",
      slot: result.slot,
      booking: result.booking,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/bookings/:bookingId/cancel", roleMiddleware("mentor", "admin", "student"), async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
      return res.status(400).json({ success: false, message: "Valid bookingId is required" });
    }

    const isProduction = process.env.NODE_ENV === "production";
    if (bookingId.startsWith("booking-") || Object.values(mockBookings).some((b) => b.bookingId === bookingId)) {
      if (isProduction) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      const matchingSlotKey = Object.keys(mockBookings).find((k) => mockBookings[k]?.bookingId === bookingId);
      if (!matchingSlotKey) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }

      if (req.user?.role === "student") {
        const slot = mockSlots.find((s) => s.id === matchingSlotKey);
        const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
        if (!slot || String(slot.studentId) !== userStudentId) {
          return res.status(403).json({
            success: false,
            message: "Access forbidden: you cannot cancel other users' bookings",
          });
        }
      }

      mockSlots = mockSlots.map((s) => {
        if (s.id === matchingSlotKey) {
          const { student, studentId, ...rest } = s;
          return { ...rest, status: "Available" };
        }
        return s;
      });
      delete mockBookings[matchingSlotKey];

      return res.json({ success: true, message: "Booking cancelled successfully" });
    }

    const result = await cancelMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      bookingId,
      req.user.role,
    );
    return sendResult(res, result);
  } catch (error) {
    next(error);
  }
});

export default router;
