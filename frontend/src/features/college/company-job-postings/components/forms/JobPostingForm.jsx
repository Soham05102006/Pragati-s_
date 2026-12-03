import { useEffect, useReducer, useState } from "react";
import { Plus } from "lucide-react";
import { validateJobPosting } from "../../validations/companyJobPostingValidation";
import { BATCHES } from "../../constants/companyJobPostingConstants";
import { getCompanies, getDepartments } from "../../services/companyJobPostingService";
const getInitialFormData = (job) => ({
  company_id: job?.company_id || "",
  role: job?.role || "",
  company: job?.company || "",
  location: job?.location || "",
  cgpa: job?.cgpa || "",
  batch: job?.batch || "",
  deadline: job?.deadline
  ? job.deadline.substring(0, 10)
  : "",
  status: job?.status || "Open",
  department_ids: job?.department_ids || job?.departments?.map((department) => department.id) || [],
  package: job?.package || "",
  jobDescription: job?.jobDescription || "",
  hiringProcess: job?.hiringProcess || "",
});

const formReducer = (state, action) => {
  switch (action.type) {
    case "reset":
      return action.payload;

    case "change":
      return {
        ...state,
        [action.name]: action.value,
      };

    default:
      return state;
  }
};

const JobPostingForm = ({ onSubmit, editingJob, onCancelEdit, jobs = [], darkMode }) => {
  const [companies, setCompanies] = useState([]);
  const [companiesError, setCompaniesError] = useState("");
  const [departments, setDepartments] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState("");
  
  const [formData, dispatch] = useReducer(
    formReducer,
    editingJob,
    getInitialFormData
  );

  useEffect(() => {
    const fetchFormOptions = async () => {
      const [companyResult, departmentResult] = await Promise.allSettled([
        getCompanies(),
        getDepartments(),
      ]);

      if (companyResult.status === "fulfilled") {
        setCompanies(companyResult.value);
      } else {
        console.error("Error fetching companies:", companyResult.reason);
        setCompaniesError("Unable to load companies. Please try again.");
      }

      if (departmentResult.status === "fulfilled") {
        setDepartments(departmentResult.value);
      } else {
        console.error("Error fetching departments:", departmentResult.reason);
        setDepartmentsError("Unable to load departments. Please try again.");
      }
      setDepartmentsLoading(false);
    };

    fetchFormOptions();
  }, []);


  const [errors, setErrors] = useState({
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
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!editingJob || departments.length === 0) return;

    const existingIds = editingJob.department_ids ||
      editingJob.departments?.map((department) => department.id) ||
      [];
    if (existingIds.length > 0) {
      dispatch({
        type: "change",
        name: "department_ids",
        value: existingIds.map(Number),
      });
      return;
    }

    const legacyDepartmentNames = String(editingJob.department || "")
      .split(",")
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean);
    const matchingIds = departments
      .filter((department) =>
        legacyDepartmentNames.includes(department.name.toLowerCase()) ||
        legacyDepartmentNames.includes(department.code.toLowerCase())
      )
      .map((department) => Number(department.id));

    if (matchingIds.length > 0) {
      dispatch({
        type: "change",
        name: "department_ids",
        value: matchingIds,
      });
    }
  }, [editingJob, departments]);

  const handleChange = (e) => {
    dispatch({
      type: "change",
      name: e.target.name,
      value: e.target.value,
    });

    setErrors((prev) => ({
      ...prev,
      [e.target.name]: "",
    }));
  };

  const handleCompanyChange = (e) => {

  const companyId = Number(e.target.value);

  const selectedCompany = companies.find(
    (company) => String(company.id) === String(companyId)
  );

  dispatch({
    type: "change",
    name: "company_id",
    value: companyId || "",
  });

  dispatch({
    type: "change",
    name: "company",
    value: selectedCompany?.name || "",
  });


  if (selectedCompany?.location && !formData.location) {
    dispatch({
      type: "change",
      name: "location",
      value: selectedCompany.location,
    });
  }

};

