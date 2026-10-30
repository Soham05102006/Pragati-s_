import api from "../../../services/api";
import { defaultWeekStart, getWeekDays, formatLongDate } from "../utils/slotDates";

const SLOTS_KEY = "mentor_slots_v2";
const BOOKINGS_KEY = "mentor_slot_bookings_v2";

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// Demo data for the current week, created once (used only when backend is unreachable)
const seedSlots = () => {
  const d = getWeekDays(defaultWeekStart());
  return [
    { id: "slot-1", time: "10:00 AM", duration: "30 min", status: "Available", day: "Mon", date: d[0].iso },
    { id: "slot-2", time: "10:30 AM", duration: "30 min", status: "Booked", day: "Mon", date: d[0].iso, student: "John Doe", studentId: "stud-1" },
    { id: "slot-3", time: "11:00 AM", duration: "30 min", status: "Available", day: "Mon", date: d[0].iso },
    { id: "slot-4", time: "02:00 PM", duration: "60 min", status: "Available", day: "Wed", date: d[2].iso },
    { id: "slot-5", time: "04:00 PM", duration: "30 min", status: "Booked", day: "Thu", date: d[3].iso, student: "Jane Smith", studentId: "stud-2" },
  ];
};

const localSlots = () => {
  const s = read(SLOTS_KEY, null);
  if (s) return s;
  const seeded = seedSlots();
  write(SLOTS_KEY, seeded);
  return seeded;
};

export const schedulingService = {
  getWeeklySlots: async () => {
    try {
      const response = await api.get("/v1/slots/weekly");
      return Array.isArray(response.data) ? response.data : response.data?.data ?? [];
    } catch (error) {
      console.warn("API getWeeklySlots failed, using browser-saved slots:", error.message);
      return localSlots();
    }
  },

  getBookingDetails: async (slotId) => {
    try {
      const response = await api.get(`/v1/slots/bookings/${slotId}`);
      return response.data;
    } catch (error) {
      console.warn("API getBookingDetails failed, using local data:", error.message);
      const slot = localSlots().find((s) => s.id === slotId);
      const saved = read(BOOKINGS_KEY, {})[slotId];
      return {
        bookingId: saved?.bookingId || `booking-${slotId}`,
        studentName: saved?.studentName || slot?.student || "Unknown Student",
        email: saved?.email || "student@example.com",
        status: "Confirmed",
        link: saved?.link || "meet.google.com/mock-link",
        notes: saved?.notes || "No notes provided.",
        schedule: slot?.date ? formatLongDate(slot.date) : "Unknown Date",
        time: slot?.time || "Unknown Time",
        duration: slot?.duration || "30 min",
      };
    }
  },

  cancelBooking: async (bookingId, slotId) => {
    try {
      const response = await api.post(`/v1/slots/bookings/${bookingId}/cancel`);
      return response.data;
    } catch (error) {
      console.warn("API cancelBooking failed, updating locally:", error.message);
      write(SLOTS_KEY, localSlots().map((s) =>
        s.id === slotId ? { ...s, status: "Available", student: undefined, studentId: undefined } : s
      ));
      const b = read(BOOKINGS_KEY, {});
      delete b[slotId];
      write(BOOKINGS_KEY, b);
      return { success: true };
    }
  },

  addSlot: async (slotData) => {
    try {
      const response = await api.post("/v1/slots", slotData);
      return response.data;
    } catch (error) {
      if (error.response) throw new Error(error.response.data?.message || "Server rejected the slot");
      console.warn("API addSlot failed, saving locally:", error.message);
      const slot = { id: `slot-${Date.now()}`, ...slotData, status: "Available" };
      write(SLOTS_KEY, [...localSlots(), slot]);
      return slot;
    }
  },

  bookSlot: async (bookingData) => {
    try {
      const response = await api.post("/v1/slots/bookings", bookingData);
      return response.data;
    } catch (error) {
      if (error.response) {
        return { success: false, error: error.response.data?.message || "Failed to book slot" };
      }
      console.warn("API bookSlot failed, saving locally:", error.message);
      write(SLOTS_KEY, localSlots().map((s) =>
        s.id === bookingData.slotId
          ? { ...s, status: "Booked", student: bookingData.studentName, studentId: bookingData.studentId }
          : s
      ));
      const b = read(BOOKINGS_KEY, {});
      b[bookingData.slotId] = {
        bookingId: `booking-${Date.now()}`,
        studentName: bookingData.studentName,
        notes: bookingData.notes,
      };
      write(BOOKINGS_KEY, b);
      return { success: true };
    }
  },
};
