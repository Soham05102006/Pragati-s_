/**
 * Returns the admin's saved portal timezone (Settings → Default Timezone),
 * mirrored into localStorage.user by useAdminProfile. Returns undefined when
 * unset so Intl falls back to the browser's local timezone.
 */
export const getAdminTimezone = () => {
  try {
    const stored = localStorage.getItem("user");
    if (!stored) return undefined;
    const user = JSON.parse(stored);
    const tz =
      user?.contactInfo?.timezone ||
      user?.settings?.timezone ||
      user?.preferences?.timezone;
    return typeof tz === "string" && tz.trim() ? tz.trim() : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Format a date/time in the admin's saved timezone.
 * Pass Intl.DateTimeFormat options via `options`.
 */
export const formatAdminDateTime = (value, options = {}) => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...options,
    timeZone: getAdminTimezone(),
  }).format(d);
};
