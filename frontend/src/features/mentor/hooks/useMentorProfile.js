import { useState, useEffect } from "react";
import api from "../../../services/api";

const useMentorProfile = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/mentor/profile")
      .then((res) => {
        if (active) setProfile(res.data);
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || err?.message || "Failed to load mentor profile");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveProfile = async (updatedData) => {
    setError(null);
    try {
      const res = await api.put("/mentor/profile", {
        bio: updatedData.bio,
        avatarUrl: updatedData.avatarUrl,
        expertiseTags: updatedData.expertiseTags,
        availability: updatedData.availability,
      });
      setProfile((prev) => ({ ...(prev || {}), ...(res.data?.profile || updatedData) }));
      setIsEditing(false);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Failed to save profile";
      setError(msg);
      throw new Error(msg);
    }
  };

  return { profile, loading, error, isEditing, setIsEditing, saveProfile };
};

export default useMentorProfile;
