import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

let slots = [
  { id: "slot-1", time: "10:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-2", time: "10:30 AM", duration: "30 min", status: "Booked", day: "Mon", student: "Rahul Sharma", studentId: "stud-1", date: "2026-10-19" },
  { id: "slot-3", time: "11:00 AM", duration: "30 min", status: "Available", day: "Mon", date: "2026-10-19" },
  { id: "slot-4", time: "02:00 PM", duration: "60 min", status: "Available", day: "Wed", date: "2026-10-21" },
  { id: "slot-5", time: "04:00 PM", duration: "30 min", status: "Booked", day: "Thu", student: "Priya Patel", studentId: "stud-2", date: "2026-10-22" }
];

const bookings = {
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

// GET /api/v1/slots/weekly
router.get("/weekly", authMiddleware, (req, res) => {
  if (req.user?.role === "student") {
    const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
    const sanitized = slots.map(s => {
      if (s.status === "Booked" && String(s.studentId) !== userStudentId) {
        const { student, studentId, ...rest } = s;
        return { ...rest, student: "Booked" };
      }
      return s;
    });
    return res.json(sanitized);
  }
  res.json(slots);
});

// GET /api/v1/slots/bookings/:slotId
router.get("/bookings/:slotId", authMiddleware, roleMiddleware("mentor", "admin", "student"), (req, res) => {
  const { slotId } = req.params;
  if (!slotId || typeof slotId !== "string" || !slotId.trim()) {
    return res.status(400).json({ success: false, message: "Valid slotId is required" });
  }

  const booking = bookings[slotId];
  if (!booking) {
    return res.status(404).json({ success: false, message: "Booking not found for this slot" });
  }

  if (req.user?.role === "student") {
    const slot = slots.find(s => s.id === slotId);
    const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
    if (!slot || String(slot.studentId) !== userStudentId) {
      return res.status(403).json({ success: false, message: "Access forbidden: you cannot view other students' booking details" });
    }
  }

  res.json(booking);
});

// POST /api/v1/slots/bookings/:bookingId/cancel
router.post("/bookings/:bookingId/cancel", authMiddleware, roleMiddleware("mentor", "admin", "student"), (req, res) => {
  const { bookingId } = req.params;
  if (!bookingId || typeof bookingId !== "string" || !bookingId.trim()) {
    return res.status(400).json({ success: false, message: "Valid bookingId is required" });
  }

  const matchingSlotKey = Object.keys(bookings).find(slotKey => bookings[slotKey]?.bookingId === bookingId);
  if (!matchingSlotKey) {
    return res.status(404).json({ success: false, message: "Booking not found" });
  }

  if (req.user?.role === "student") {
    const slot = slots.find(s => s.id === matchingSlotKey);
    const userStudentId = String(req.user.studentId ?? req.user.id ?? "");
    if (!slot || String(slot.studentId) !== userStudentId) {
      return res.status(403).json({ success: false, message: "Access forbidden: you cannot cancel other users' bookings" });
    }
  }

  slots = slots.map(s => {
    if (s.id === matchingSlotKey) {
      const { student, studentId, ...rest } = s;
      return { ...rest, status: "Available" };
    }
    return s;
  });
  delete bookings[matchingSlotKey];

  res.json({ success: true, message: "Booking cancelled successfully" });
});

// POST /api/v1/slots/bookings
router.post("/bookings", authMiddleware, roleMiddleware("mentor", "admin", "student"), (req, res) => {
  const { slotId, studentId, studentName, notes, email } = req.body || {};
  const normalizedSlotId = slotId !== undefined && slotId !== null ? String(slotId).trim() : "";
  if (!normalizedSlotId) {
    return res.status(400).json({ success: false, message: "Valid slotId is required" });
  }

  const slot = slots.find((s) => String(s.id) === normalizedSlotId);
  if (!slot) {
    return res.status(404).json({ success: false, message: "Slot not found" });
  }
  if (slot.status === "Booked") {
    return res.status(400).json({ success: false, message: "Slot is already booked" });
  }

  const targetStudentName = studentName && typeof studentName === "string" && studentName.trim()
    ? studentName.trim()
    : (req.user?.name || "Student");
  const targetStudentId = studentId ? String(studentId) : String(req.user?.studentId ?? req.user?.id ?? "stud-1");

  slot.status = "Booked";
  slot.student = targetStudentName;
  slot.studentId = targetStudentId;

  const bookingId = `booking-${Date.now()}`;
  bookings[slot.id] = {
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
    booking: bookings[slot.id],
  });
});

// POST /api/v1/slots
router.post("/", authMiddleware, roleMiddleware("mentor", "admin"), (req, res) => {
  const { time, duration, day, date } = req.body || {};
  if (!time || typeof time !== "string" || !time.trim()) {
    return res.status(400).json({ success: false, message: "Time is required" });
  }
  if (!day || typeof day !== "string" || !day.trim()) {
    return res.status(400).json({ success: false, message: "Day is required" });
  }

  const newSlot = {
    id: `slot-${Date.now()}`,
    time: time.trim(),
    duration: typeof duration === "string" && duration.trim() ? duration.trim() : "30 min",
    status: "Available",
    day: day.trim(),
    date: typeof date === "string" && date.trim() ? date.trim() : new Date().toISOString().split("T")[0],
    createdBy: req.user.id,
  };

  slots.push(newSlot);
  res.status(201).json(newSlot);
});

export default router;
