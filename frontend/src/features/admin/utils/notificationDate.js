import { getAdminTimezone } from "./adminDateTime";

/**
 * Safely format notification timestamps into human-readable local date and 12-hour time.
 */
export const formatNotificationDateParts = (value) => {
  if (!value) return { date: "—", time: "" };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { date: "—", time: "" };

  const timeZone = getAdminTimezone();

  const date = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(d);

  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(d);

  return { date, time };
};

export const formatNotificationDateTime = (value) => {
  const { date, time } = formatNotificationDateParts(value);
  if (!time) return date;
  return `${date}, ${time}`;
};
