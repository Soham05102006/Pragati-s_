import { useEffect, useState } from "react";
import toast from "react-hot-toast";

export const useAdminProfile = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchProfile = () => {
        try {
            setLoading(true);
            const storedUserStr = localStorage.getItem("user");
            let user = storedUserStr ? JSON.parse(storedUserStr) : null;

            if (!user) {
                const token = localStorage.getItem("token");
                if (token) {
                    try {
                        const parts = token.split('.');
                        if (parts.length === 3) {
                            user = JSON.parse(atob(parts[1]));
                        }
                    } catch {}
                }
            }

            const profileData = {
                adminId: user?.id || user?.userId || "adm_001",
                fullName: user?.name || user?.fullName || "Master System Admin",
                email: user?.email || "admin@pragati.edu",
                avatarUrl: user?.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
                role: user?.role || "admin",
                permissions: [
                    "manage_colleges",
                    "manage_companies",
                    "manage_students",
                    "manage_mentors",
                    "manage_drives",
                    "manage_assessments",
                    "view_reports"
                ],
                verified: true,
                bio: user?.bio || "Chief System Administrator for Pragati Placement Ecosystem.",
                contactInfo: {
                    phone: user?.phone || "+91-9876543210",
                    timezone: "Asia/Kolkata",
                },
            };

            setProfile(profileData);
            setError("");
        } catch (err) {
            console.error("Error loading admin profile:", err);
            setError("Failed to load profile");
        } finally {
            setLoading(false);
        }
    };

    const saveProfile = async (updatedData) => {
        try {
            setProfile(updatedData);
            const storedUserStr = localStorage.getItem("user");
            const existing = storedUserStr ? JSON.parse(storedUserStr) : {};
            const updated = {
                ...existing,
                name: updatedData.fullName,
                email: updatedData.email,
                phone: updatedData.contactInfo?.phone,
                bio: updatedData.bio
            };
            localStorage.setItem("user", JSON.stringify(updated));
            toast.success("Profile updated successfully");
            return { success: true };
        } catch (err) {
            toast.error("Failed to update profile");
            return { success: false, error: err.message };
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    return {
        profile,
        loading,
        error,
        saveProfile,
        fetchProfile
    };
};
