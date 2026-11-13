import { useState, useEffect } from "react";
import { getStudents } from "../services/adminService";

const mockStudents = [
  {
    id: "stu_001",
    name: "Vedant Bende",
    email: "vedant@college.edu",
    college: { name: "IIT Bombay" },
    gpa: 8.9,
    status: "Verified",
  },
  {
    id: "stu_002",
    name: "Ankit Arora",
    email: "ankit@bits.edu",
    college: { name: "BITS Pilani" },
    gpa: 7.5,
    status: "Pending",
  },
  {
    id: "stu_003",
    name: "Mukesh Chandra",
    email: "mukesh@ranchi.edu",
    college: { name: "Ranchi University" },
    gpa: 6.2,
    status: "Blocked",
  },
];

const useStudentManagement = () => {
    const [students, setStudents] = useState([]);

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [statusFilter, setStatusFilter] = useState("");
    
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let isMounted = true;
        const fetchStudents = async () => {
            try {
                setLoading(true);
                const data = await getStudents({ limit: 100 });
                const list = data?.students || (Array.isArray(data) ? data : []);
                if (isMounted && Array.isArray(list) && list.length > 0) {
                    const formatted = list.map((s) => ({
                        id: s.id,
                        name: s.name || s.full_name || "Student",
                        email: s.email || "-",
                        college: s.college?.name ? s.college : { name: s.college || s.college_name || "-" },
                        gpa: s.cgpa || s.gpa || "-",
                        status: s.status ? s.status.charAt(0).toUpperCase() + s.status.slice(1).toLowerCase() : "Pending",
                    }));
                    setStudents(formatted);
                }
            } catch (err) {
                console.warn("Using mock student data:", err?.message);
                setError(err?.message || "Failed to load students");
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchStudents();
        return () => { isMounted = false; };
    }, []);

    // 300ms debounce
    useEffect(() => {
        const timer = setTimeout(() => {
        setDebouncedSearch(search);
        }, 300);

        return () => clearTimeout(timer);
    }, [search]);

    const handleStatusChange = (studentId, newStatus) => {
        setStudents((prev) =>
            prev.map((s) =>
                s.id === studentId ? { ...s, status: newStatus } : s
            )
        );
    };

    const filteredStudents = students.filter((student) => {
        const matchesSearch =
        (student.name || "")
            .toLowerCase()
            .includes(debouncedSearch.toLowerCase()) ||
        (student.email || "")
            .toLowerCase()
            .includes(debouncedSearch.toLowerCase());

        const matchesStatus =
        !statusFilter || (student.status || "").toLowerCase() === statusFilter.toLowerCase();

        return matchesSearch && matchesStatus;
    });

    const [currentPage, setCurrentPage] = useState(1);
    const studentsPerPage = 10;

    const indexOfLastStudent = currentPage * studentsPerPage;
    const indexOfFirstStudent = indexOfLastStudent - studentsPerPage;

    const paginatedStudents = filteredStudents.slice(
    indexOfFirstStudent,
    indexOfLastStudent
    );

    return {
        students: paginatedStudents,
        search,
        setSearch,
        statusFilter,
        setStatusFilter,
        currentPage,
        setCurrentPage,
        filteredStudents,
        totalPages: Math.ceil(
            filteredStudents.length / studentsPerPage
        ) || 1,
        handleStatusChange,
        loading,
        error,
    };
};

export default useStudentManagement;