import { getNotifications } from '../services/adminService';
import { useEffect, useMemo, useState } from "react";

/*
|--------------------------------------------------------------------------
| Mock Notification Data
|--------------------------------------------------------------------------
*/

const mockNotifications = [
  {
    id: "notif_501",
    subject: "MERN Drive Now Open",
    recipientGroup: "Students",
    channels: ["Email", "In-App"],
    recipientCount: 1432,
    status: "Sent",
    sentAt: "2026-07-10 10:30 AM",
    message:
      "Registration for the MERN Recruitment Drive has started.",
    deliveryStats: {
      emailDelivered: 1410,
      emailFailed: 22,
      inAppDelivered: 1432,
    },
  },
  {
    id: "notif_502",
    subject: "Campus Placement Registration",
    recipientGroup: "Colleges",
    channels: ["Email"],
    recipientCount: 124,
    status: "Scheduled",
    sentAt: "2026-07-15 09:00 AM",
    message:
      "Placement registration opens from next Monday.",
    deliveryStats: {
      emailDelivered: 0,
      emailFailed: 0,
      inAppDelivered: 0,
    },
  },
  {
    id: "notif_503",
    subject: "Interview Schedule",
    recipientGroup: "Companies",
    channels: ["In-App"],
    recipientCount: 36,
    status: "Draft",
    sentAt: "-",
    message:
      "Interview schedule will be announced shortly.",
    deliveryStats: {
      emailDelivered: 0,
      emailFailed: 0,
      inAppDelivered: 0,
    },
  },
];

export default function useNotifications() {
  /*
  |--------------------------------------------------------------------------
  | States
  |--------------------------------------------------------------------------
  */

  const [notifications, setNotifications] = useState([]);
  const [counts, setCounts] = useState({ inbox: 0, sent: 0, scheduled: 0, templates: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] = useState("Inbox");

  const [selectedNotification, setSelectedNotification] =
    useState(null);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [search, setSearch] = useState("");

  /*
  |--------------------------------------------------------------------------
  | Sorting
  |--------------------------------------------------------------------------
  */

  const [sortField, setSortField] = useState("sentAt");
  const [sortOrder, setSortOrder] = useState("desc");

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  const ITEMS_PER_PAGE = 5;

  const [currentPage, setCurrentPage] = useState(1);

  /*
  |--------------------------------------------------------------------------
  | Load Notifications
  |--------------------------------------------------------------------------
  */

    const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getNotifications({
        tab: activeTab.toLowerCase(),
        search: search.trim() || undefined,
        limit: 50,
      });
      const list = response?.notifications || (Array.isArray(response) ? response : []);
      if (response?.counts) {
        setCounts(response.counts);
      }
      const normalized = list.map((n) => ({
        id: String(n.id),
        subject: n.subject || n.title || "Notification",
        recipientGroup: n.recipientGroup || n.recipient_group || n.recipient_role || "All",
        sender: n.sender_name || n.senderName || n.sender || null,
        senderEmail: n.sender_email || n.senderEmail || null,
        channels: Array.isArray(n.channels) ? n.channels : ["In-App"],
        recipientCount: n.recipientCount ?? n.recipient_count ?? 1,
        status: (n.status || "Sent").charAt(0).toUpperCase() + (n.status || "Sent").slice(1).toLowerCase(),
        sentAt: n.sent_at || n.sentAt || n.created_at || "Recent",
        scheduledAt: n.scheduledAt || n.scheduled_at || null,
        message: n.message || n.body || n.content || "",
        deliveryStats: n.deliveryStats || {
          emailDelivered: n.recipient_count || 0,
          emailFailed: 0,
          inAppDelivered: n.recipient_count || 0
        }
      }));
      setNotifications(normalized);
    } catch (err) {
      console.error("Failed to load notifications:", err);
      setError("Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    fetchNotifications();
  }, [activeTab, search]);

  /*
  |--------------------------------------------------------------------------
  | Search
  |--------------------------------------------------------------------------
  */

  const filteredNotifications = useMemo(() => {
    let filtered = [...notifications];

    if (search.trim()) {
      const term = search.toLowerCase();
      filtered = filtered.filter((notification) =>
        (notification.subject || "").toLowerCase().includes(term) ||
        (notification.message || "").toLowerCase().includes(term)
      );
    }

    return filtered;
  }, [notifications, search]);

  /*
  |--------------------------------------------------------------------------
  | Sorting
  |--------------------------------------------------------------------------
  */

  const sortedNotifications = useMemo(() => {
    const sorted = [...filteredNotifications];

    sorted.sort((a, b) => {
      if (sortField === "subject") {
        return sortOrder === "asc"
          ? a.subject.localeCompare(b.subject)
          : b.subject.localeCompare(a.subject);
      }

      if (sortField === "status") {
        return sortOrder === "asc"
          ? a.status.localeCompare(b.status)
          : b.status.localeCompare(a.status);
      }

      if (sortField === "recipientCount") {
        return sortOrder === "asc"
          ? a.recipientCount - b.recipientCount
          : b.recipientCount - a.recipientCount;
      }

      const dateA = new Date(a.sentAt || a.scheduledAt).getTime() || 0;
      const dateB = new Date(b.sentAt || b.scheduledAt).getTime() || 0;
      return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
    });

    return sorted;
  }, [filteredNotifications, sortField, sortOrder]);

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  const totalPages = Math.ceil(
    sortedNotifications.length / ITEMS_PER_PAGE
  );

  const paginatedNotifications = sortedNotifications.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  /*
  |--------------------------------------------------------------------------
  | Sorting Action
  |--------------------------------------------------------------------------
  */

  const handleSort = (field) => {
    if (field === sortField) {
      setSortOrder((prev) =>
        prev === "asc" ? "desc" : "asc"
      );
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Pagination Actions
  |--------------------------------------------------------------------------
  */

  const nextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const previousPage = () => {
    if (currentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Drawer
  |--------------------------------------------------------------------------
  */

  const openNotification = (notification) => {
    setSelectedNotification(notification);
    setIsDrawerOpen(true);
  };

  const closeNotification = () => {
    setSelectedNotification(null);
    setIsDrawerOpen(false);
  };

  /*
  |--------------------------------------------------------------------------
  | Return
  |--------------------------------------------------------------------------
  */

  return {
    notifications: sortedNotifications,
    counts,
    refresh: fetchNotifications,

    loading,
    error,

    activeTab,
    setActiveTab,

    search,
    setSearch,

    selectedNotification,

    isDrawerOpen,

    openNotification,
    closeNotification,

    currentPage,
    totalPages,
    nextPage,
    previousPage,

    sortField,
    sortOrder,
    handleSort,
  };
}