const handleDepartmentChange = (departmentId) => {
  const id = Number(departmentId);
  const selected = formData.department_ids.includes(id);
  dispatch({
    type: "change",
    name: "department_ids",
    value: selected
      ? formData.department_ids.filter((selectedId) => selectedId !== id)
      : [...formData.department_ids, id],
  });
  setErrors((prev) => ({ ...prev, department_ids: "" }));
};

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validateJobPosting(formData, jobs, editingJob?.id);

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    try {
      setIsSubmitting(true);
      // Map UI state to API payload expected by the backend
    const payload = {
      company_id: formData.company_id,
      role: formData.role,
      // title is set to the same value as role in the backend
      title: formData.role,
      department_ids: formData.department_ids,
      // keep legacy single department field for backward compatibility (optional)
      department: undefined,
      location: formData.location,
      package: formData.package,
      cgpa_limit: Number(formData.cgpa),
      batch: formData.batch,
      application_deadline: formData.deadline,
      job_description: formData.jobDescription,
      hiring_process: formData.hiringProcess,
      status: formData.status,
    };
    await onSubmit(payload);


      dispatch({
        type: "reset",
        payload: getInitialFormData(),
      });

      setErrors({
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
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (onCancelEdit) {
      onCancelEdit();
    }
    // Reset form to initial state (empty)
    dispatch({ type: "reset", payload: getInitialFormData() });
  };

  return (
    <div className={`rounded-xl border shadow-md p-6 ${darkMode ? 'bg-[#151d30] border-slate-800' : 'bg-white border-slate-200'}`}>
      <h2 className={`text-xl font-bold mb-6 ${darkMode ? 'text-white' : ''}`}>
        {editingJob ? "Edit Job Posting" : "Create Job Posting"}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Role */}
        <div>
          <input
            name="role"
            placeholder="Job Role"
            value={formData.role}
            onChange={handleChange}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
                : 'bg-white border-slate-300'
            } ${errors.role ? "border-red-500" : ""}`}
          />

          {errors.role && (
            <p className="text-red-500 text-sm mt-1">
              {errors.role}
            </p>
          )}
        </div>

        {/* Company */}
        <div>
          <select
  name="company"
  value={formData.company_id}
  onChange={handleCompanyChange}
  className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
    darkMode
      ? 'bg-[#0b1220] border-slate-800 text-white'
      : 'bg-white border-slate-300'
  }`}
>

<option value="">
  Select Company
</option>


{
 companies.map((company)=>(
   <option
     key={company.id}
     value={company.id}
   >
      {company.name}
   </option>
 ))
}

</select>

          {companiesError && (
            <p className="text-red-500 text-sm mt-1">{companiesError}</p>
          )}
          {errors.company && (
            <p className="text-red-500 text-sm mt-1">
              {errors.company}
            </p>
          )}
        </div>

        {/* Departments */}
        <fieldset>
          <legend className={`mb-2 text-sm font-medium ${darkMode ? "text-gray-300" : "text-slate-700"}`}>
            Departments
          </legend>
          <div className={`max-h-48 space-y-2 overflow-y-auto rounded-lg border p-3 ${
            darkMode ? "border-slate-800 bg-[#0b1220]" : "bg-white"
          } ${errors.department_ids ? "border-red-500" : ""}`}>
            {departmentsLoading && (
              <p className={darkMode ? "text-gray-400" : "text-slate-500"}>Loading departments...</p>
            )}
            {!departmentsLoading && departments.length === 0 && (
              <p className={darkMode ? "text-gray-400" : "text-slate-500"}>
                {departmentsError || "No active departments are available."}
              </p>
            )}
            {departments.map((department) => (
              <label key={department.id} className={`flex items-center gap-2 ${
                darkMode ? "text-gray-200" : "text-slate-700"
              }`}>
                <input
                  type="checkbox"
                  checked={formData.department_ids.includes(Number(department.id))}
                  onChange={() => handleDepartmentChange(department.id)}
                  disabled={departmentsLoading}
                />
                <span>{department.name} ({department.code})</span>
              </label>
            ))}
          </div>
          {formData.department_ids.length > 0 && (
            <p className={`mt-2 text-sm ${darkMode ? "text-gray-400" : "text-slate-600"}`}>
              Selected: {departments
                .filter((department) => formData.department_ids.includes(Number(department.id)))
                .map((department) => department.name)
                .join(", ")}
            </p>
          )}
          {errors.department_ids && (
            <p className="text-red-500 text-sm mt-1">{errors.department_ids}</p>
          )}
        </fieldset>


