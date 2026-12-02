import { useEffect, useState, useCallback } from "react";
import api from "../../../services/api";

export const useCompanyProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/v1/company/profile");
      const raw = res.data?.data;
      if (!raw || typeof raw !== "object") {
        setProfile(null);
        return;
      }
      setProfile({
        ...raw,
        fullName: raw.fullName || raw.name || "",
        avatarUrl: raw.avatarUrl || raw.logo_url || "",
        role: "company",
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load profile");
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const saveProfile = async (updatedData) => {
    try {
      const payload = {
        ...updatedData,
        name: updatedData.name || updatedData.fullName,
      };
      const res = await api.put("/v1/company/profile", payload);
      const raw = res.data?.data || payload;
      setProfile({
        ...raw,
        fullName: raw.fullName || raw.name || "",
        avatarUrl: raw.avatarUrl || raw.logo_url || "",
        role: "company",
      });
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err?.response?.data?.message || err?.message || "Failed to update profile",
      };
    }
  };

  return {
    profile,
    loading,
    error,
    saveProfile,
    refreshProfile: fetchProfile,
  };
};
