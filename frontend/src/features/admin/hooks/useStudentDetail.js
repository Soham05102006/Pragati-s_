import { useEffect, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import { getStudentById, getStudentProgress } from "../services/adminService";

const useStudentDetail = () => {
    const { id } = useParams();
    const [student, setStudent] = useState(null);
    const [drives, setDrives] = useState([]);
    const [progress, setProgress] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchStudentDetail = useCallback(async () => {
        if (!id) return;
        try {
            setLoading(true);
            setError("");

            const studentData = await getStudentById(id);
            if (studentData) {
                const s = studentData.student || studentData;
                setStudent({
                    ...s,
                    id: s.id,
                    name: s.full_name || s.name || "Student",
                    email: s.email || "-",
                    college: s.college_name || s.college || "-",
                    gpa: s.cgpa || s.gpa || "-",
                    status: s.status ? s.status.charAt(0).toUpperCase() + s.status.slice(1).toLowerCase() : "Pending",
                    phone: s.phone || "-",
                    skills: Array.isArray(s.skills) ? s.skills : [],
                    degree: s.degree || "B.Tech",
                    department: s.department || s.branch || "-",
                    graduationYear: s.graduation_year || s.passout_year || "2026",
                    verified: s.status === 'verified' || s.is_verified || false
                });
            }

            try {
                const progressData = await getStudentProgress(id);
                if (progressData) {
                    setProgress(progressData.progress || progressData);
                    setDrives(progressData.progress?.drives || progressData.drives || []);
                }
            } catch {
                // optional progress data
            }

        } catch (err) {
            console.error("Failed to fetch student detail:", err);
            setError(err?.message || "Failed to load student details");
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        fetchStudentDetail();
    }, [fetchStudentDetail]);

    return {
        student,
        drives,
        progress,
        loading,
        error,
        refetch: fetchStudentDetail,
    };
};

export default useStudentDetail;
