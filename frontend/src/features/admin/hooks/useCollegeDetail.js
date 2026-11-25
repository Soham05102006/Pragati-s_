import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { getCollegeById, getCollegeStats } from "../services/adminService";

function useCollegeDetail() {
    const { id } = useParams();
    const [college, setCollege] = useState(null);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchDetail = useCallback(async () => {
        if (!id) return;
        try {
            setLoading(true);
            setError(null);
            const data = await getCollegeById(id);
            if (data) {
                const normalized = {
                    ...data,
                    collegeId: data.id ?? data.collegeId,
                    id: data.id ?? data.collegeId,
                    name: data.name || "College",
                    email: data.email || "-",
                    location: data.location || "N/A",
                    studentStrength: data.student_strength ?? data.studentStrength ?? 0,
                    status: (data.status || "pending").toLowerCase(),
                    departments: Array.isArray(data.departments) ? data.departments : []
                };
                setCollege(normalized);
            }

            try {
                const statsData = await getCollegeStats(id);
                setStats(statsData);
            } catch {
                // optional stats
            }
        } catch (err) {
            console.error("Failed to fetch college detail:", err);
            setError(err?.message || "College not found");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchDetail();
    }, [fetchDetail]);

    return {
        college,
        stats,
        loading,
        error,
        refreshCollege: fetchDetail
    };
}

export default useCollegeDetail;
