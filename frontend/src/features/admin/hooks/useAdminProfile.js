import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../../../context/AuthContext";
import { getAdminProfile, updateAdminProfile } from "../services/adminService";

export const useAdminProfile = () => {
  const { user } = useAuth();
  const authEmail = user?.email || "";
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const normalizeProfile = useCallback((data) => {
    const timezone = data?.contactInfo?.timezone || data?.settings?.timezone || data?.preferences?.timezone || "Asia/Kolkata";
    const phone = data?.phone || data?.contactInfo?.phone || "";

    return {
      id: data?.id,
      adminId: data?.adminId || (data?.id ? `adm_${data.id}` : "adm_001"),
      fullName: data?.fullName || data?.name || data?.full_name || "Master System Admin",
      name: data?.name || data?.fullName || data?.full_name || "Master System Admin",
      email: data?.email || authEmail || "",
      avatarUrl: data?.avatarUrl || data?.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
      role: data?.role || "admin",
      department: data?.department || "Enterprise Administration",
      designation: data?.designation || "Super Administrator",
      permissions: data?.permissions || [
        "manage_colleges",
        "manage_companies",
        "manage_students",
        "manage_mentors",
        "manage_drives",
        "manage_assessments",
        "view_reports"
      ],
      verified: true,
      bio: data?.bio || "Chief System Administrator for Uptoskills Admin.",
      phone: phone,
      contactInfo: {
        phone: phone,
        timezone: timezone,
      },
      settings: data?.settings || {},
      preferences: data?.preferences || data?.settings || {},
      createdAt: data?.createdAt || data?.created_at,
      updatedAt: data?.updatedAt || data?.updated_at
    };
  }, [authEmail]);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const serverData = await getAdminProfile();
      const normalized = normalizeProfile(serverData);
      setProfile(normalized);
      setError("");

      // Secondary cache sync
      try {
        localStorage.setItem("user", JSON.stringify(normalized));
      } catch {}
    } catch (err) {
      console.warn("Failed to load admin profile from server, falling back to cache:", err.message);

      // Fallback to cache if server is offline or fails
      try {
        const stored = localStorage.getItem("user");
        if (stored) {
          setProfile(normalizeProfile(JSON.parse(stored)));
        } else {
          setError(err?.response?.data?.error || err.message || "Failed to load profile");
        }
      } catch {
        setError("Failed to load profile");
      }
    } finally {
      setLoading(false);
    }
  }, [normalizeProfile]);

  const saveProfile = async (updatedData) => {
    try {
      const serverResult = await updateAdminProfile(updatedData);
      const normalized = normalizeProfile(serverResult);
      setProfile(normalized);

      // Sync secondary cache after successful API write
      try {
        localStorage.setItem("user", JSON.stringify(normalized));
      } catch {}

      toast.success("Profile and settings updated successfully");
      return { success: true, profile: normalized };
    } catch (err) {
      console.error("Failed to save profile:", err);
      const errorMsg = err?.response?.data?.error || err?.response?.data?.message || err?.message || "Failed to update profile";
      toast.error(errorMsg);
      return { success: false, error: errorMsg };
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return {
    profile,
    loading,
    error,
    saveProfile,
    fetchProfile,
  };
};
