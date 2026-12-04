import { useState, useEffect, useCallback } from "react";
import { getColleges, getNeedsRecruitment, getCollegeRankings } from "../services/adminService";

function useCollegeManagement() {
    const [colleges, setColleges] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [department, setDepartment] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [debouncedSearch, setDebouncedSearch] = useState(search);
    const [needsRecruitment, setNeedsRecruitment] = useState([]);
    const [rankings, setRankings] = useState([]);

    const fetchColleges = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await getColleges({ limit: 1000 });
            const list = data?.colleges || (Array.isArray(data) ? data : []);
            const normalized = list.map((c) => ({
                ...c,
                collegeId: c.id ?? c.collegeId,
                id: c.id ?? c.collegeId, profileCode: c.profileCode || c.profile_code || c.collegeCode || "",
                name: c.name || "College",
                email: c.email || "-",
                location: c.location || "N/A",
                departments: Array.isArray(c.departments) ? c.departments : [],
                studentStrength: c.student_strength ?? c.studentStrength ?? 0,
                status: (c.status || "pending").toLowerCase()
            }));
            setColleges(normalized);
            return normalized;
        } catch (err) {
            console.error("Failed to fetch colleges:", err);
            setError(err?.message || "Failed to load colleges");
            return [];
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, status, department]);

    useEffect(() => {
        fetchColleges();
    }, [fetchColleges]);

    useEffect(() => {
        const fetchNeeds = async () => {
            try {
                const data = await getNeedsRecruitment();
                if (data?.colleges && Array.isArray(data.colleges)) {
                    setNeedsRecruitment(data.colleges);
                }
            } catch (err) {
                console.warn("Failed to fetch needs recruitment:", err?.message || err);
                setError(err?.message || "Failed to fetch needs recruitment");
            }
        };
        fetchNeeds();
    }, []);

    useEffect(() => {
        const fetchRank = async () => {
            try {
                const data = await getCollegeRankings();
                if (data?.rankings && Array.isArray(data.rankings)) {
                    setRankings(data.rankings);
                }
            } catch (err) {
                console.warn("Failed to fetch rankings:", err?.message || err);
                setError(err?.message || "Failed to fetch rankings");
            }
        };
        fetchRank();
    }, []);

    const filteredColleges = colleges.filter((college) => {
        const matchesSearch =
            debouncedSearch === "" ||
            (college.name || "").toLowerCase().includes(debouncedSearch.toLowerCase()) ||
            (college.profileCode || "").toLowerCase().includes(debouncedSearch.toLowerCase()) ||
            (college.email || "").toLowerCase().includes(debouncedSearch.toLowerCase()) ||
            (college.location || "").toLowerCase().includes(debouncedSearch.toLowerCase());

        const matchesStatus =
            status === "all" || (college.status || "").toLowerCase() === status.toLowerCase();

        const matchesDepartment =
            department === "" ||
            (college.departments || []).some((dept) =>
                dept.toLowerCase().includes(department.toLowerCase())
            );

        return matchesSearch && matchesStatus && matchesDepartment;
    });

    const itemsPerPage = Math.max(filteredColleges.length, 20);
    const lastIndex = currentPage * itemsPerPage;
    const firstIndex = lastIndex - itemsPerPage;
    const currentColleges = filteredColleges.slice(firstIndex, lastIndex);
    const totalPages = Math.max(1, Math.ceil(filteredColleges.length / itemsPerPage));

    return {
        colleges,
        filteredColleges,
        search,
        setSearch,
        status,
        setStatus,
        department,
        setDepartment,
        currentColleges,
        currentPage,
        setCurrentPage,
        totalPages,
        needsRecruitment,
        rankings,
        fetchColleges,
        loading,
        error
    };
}

export default useCollegeManagement;