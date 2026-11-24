import { useState, useEffect, useCallback } from "react"
import {
  getStudents,
  createStudent,
  updateStudent,
  deleteStudent,
} from "../services/studentService"

const useStudentData = () => {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

 const fetchStudents = useCallback(async () => {
  setLoading(true)
  setError(null)

  try {
    const res = await getStudents()

    if (res.success) {
      setStudents(res.data)
    } else {
      setStudents([])
      setError(res.message || "Failed to load students")
    }
  } catch (err) {
    setStudents([])
    setError(err.message || "Something went wrong")
  } finally {
    setLoading(false)
  }
}, [])

  useEffect(() => {
    fetchStudents()
  }, [fetchStudents])

  const addStudent = async (data) => {
    try {
      const res = await createStudent(data)
      if (res.success) setStudents((prev) => [...prev, res.data])
      return res
    } catch (err) {
      const serverErrors = err.response?.data?.errors
      const serverMessage = err.response?.data?.message || err.message
      if (serverErrors?.length) {
        console.error("Student creation validation errors:", serverErrors)
      }
      console.error("Add student failed:", serverMessage)
      return {
        success: false,
        message: serverMessage,
        errors: serverErrors,
        conflictField: err.response?.data?.conflictField,
      }
    }
  }

  const editStudent = async (id, data) => {
    try {
      const res = await updateStudent(id, data)
      if (res.success) {
        const updatedId = res.data?.id ?? id
        setStudents((prev) =>
          prev.map((s) => (String(s.id) === String(updatedId) ? res.data : s))
        )
      }
      return res
    } catch (err) {
      const serverErrors = err.response?.data?.errors
      const serverMessage = err.response?.data?.message || err.message
      return {
        success: false,
        message: serverMessage,
        errors: serverErrors,
        conflictField: err.response?.data?.conflictField,
      }
    }
  }

  const removeStudent = async (id) => {
    const res = await deleteStudent(id)
    if (res.success) {
      setStudents((prev) => prev.filter((s) => String(s.id) !== String(id)))
    }
    return res
  }

  return {
    students,
    loading,
    error,
    fetchStudents,
    addStudent,
    editStudent,
    removeStudent,
  }
}

export default useStudentData
