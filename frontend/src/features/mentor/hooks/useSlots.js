import { useState, useEffect, useMemo } from "react";
import { schedulingService } from "../services/schedulingService";
import {
  addDays, defaultWeekStart, findConflict, formatWeekRange,
  getWeekDays, slotStartDate,
} from "../utils/slotDates";

export default function useSlots() {
  const [allSlots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [viewMode, setViewMode] = useState("Calendar"); // 'Calendar' or 'Table'
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [bookingDetails, setBookingDetails] = useState(null);
  const [bookingDetailsLoading, setBookingDetailsLoading] = useState(false);
  const [bookingDetailsError, setBookingDetailsError] = useState(null);
  
  const [weekStart, setWeekStart] = useState(defaultWeekStart);
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const weekRange = useMemo(() => ({ label: formatWeekRange(weekStart) }), [weekStart]);

  // Only slots that fall inside the visible week (slots without a date are always shown)
  const slots = useMemo(() => {
    const isos = new Set(weekDays.map((d) => d.iso));
    return allSlots.filter((s) => !s.date || isos.has(s.date));
  }, [allSlots, weekDays]);

  const goPrevWeek = () => setWeekStart((w) => addDays(w, -7));
  const goNextWeek = () => setWeekStart((w) => addDays(w, 7));
  const goToday = () => setWeekStart(defaultWeekStart());

  const fetchSlots = async () => {
    try {
      setLoading(true);
      const data = await schedulingService.getWeeklySlots();
      setSlots(data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to load slots");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSlots();
  }, []);

  const fetchBookingDetails = async (slotId) => {
    if (!slotId) return;
    setSelectedSlotId(slotId);
    setBookingDetails(null);
    try {
      setBookingDetailsLoading(true);
      setBookingDetailsError(null);
      const details = await schedulingService.getBookingDetails(slotId);
      // Inject slot time/day info if needed
      const slot = allSlots.find(s => s.id === slotId);
      setBookingDetails({
        ...details,
        slotId,
        time: slot?.time || details.time,
        duration: slot?.duration || details.duration,
        day: slot?.day || "Mon"
      });
    } catch (err) {
      setBookingDetailsError(err.response?.data?.message || err.message || "Failed to load booking details");
    } finally {
      setBookingDetailsLoading(false);
    }
  };

  const cancelBooking = async (slotId, bookingId) => {
    try {
      await schedulingService.cancelBooking(bookingId, slotId);
      // Update local slots list to set slot back to Available
      setSlots((prevSlots) =>
        prevSlots.map((s) =>
          s.id === slotId
            ? { ...s, status: "Available", student: undefined, studentId: undefined }
            : s
        )
      );
      // Reset details and close drawer
      setBookingDetails(null);
      setSelectedSlotId(null);
      return { success: true };
    } catch (err) {
      console.error("Failed to cancel booking", err);
      return { success: false, error: err.message };
    }
  };

  const addSlot = async ({ day, time, duration }) => {
    const target = weekDays.find((d) => d.key === day);
    if (!target) return { success: false, error: "Invalid day" };
    const payload = { day, time, duration, date: target.iso };

    if (slotStartDate(payload) < new Date()) {
      return { success: false, error: "Can't create a slot in the past" };
    }
    const clash = findConflict(allSlots, payload);
    if (clash) {
      return { success: false, error: `Conflicts with the existing ${clash.time} (${clash.duration}) slot on ${day}` };
    }
    try {
      const newSlot = await schedulingService.addSlot(payload);
      setSlots((prev) => [...prev, newSlot]);
      return { success: true, slot: newSlot };
    } catch (err) {
      console.error("Failed to add slot", err);
      return { success: false, error: err.message };
    }
  };

  const bookSlot = async (bookingData) => {
    try {
      const res = await schedulingService.bookSlot(bookingData);
      if (res.success || res.slot) {
        setSlots((prevSlots) =>
          prevSlots.map((s) =>
            s.id === bookingData.slotId
              ? {
                  ...s,
                  status: "Booked",
                  student: bookingData.studentName,
                  studentId: bookingData.studentId,
                }
              : s
          )
        );
        return { success: true, data: res };
      }
      return { success: false, error: res.error || "Booking failed" };
    } catch (err) {
      console.error("Failed to book slot", err);
      return { success: false, error: err.message };
    }
  };

  const closeDrawer = () => {
    setSelectedSlotId(null);
    setBookingDetails(null);
    setBookingDetailsError(null);
  };

  return {
    slots,
    loading,
    error,
    refresh: fetchSlots,
    viewMode,
    setViewMode,
    selectedSlotId,
    bookingDetails,
    bookingDetailsLoading,
    bookingDetailsError,
    weekRange,
    weekDays,
    goPrevWeek,
    goNextWeek,
    goToday,
    fetchBookingDetails,
    cancelBooking,
    addSlot,
    bookSlot,
    closeDrawer,
  };
}
