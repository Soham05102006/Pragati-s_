import React, { useEffect, useState } from "react";

const initialState = {
  courseName: "",
  courseCode: "",
  semester: "",
  credits: "",
  departmentId: "",
};

const CourseForm = ({
  initialData,
  isEdit,
  departments = [],
  onSubmit,
  onCancel,
  darkMode = false,
}) => {
  const [formData, setFormData] = useState(initialState);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData({
        courseName: initialData.courseName || "",
        courseCode: initialData.courseCode || "",
        semester: initialData.semester ?? "",
        credits: initialData.credits ?? "",
        departmentId: initialData.departmentId ?? "",
      });
    } else {
      setFormData(initialState);
    }

    setErrors({});
    setFormError("");
  }, [initialData]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setFormError("");
  };

  const validate = () => {
    const newErrors = {};

    const courseName = formData.courseName.trim();
    const courseCode = formData.courseCode.trim();
    const semester = Number(formData.semester);
    const credits = Number(formData.credits);
    const departmentId = Number(formData.departmentId);

    if (!courseName) {
      newErrors.courseName = "Course name is required.";
    } else if (
      courseName.length < 3 ||
      courseName.length > 150 ||
      !/^[A-Za-z][A-Za-z0-9&.,'()\- ]*$/.test(courseName)
    ) {
      newErrors.courseName =
        "Enter a valid name (3–150 characters).";
    }

    if (!courseCode) {
      newErrors.courseCode = "Course code is required.";
    } else if (
      courseCode.length < 3 ||
      courseCode.length > 20 ||
      !/^[A-Za-z0-9]+$/.test(courseCode)
    ) {
      newErrors.courseCode =
        "Course code must contain 3–20 letters or numbers.";
    }

    if (
      !formData.semester ||
      !Number.isInteger(semester) ||
      semester < 1 ||
      semester > 12
    ) {
      newErrors.semester = "Select a semester between 1 and 12.";
    }

    if (
      formData.credits === "" ||
      !Number.isInteger(credits) ||
      credits < 1 ||
      credits > 10
    ) {
      newErrors.credits = "Credits must be between 1 and 10.";
    }

    if (
      !formData.departmentId ||
      !Number.isInteger(departmentId) ||
      departmentId <= 0
    ) {
      newErrors.departmentId = "Please select a department.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting || !validate()) return;

    setSubmitting(true);
    setFormError("");

    const payload = {
      courseName: formData.courseName.trim(),
      courseCode: formData.courseCode.trim().toUpperCase(),
      semester: Number(formData.semester),
      credits: Number(formData.credits),
      departmentId: Number(formData.departmentId),
    };

    try {
      const result = await onSubmit?.(payload);

      if (result !== true) {
        setFormError(
          "Course could not be saved. Please check the details and try again."
        );
      }
    } catch (error) {
      setFormError(
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = `w-full min-w-0 rounded-lg border px-4 py-3 outline-none transition focus:ring-2 focus:ring-[#0047FF] focus:border-[#0047FF] ${
    darkMode
      ? "bg-[#1A1A1A] border-[#444] text-white"
      : "bg-white border-gray-300 text-gray-900"
  }`;

  const labelClass = `block text-sm font-medium mb-2 ${
    darkMode ? "text-gray-300" : "text-gray-700"
  }`;

  const errorClass = "text-red-500 text-xs mt-1";

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-5">
      {formError && (
        <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-500">
          {formError}
        </div>
      )}

      <div>
        <label className={labelClass}>Course Name</label>
        <input
          type="text"
          name="courseName"
          value={formData.courseName}
          onChange={handleChange}
          placeholder="Enter course name"
          className={inputClass}
          disabled={submitting}
        />
        {errors.courseName && (
          <p className={errorClass}>{errors.courseName}</p>
        )}
      </div>

      <div>
        <label className={labelClass}>Course Code</label>
        <input
          type="text"
          name="courseCode"
          value={formData.courseCode}
          onChange={handleChange}
          placeholder="Example: CSE301"
          className={inputClass}
          disabled={submitting}
        />
        {errors.courseCode && (
          <p className={errorClass}>{errors.courseCode}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className={labelClass}>Semester</label>
          <select
            name="semester"
            value={formData.semester}
            onChange={handleChange}
            className={inputClass}
            disabled={submitting}
          >
            <option value="">Select semester</option>

            {Array.from({ length: 12 }, (_, index) => index + 1).map(
              (semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              )
            )}
          </select>

          {errors.semester && (
            <p className={errorClass}>{errors.semester}</p>
          )}
        </div>

        <div>
          <label className={labelClass}>Credits</label>
          <input
            type="number"
            name="credits"
            min="1"
            max="10"
            step="1"
            value={formData.credits}
            onChange={handleChange}
            placeholder="Enter credits"
            className={inputClass}
            disabled={submitting}
          />

          {errors.credits && (
            <p className={errorClass}>{errors.credits}</p>
          )}
        </div>
      </div>

      <div>
        <label className={labelClass}>Department</label>
        <select
          name="departmentId"
          value={formData.departmentId}
          onChange={handleChange}
          className={inputClass}
          disabled={submitting}
        >
          <option value="">Select department</option>

          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>

        {errors.departmentId && (
          <p className={errorClass}>{errors.departmentId}</p>
        )}
      </div>

      <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className={`w-full sm:w-auto px-5 py-3 rounded-lg border font-medium transition disabled:opacity-50 ${
            darkMode
              ? "border-[#555] text-gray-300 hover:bg-[#3D3D3D]"
              : "border-gray-300 text-gray-700 hover:bg-gray-100"
          }`}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#0047FF] hover:bg-[#2962FF] text-white font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting
            ? "Saving..."
            : isEdit
            ? "Update Course"
            : "Add Course"}
        </button>
      </div>
    </form>
  );
};

export default CourseForm;