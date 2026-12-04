export const validateNomination = (data) => {
  const errors = {}

  if (!data.student_id) errors.student_id = 'Student ID is required'
  const hasCompanyId = Number(data.company_id) > 0;
  const hasCompanyName = typeof data.company_name === 'string' && data.company_name.trim().length >= 2;
  const hasDriveContext = Boolean(data.drive_id || data.recruitment_drive_id);

  if (!hasCompanyId && !hasCompanyName && !hasDriveContext) {
    errors.company_id = 'Company ID, company name, or drive ID is required';
  }

  return { isValid: Object.keys(errors).length === 0, errors }
}

export const validateNominationUpdate = (data) => {
  const errors = {};
  const validStatuses = ['Nominated', 'Shortlisted', 'Selected', 'Rejected', 'Withdrawn', 'Pending', 'Approved'];

  if (data.status && !validStatuses.includes(data.status)) {
    errors.status = `Status must be one of: ${validStatuses.join(', ')}`;
  }

  if (data.role !== undefined && typeof data.role === 'string' && data.role.trim().length > 0 && data.role.trim().length < 2) {
    errors.role = 'Role must be at least 2 characters';
  }

  if (data.company !== undefined && typeof data.company === 'string' && data.company.trim().length === 0) {
    errors.company = 'Company name cannot be empty';
  }

  if (data.company_name !== undefined && typeof data.company_name === 'string' && data.company_name.trim().length === 0) {
    errors.company_name = 'Company name cannot be empty';
  }

  return { isValid: Object.keys(errors).length === 0, errors };
};