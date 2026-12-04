/* =====================================
      PACKAGE VALIDATION
===================================== */

export const validatePackage = (packageValue, { allowUnspecified = false } = {}) => {
  if (
    packageValue === undefined ||
    packageValue === null ||
    packageValue === ""
  ) {
    return "Package is required.";
  }

  const normalized = String(packageValue).trim().toLowerCase();
  if (allowUnspecified && (normalized === "not specified" || normalized === "tbd")) {
    return "";
  }

  const numericStr = String(packageValue).replace(/[^0-9.]/g, "");
  const value = numericStr ? parseFloat(numericStr) : Number.NaN;

  if (Number.isNaN(value)) {
    return "Package must be a valid number.";
  }

  if (value <= 0) {
    return "Package must be greater than 0.";
  }

  return "";
};

/* =====================================
      CONFIRMATION VALIDATION
===================================== */

export const validateConfirmation = (confirmationText, keyword) => {
  if (!confirmationText || !keyword) return false;
  return confirmationText.trim().toLowerCase() === keyword.trim().toLowerCase();
};

/* =====================================
      NOMINATION VALIDATION
===================================== */

export const validateNomination = (formData) => {
  const errors = {};

  // Validate Required IDs matching backend schema (studentId, company/drive)
  if (!formData.studentId && !formData.student_id) {
    errors.studentId = "Student selection is required.";
  }

  if (
    !formData.companyId &&
    !formData.company_id &&
    !formData.company?.trim() &&
    !formData.company_name?.trim()
  ) {
    errors.company = "Company selection is required.";
  }

  if (!formData.driveId && !formData.drive_id && !formData.recruitment_drive_id) {
    errors.driveId = "Placement drive is required.";
  }

  // Validate optional role if provided in UI
  if (formData.role && formData.role.trim().length < 2) {
    errors.role = "Role should contain at least 2 characters.";
  }

  // Validate optional package if provided (supports formatted "8 LPA" or drive mode "Not specified")
  if (formData.package !== undefined && formData.package !== null && formData.package !== "") {
    const packageError = validatePackage(formData.package, {
      allowUnspecified: Boolean(formData.driveMode || formData.driveId || formData.drive_id),
    });
    if (packageError) {
      errors.package = packageError;
    }
  }

  // Validate remarks length
  if (formData.remarks && formData.remarks.trim().length > 500) {
    errors.remarks = "Remarks cannot exceed 500 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

/* =====================================
      EDIT NOMINATION VALIDATION
===================================== */

export const validateEditNomination = (formData, originalData = {}) => {
  const errors = {};

  if (formData.company !== undefined && !formData.company?.trim()) {
    errors.company = "Company is required.";
  }

  if (formData.role !== undefined && formData.role.trim().length > 0 && formData.role.trim().length < 2) {
    errors.role = "Role should contain at least 2 characters.";
  }

  if (formData.package !== undefined && formData.package !== null && formData.package !== "") {
    const numericPkg = Number(String(formData.package).replace(/[^0-9.]/g, ""));
    if (isNaN(numericPkg) || numericPkg <= 0) {
      errors.package = "Package must be greater than 0.";
    }
  }

  if (formData.remarks && formData.remarks.trim().length > 500) {
    errors.remarks = "Remarks cannot exceed 500 characters.";
  }

  const origPkg = (originalData.package || "").toString().replace(/[^0-9.]/g, "").trim();
  const formPkg = (formData.package || "").toString().replace(/[^0-9.]/g, "").trim();

  const hasChanges =
    (formData.company || formData.company_name || "").toString().trim() !==
      (originalData.company || originalData.company_name || "").toString().trim() ||
    (formData.role || "").trim() !== (originalData.role || "").trim() ||
    formPkg !== origPkg ||
    (formData.remarks || "").trim() !== (originalData.remarks || "").trim() ||
    (formData.status || "").trim() !== (originalData.status || "").trim();

  if (!hasChanges) {
    errors.form = "No changes detected.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

/* =====================================
      ELIGIBILITY VALIDATION
===================================== */

export const validateEligibility = (student, options = {}) => {
  const {
    minimumCGPA = 7,
    requireDepartment = true,
    requireBatch = true,
    requireCourse = false,
    requireNoBacklogs = false,
  } = options;

  const reasons = [];

  if (!student) {
    reasons.push("Student not found.");
  } else {
    if (!student.name && !student.first_name) {
      reasons.push("Student name is missing.");
    }

    if (requireDepartment && !student.department) {
      reasons.push("Department is missing.");
    }

    if (requireCourse && !student.course) {
      reasons.push("Course is missing.");
    }

    if (requireBatch && !student.batch) {
      reasons.push("Batch is missing.");
    }

    if (student.cgpa === undefined || student.cgpa === null) {
      reasons.push("CGPA is missing.");
    } else if (Number(student.cgpa) < minimumCGPA) {
      reasons.push(`Minimum CGPA required is ${minimumCGPA}.`);
    }

    if (requireNoBacklogs && student.backlogs > 0) {
      reasons.push("Student has active backlogs.");
    }

    if (
      student.status &&
      student.status.toUpperCase() !== "ELIGIBLE" &&
      student.status.toUpperCase() !== "APPROVED"
    ) {
      reasons.push("Student is not eligible for nomination.");
    }
  }

  return {
    isEligible: reasons.length === 0,
    reasons,
  };
};

/* =====================================
      DUPLICATE NOMINATION
===================================== */

export const validateDuplicateNomination = (
  studentId,
  nominatedStudents = [],
  { companyId = null, companyName = "", driveId = null } = {}
) => {
  const targetStudentId = Number(studentId);
  const normalizedTargetCompany = String(companyName || "").trim().toLowerCase();
  const normalizedTargetDrive = driveId ? String(driveId).replace(/^rec_/i, "") : null;

  const exists = nominatedStudents.some((nom) => {
    const nomStudentId = Number(nom.student_id || nom.studentId || nom.id);
    if (nomStudentId !== targetStudentId) return false;

    // Allow re-nominating students whose prior nomination was Rejected or Withdrawn
    const nomStatus = String(nom.status || "").trim().toLowerCase();
    if (nomStatus === "rejected" || nomStatus === "withdrawn") return false;

    const nomDrive = nom.recruitment_drive_id || nom.drive_id;
    const normalizedNomDrive = nomDrive ? String(nomDrive).replace(/^rec_/i, "") : null;

    if (normalizedTargetDrive && normalizedNomDrive) {
      return normalizedNomDrive === normalizedTargetDrive;
    }

    if (companyId && Number(nom.company_id || nom.companyId)) {
      return Number(nom.company_id || nom.companyId) === Number(companyId);
    }

    if (normalizedTargetCompany && (nom.company_name || nom.company)) {
      return String(nom.company_name || nom.company).trim().toLowerCase() === normalizedTargetCompany;
    }

    return true;
  });

  return {
    isDuplicate: exists,
    message: exists ? "Student is already nominated for this company/drive." : "",
  };
};

/* =====================================
      SHORTLIST VALIDATION
===================================== */

export const validateShortlist = (student) => {
  const errors = {};

  if (!student) {
    errors.student = "Student details are required.";
  } else {
    if (!student.company && !student.company_id) {
      errors.company = "Company must be assigned.";
    }

    const uppercaseStatus = (student.status || "").toUpperCase();
    const validStatuses = ["WAITING", "WAITLISTED", "SHORTLISTED", "PENDING", "OFFERED"];

    if (!validStatuses.includes(uppercaseStatus)) {
      errors.status = "Student status is not eligible for shortlisting.";
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};