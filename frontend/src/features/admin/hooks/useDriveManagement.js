import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  getDrives,
  createDrive,
  freezeDrive as apiFreezeDrive,
  unfreezeDrive as apiUnfreezeDrive
} from "../services/adminService";
import { getPreferredItemsPerPage } from "./useItemsPerPagePreference";

export default function useDriveManagement() {
  const [drives, setDrives] = useState([]);

  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("all");
  const [status, setStatus] = useState("all");
  const [stage, setStage] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = getPreferredItemsPerPage();

  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState("");

  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Live Data Fetching
  const fetchDrives = async () => {
    try {
      setLoading(true);
      setError("");
      const response = await getDrives();
      // The API returns { drives: [...], total: ... }
      if (response && Array.isArray(response.drives)) {
        setDrives(response.drives);
      } else if (Array.isArray(response)) {
        setDrives(response);
      } else {
        setDrives([]);
      }
    } catch (err) {
      console.error("fetchDrives error:", err);
      setError("Unable to fetch drives");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDrives();
  }, []);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  // Filter Drives
  const filteredDrives = drives.filter((drive) => {
    const titleMatch = drive.title || "";
    const companyName = drive.company?.name || "";
    const matchSearch =
      !debouncedSearch.trim() ||
      titleMatch.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      companyName.toLowerCase().includes(debouncedSearch.toLowerCase());

    const matchCompany =
      company === "all" || companyName === company;

    const normalizedFilterStatus = String(status || "all").toLowerCase();
    const driveStatus = String(drive.status || "").toLowerCase();
    const isDriveFrozen =
      drive.frozen === true ||
      drive.frozen === "true" ||
      driveStatus === "frozen";
    const matchStatus =
      normalizedFilterStatus === "all" ||
      (normalizedFilterStatus === "frozen"
        ? isDriveFrozen
        : normalizedFilterStatus === "active"
          ? driveStatus === "active" && !isDriveFrozen
          : driveStatus === normalizedFilterStatus);

    const normalizedFilterStage = String(stage || "all").toLowerCase();
    const matchStage =
      normalizedFilterStage === "all" ||
      String(drive.currentStage || "").toLowerCase() === normalizedFilterStage;

    return (
      matchSearch &&
      matchCompany &&
      matchStatus &&
      matchStage
    );
  });

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredDrives.length / itemsPerPage)
  );

  const safePage = currentPage > totalPages ? 1 : currentPage;

  const currentDrives = filteredDrives.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  // Add Drive
  const addDrive = async (newDriveData) => {
    try {
      setLoading(true);
      setError("");

      const rawCompanyId =
        typeof newDriveData.company === "object"
          ? newDriveData.company?.id
          : newDriveData.company;

      const backendPayload = {
        title: newDriveData.title,
        companyId: Number(rawCompanyId),
        criteria: {
          minGpa: parseFloat(newDriveData.minGPA) || 0.0,
          requiredSkills: newDriveData.requiredSkills
            ? newDriveData.requiredSkills.split(",").map((s) => s.trim())
            : [],
          maxOpenings: parseInt(newDriveData.maxOpenings, 10) || 1,
        },
        applicationDeadline: newDriveData.deadline || null,
      };

      await createDrive(backendPayload);
      await fetchDrives();
      setShowModal(false);
    } catch (err) {
      console.error("addDrive error:", err);
      setError("Unable to create drive");
    } finally {
      setLoading(false);
    }
  };

  // Drive deletion is unsupported on admin routes; notify honestly rather than mutating local state only
  const deleteDrive = () => {
    const msg = "Direct drive deletion is not supported; use Freeze instead.";
    setError(msg);
    toast.error(msg);
  };

  // Freeze Drive
  const freezeDrive = async (id) => {
    try {
      setError("");
      setActionLoadingId(id);
      const plainId = String(id).replace("drive_", "");
      await apiFreezeDrive(plainId);
      toast.success("Drive frozen successfully");
      await fetchDrives();
    } catch (err) {
      console.error("freezeDrive error:", err);
      const msg = err?.response?.data?.error || err?.response?.data?.message || "Unable to freeze drive";
      setError(msg);
      toast.error(msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Unfreeze Drive
  const unfreezeDrive = async (id) => {
    try {
      setError("");
      setActionLoadingId(id);
      const plainId = String(id).replace("drive_", "");
      await apiUnfreezeDrive(plainId);
      toast.success("Drive unfrozen successfully");
      await fetchDrives();
    } catch (err) {
      console.error("unfreezeDrive error:", err);
      const msg = err?.response?.data?.error || err?.response?.data?.message || "Unable to unfreeze drive";
      setError(msg);
      toast.error(msg);
    } finally {
      setActionLoadingId(null);
    }
  };

  useEffect(() => {
  fetchDrives();
  }, []);

  return {
    search,
    setSearch,

    company,
    setCompany,

    status,
    setStatus,

    stage,
    setStage,

    currentPage: safePage,
    setCurrentPage,

    totalPages,

    drives,
    filteredDrives,
    currentDrives,

    showModal,
    setShowModal,

    addDrive,

    loading,
    actionLoadingId,
    error,

    deleteDrive,
    freezeDrive,
    unfreezeDrive,

    fetchDrives,
  };
}