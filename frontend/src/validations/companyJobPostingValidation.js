// Validation for job posting form
// Returns an object of field => errorMessage (empty string if no error)
export const validateJobPosting = (formData, existingJobs = [], editingJobId) => {
  const errors = {
    role: "",
    company: "",
    location: "",
    cgpa: "",
    batch: "",
    deadline: "",
    department_ids: "",
    package: "",
    jobDescription: "",
    hiringProcess: "",
  };

  // role
  if (!formData.role || !formData.role.trim()) {
    errors.role = "Role is required";
  }
  // company id must be present (company field is handled separately)
  if (!formData.company_id) {
    errors.company = "Company must be selected";
  }
  // location
  if (!formData.location || !formData.location.trim()) {
    errors.location = "Location is required";
  }
  // cgpa limit (optional but if provided must be 0-10)
  if (formData.cgpa) {
    const num = Number(formData.cgpa);
    if (isNaN(num) || num < 0 || num > 10) {
      errors.cgpa = "CGPA must be a number between 0 and 10";
    }
  }
  // batch (optional)
  if (formData.batch && !formData.batch.trim()) {
    errors.batch = "Batch cannot be empty";
  }
  // deadline must be a valid future date
  if (!formData.deadline) {
    errors.deadline = "Application deadline is required";
  } else {
    const today = new Date();
    const selected = new Date(formData.deadline);
    if (selected < today) {
      errors.deadline = "Deadline must be in the future";
    }
  }
  // departments (at least one must be selected)
  if (!Array.isArray(formData.department_ids) || formData.department_ids.length === 0) {
    errors.department_ids = "Select at least one department";
  }
  // package (optional but if present must be non‑empty string)
  if (formData.package && !formData.package.trim()) {
    errors.package = "Package cannot be empty";
  }
  // job description
  if (!formData.jobDescription || !formData.jobDescription.trim()) {
    errors.jobDescription = "Job description is required";
  }
  // hiring process
  if (!formData.hiringProcess || !formData.hiringProcess.trim()) {
    errors.hiringProcess = "Hiring process description is required";
  }

  // Ensure role uniqueness within the same company (ignore current record when editing)
  if (formData.role && formData.company_id) {
    const duplicate = existingJobs.find(j =>
      j.id !== editingJobId &&
      j.company_id === formData.company_id &&
      j.role?.toLowerCase() === formData.role.toLowerCase()
    );
    if (duplicate) {
      errors.role = "A posting with this role already exists for the selected company";
    }
  }

  return errors;
};
