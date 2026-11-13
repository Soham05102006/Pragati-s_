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

let mockBookings = {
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

router.get("/weekly", async (req, res, next) => {
  try {
    if (!["mentor", "student", "admin"].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access forbidden: insufficient permissions" });
    }
    const userId = req.user.userId || req.user.id || req.user.uid;
    const userRole = req.user.role;

    try {
      const result = await listMentorSlots(userId, userRole);
      if (result && result.status === 200 && Array.isArray(result.slots) && result.slots.length > 0) {
        return res.json(result.slots);
      }
    } catch (_) {}

    // Fallback for mock slots
    if (userRole === "student") {
      const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
      const sanitized = mockSlots.map((s) => {
        if (s.status === "Booked" && String(s.studentId) !== userStudentId) {
          const { student, studentId, ...rest } = s;
          return { ...rest, student: "Booked" };
        }
        return s;
      });
      return res.json(sanitized);
    }
    return res.json(mockSlots);
  } catch (error) {
    next(error);
  }
});

router.post("/", roleMiddleware("mentor", "admin"), async (req, res, next) => {
  try {
    const { time, duration, day, date } = req.body || {};
    if (!time || typeof time !== "string" || !time.trim()) {
      return res.status(400).json({ success: false, message: "Time is required" });
    }
    if (!day || typeof day !== "string" || !day.trim()) {
      return res.status(400).json({ success: false, message: "Day is required" });
    }

    const userId = req.user.userId || req.user.id || req.user.uid;
    if (date) {
      const result = await createMentorSlot(userId, req.body || {});
      if (result.status >= 400) return sendResult(res, result);
      return res.status(result.status).json(result.slot);
    }

    // Fallback mock slot creation
    const newSlot = {
      id: `slot-${Date.now()}`,
      time: time.trim(),
      duration: typeof duration === "string" && duration.trim() ? duration.trim() : "30 min",
      status: "Available",
      day: day.trim(),
      date: typeof date === "string" && date.trim() ? date.trim() : new Date().toISOString().split("T")[0],
      createdBy: req.user.id,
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

    if (slotId.startsWith("slot-") || mockBookings[slotId]) {
      const booking = mockBookings[slotId];
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found for this slot" });
      }
      if (req.user?.role === "student") {
        const slot = mockSlots.find((s) => s.id === slotId);
        const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
        if (!slot || String(slot.studentId) !== userStudentId) {
          return res.status(403).json({ success: false, message: "Access forbidden: you cannot view other students' booking details" });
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
    const { slotId } = req.body || {};
    const mockSlot = mockSlots.find((s) => String(s.id) === String(slotId));
    if (mockSlot) {
      if (mockSlot.status === "Booked") {
        return res.status(400).json({ success: false, message: "Slot is already booked" });
      }
      const targetStudentName = req.body.studentName || req.user?.name || "Student";
      const targetStudentId = req.body.studentId ? String(req.body.studentId) : String(req.user?.studentId ?? req.user?.id ?? "stud-1");
      mockSlot.status = "Booked";
      mockSlot.student = targetStudentName;
      mockSlot.studentId = targetStudentId;
      const bookingId = `booking-${Date.now()}`;
      mockBookings[mockSlot.id] = {
        bookingId,
        studentName: targetStudentName,
        email: req.body.email || `${targetStudentName.toLowerCase().replace(/[^a-z0-9]/g, ".")}@example.com`,
        status: "Confirmed",
        link: "meet.google.com/" + Math.random().toString(36).substring(2, 5) + "-" + Math.random().toString(36).substring(2, 6),
        notes: req.body.notes || `Session booked for ${targetStudentName}`,
        schedule: `${mockSlot.day}, ${mockSlot.date || "Upcoming"}`,
        time: mockSlot.time,
        duration: mockSlot.duration,
      };
      return res.status(201).json({
        success: true,
        message: "Booking confirmed successfully",
        slot: mockSlot,
        booking: mockBookings[mockSlot.id],
      });
    }

    const result = await createMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      req.body || {},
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

    const matchingSlotKey = Object.keys(mockBookings).find((k) => mockBookings[k]?.bookingId === bookingId);
    if (matchingSlotKey || bookingId.startsWith("booking-")) {
      if (!matchingSlotKey) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      if (req.user?.role === "student") {
        const slot = mockSlots.find((s) => s.id === matchingSlotKey);
        const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
        if (!slot || String(slot.studentId) !== userStudentId) {
          return res.status(403).json({ success: false, message: "Access forbidden: you cannot cancel other users' bookings" });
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