{/* Location */}
<div>
  <input
    name="location"
    placeholder="Location"
    value={formData.location}
    onChange={handleChange}
    className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
      darkMode
        ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
        : 'bg-white border-slate-300'
    } ${errors.location ? "border-red-500" : ""}`}
  />

  {errors.location && (
    <p className="text-red-500 text-sm mt-1">
      {errors.location}
    </p>
  )}
</div>

        {/* Package */}
        <div>
          <input
            name="package"
            placeholder="Package (e.g., 12 LPA)"
            value={formData.package}
            onChange={handleChange}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
                : 'bg-white border-slate-300'
            } ${errors.package ? "border-red-500" : ""}`}
          />

          {errors.package && (
            <p className="text-red-500 text-sm mt-1">
              {errors.package}
            </p>
          )}
        </div>

        {/* CGPA */}
        <div>
          <input
            type="number"
            step="0.01"
            name="cgpa"
            placeholder="CGPA Limit (0-10)"
            value={formData.cgpa}
            onChange={handleChange}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
                : 'bg-white border-slate-300'
            } ${errors.cgpa ? "border-red-500" : ""}`}
          />

          {errors.cgpa && (
            <p className="text-red-500 text-sm mt-1">
              {errors.cgpa}
            </p>
          )}
        </div>

        {/* Batch select dropdown */}
        <div>
          <select
            name="batch"
            value={formData.batch}
            onChange={handleChange}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white'
                : 'bg-white border-slate-300'
            } ${errors.batch ? "border-red-500" : ""}`}
          >
            <option value="">Select Batch</option>
            {BATCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {errors.batch && (
            <p className="text-red-500 text-sm mt-1">
              {errors.batch}
            </p>
          )}
        </div>

        {/* Deadline */}
        <div>
          <label className={`block text-sm font-medium mb-1 ${darkMode ? 'text-gray-300' : 'text-slate-700'}`}>
            Application Deadline
          </label>
          <input
            type="date"
            name="deadline"
            value={formData.deadline}
            onChange={handleChange}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white'
                : 'bg-white border-slate-300'
            } ${errors.deadline ? "border-red-500" : ""}`}
          />

          {errors.deadline && (
            <p className="text-red-500 text-sm mt-1">
              {errors.deadline}
            </p>
          )}
        </div>

        {/* Job Description */}
        <div>
          <textarea
            name="jobDescription"
            placeholder="Job Description (minimum 10 characters)"
            value={formData.jobDescription}
            onChange={handleChange}
            rows={3}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
                : 'bg-white border-slate-300'
            } ${errors.jobDescription ? "border-red-500" : ""}`}
          />

          {errors.jobDescription && (
            <p className="text-red-500 text-sm mt-1">
              {errors.jobDescription}
            </p>
          )}
        </div>

        {/* Hiring Process */}
        <div>
          <textarea
            name="hiringProcess"
            placeholder="Hiring Process"
            value={formData.hiringProcess}
            onChange={handleChange}
            rows={3}
            className={`w-full rounded-lg border p-3 outline-none focus:ring-2 focus:ring-blue-500 ${
              darkMode
                ? 'bg-[#0b1220] border-slate-800 text-white placeholder-gray-500'
                : 'bg-white border-slate-300'
            } ${errors.hiringProcess ? "border-red-500" : ""}`}
          />

          {errors.hiringProcess && (
            <p className="text-red-500 text-sm mt-1">
              {errors.hiringProcess}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || departmentsLoading || departments.length === 0}
          className={`w-full bg-gradient-to-r from-[#080D1B] to-[#2563EB] hover:from-[#050914] hover:to-[#1D4ED8] text-white rounded-xl py-3 flex justify-center items-center gap-2 shadow-sm transition ${
            isSubmitting ? "opacity-75 cursor-not-allowed" : ""
          }`}
        >
          {isSubmitting ? (
            editingJob ? "Updating..." : "Creating..."
          ) : (
            <>
              <Plus size={18} />
              {editingJob ? "Update Job" : "Create Job"}
            </>
          )}
        </button>

      {onCancelEdit && (
  <button
    type="button"
    onClick={handleCancel}
    disabled={isSubmitting}
    className={`w-full bg-gradient-to-r from-[#7F1D1D] to-[#DC2626] hover:from-[#991B1B] hover:to-[#B91C1C] text-white rounded-xl py-3 mt-2 flex justify-center items-center shadow-sm transition ${isSubmitting ? "opacity-75 cursor-not-allowed" : ""}`}
  >
    Cancel
  </button>
)}
</form>
    </div>
  );
};

export default JobPostingForm;



