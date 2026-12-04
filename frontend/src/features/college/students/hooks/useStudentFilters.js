import { useState, useMemo } from "react"

const useStudentFilters = (students) => {
  const [search, setSearch] = useState("")
  const [department, setDepartment] = useState("All")
  const [course, setCourse] = useState("All")
  const [batch, setBatch] = useState("All")
  const [semester, setSemester] = useState("All")
  const [placementStatus, setPlacementStatus] = useState("All")
  const [registrationStatus, setRegistrationStatus] = useState("All")

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const q = search.toLowerCase()
      const matchSearch =
        !search ||
        String(s.name ?? "").toLowerCase().includes(q) ||
        String(s.studentCode ?? "").toLowerCase().includes(q) ||
        String(s.enrollmentNo ?? "").toLowerCase().includes(q) ||
        String(s.department ?? "").toLowerCase().includes(q) ||
        String(s.email ?? "").toLowerCase().includes(q)

      const matchDept = department === "All" || s.department === department
      const matchCourse = course === "All" || s.course === course
      const matchBatch = batch === "All" || s.batch === batch
      const matchSemester = semester === "All" || String(s.semester) === semester
      const matchStatus = placementStatus === "All" || s.placementStatus === placementStatus
      const matchReg = registrationStatus === "All" || (s.registrationStatus || "Not Registered") === registrationStatus

      return matchSearch && matchDept && matchCourse && matchBatch && matchSemester && matchStatus && matchReg
    })
  }, [students, search, department, course, batch, semester, placementStatus, registrationStatus])

  const resetFilters = () => {
    setSearch("")
    setDepartment("All")
    setCourse("All")
    setBatch("All")
    setSemester("All")
    setPlacementStatus("All")
    setRegistrationStatus("All")
  }

  return {
    search, setSearch,
    department, setDepartment,
    course, setCourse,
    batch, setBatch,
    semester, setSemester,
    placementStatus, setPlacementStatus,
    registrationStatus, setRegistrationStatus,
    filteredStudents,
    resetFilters,
  }
}

export default useStudentFilters
