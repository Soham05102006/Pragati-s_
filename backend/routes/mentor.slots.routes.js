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
    const result = await listMentorSlots(
      req.user.userId || req.user.id || req.user.uid,
      req.user.role,
    );
    if (result.status >= 400) return sendResult(res, result);
    return res.json(result.slots);
  } catch (error) {
    next(error);
  }
});

router.post("/", roleMiddleware("mentor", "admin"), async (req, res, next) => {
  try {
    const result = await createMentorSlot(
      req.user.userId || req.user.id || req.user.uid,
      req.body || {},
    );
    if (result.status >= 400) return sendResult(res, result);
    return res.status(result.status).json(result.slot);
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:slotId", roleMiddleware("mentor", "admin", "student"), async (req, res, next) => {
  try {
    const result = await getMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      req.params.slotId,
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
    const result = await cancelMentorSlotBooking(
      req.user.userId || req.user.id || req.user.uid,
      req.params.bookingId,
      req.user.role,
    );
    return sendResult(res, result);
  } catch (error) {
    next(error);
  }
});

export default router;
