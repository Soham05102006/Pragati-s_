import api from "../../../services/api";

export const schedulingService = {
  getWeeklySlots: async () => {
    const response = await api.get("/v1/slots/weekly");
    const slots = Array.isArray(response.data) ? response.data : response.data?.slots;
    if (!Array.isArray(slots)) throw new Error("The slots API returned an invalid response");
    return slots;
  },

  getBookingDetails: async (slotId) => {
    const response = await api.get(`/v1/slots/bookings/${slotId}`);
    const booking = response.data?.booking || response.data;
    if (!booking) throw new Error("The booking API returned an invalid response");
    return booking;
  },

  cancelBooking: async (bookingId) => {
    const response = await api.post(`/v1/slots/bookings/${bookingId}/cancel`);
    return response.data;
  },

  addSlot: async (slotData) => {
    try {
      const response = await api.post("/v1/slots", slotData);
      const slot = response.data?.slot || response.data;
      if (!slot) throw new Error("The slots API returned an invalid response");
      return slot;
    } catch (error) {
      throw new Error(error.response?.data?.message || error.message || "Failed to create slot", {
        cause: error,
      });
    }
  },

  bookSlot: async (bookingData) => {
    try {
      const response = await api.post("/v1/slots/bookings", bookingData);
      return response.data;
    } catch (error) {
      return { success: false, error: error.response?.data?.message || error.message || "Failed to book slot" };
    }
  },
};
