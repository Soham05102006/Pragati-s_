
export const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const defaultWeekStart = () => {
  const date = new Date();
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  date.setHours(0, 0, 0, 0);
  return date;
};

export const getWeekDays = (weekStart) =>
  Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    return {
      date,
      iso: date.toISOString().slice(0, 10),
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
    };
  });

export const formatWeekRange = (weekStart) => {
  const end = addDays(weekStart, 6);
  return `${weekStart.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })} - ${end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
};

export const formatLongDate = (date) =>
  new Date(date).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

export const slotStartDate = (slot) => {
  const date = new Date(`${slot.date}T00:00:00`);
  const match = String(slot.time).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);

  if (match) {
    let hours = Number(match[1]) % 12;
    if (match[3].toUpperCase() === "PM") hours += 12;
    date.setHours(hours, Number(match[2]), 0, 0);
  }

  return date;
};

export const findConflict = (slots, newSlot) =>
  slots.some(
    (slot) =>
      slot.id !== newSlot.id &&
      slot.date === newSlot.date &&
      slot.time === newSlot.time
  );
