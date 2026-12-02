const DEFAULT_ITEMS_PER_PAGE = 10;

/**
 * Reads the admin's saved "Table Rows Per Page" portal preference
 * (stored in the user profile's settings/preferences JSONB and mirrored
 * to localStorage.user by useAdminProfile). Falls back to 10.
 */
export const getPreferredItemsPerPage = () => {
  try {
    const stored = localStorage.getItem("user");
    if (!stored) return DEFAULT_ITEMS_PER_PAGE;
    const user = JSON.parse(stored);
    const raw =
      user?.settings?.itemsPerPage ?? user?.preferences?.itemsPerPage;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0
      ? value
      : DEFAULT_ITEMS_PER_PAGE;
  } catch {
    return DEFAULT_ITEMS_PER_PAGE;
  }
};

export default function useItemsPerPagePreference() {
  return getPreferredItemsPerPage();
}
