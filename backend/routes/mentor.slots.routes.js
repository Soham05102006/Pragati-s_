import express from "express";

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
router.get("/weekly", (req, res) => {
  res.json(slots);
});

// GET /api/v1/slots/bookings/:slotId
router.get("/bookings/:slotId", (req, res) => {
  const { slotId } = req.params;
  const booking = bookings[slotId] || {
    bookingId: `booking-${Date.now()}`,
    studentName: "Student",
    email: "student@example.com",
    status: "Confirmed",
    link: "meet.google.com/abc-defg-hij",
    notes: "Mentorship guidance session.",
    schedule: "Upcoming",
    time: "10:00 AM",
    duration: "30 min"
  };
  res.json(booking);
});

// POST /api/v1/slots/bookings/:bookingId/cancel
router.post("/bookings/:bookingId/cancel", (req, res) => {
  const { bookingId } = req.params;
  // Mark matching slot as Available
  slots = slots.map(s => {
    if (s.id === "slot-2" && bookingId === "booking-1") {
      return { ...s, status: "Available", student: undefined, studentId: undefined };
    }
    if (s.id === "slot-5" && bookingId === "booking-2") {
      return { ...s, status: "Available", student: undefined, studentId: undefined };
    }
    return s;
  });
  res.json({ success: true, message: "Booking cancelled successfully" });
});

// POST /api/v1/slots
router.post("/", (req, res) => {
  const newSlot = {
    id: `slot-${Date.now()}`,
    time: req.body.time || "10:00 AM",
    duration: req.body.duration || "30 min",
    status: "Available",
    day: req.body.day || "Mon",
    date: req.body.date || new Date().toISOString().split("T")[0],
    ...req.body
  };
  slots.push(newSlot);
  res.status(201).json(newSlot);
});

export default router;
