
export const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const toLocalIsoDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
    const key = date.toLocaleDateString("en-US", { weekday: "short" });
    return {
      date: date.getDate(),
      iso: toLocalIsoDate(date),
      day: key,
      key,
      label: date.toLocaleDateString("en-US", { weekday: "long" }),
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

export const formatLongDate = (date) => {
  const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00`)
    : new Date(date);
  return parsedDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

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
      slot.time.trim().toUpperCase() === newSlot.time.trim().toUpperCase()
  );
