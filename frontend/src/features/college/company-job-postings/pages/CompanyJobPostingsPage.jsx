import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Building2,
  BriefcaseBusiness,
  CircleCheckBig,
  CircleX,
  X,
} from "lucide-react";
 
import useCompanyData from "../hooks/useCompanyData";
import useJobPosting from "../hooks/useJobPosting";
import useJobFilters from "../hooks/useJobFilters";

import CompanyTable from "../components/company/CompanyTable";
import CompanyDetails from "../components/company/CompanyDetails";
import JobPostingTable from "../components/jobs/JobPostingTable";

import CompanyForm from "../components/forms/CompanyForm";
import JobPostingForm from "../components/forms/JobPostingForm";

import SearchCompany from "../components/filters/SearchCompany";
import CompanyFilter from "../components/filters/CompanyFilter";
import DepartmentFilter from "../components/filters/DepartmentFilter";
import BatchFilter from "../components/filters/BatchFilter";
import JobStatusFilter from "../components/filters/JobStatusFilter";

import LoadingSpinner from "../components/common/LoadingSpinner";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import ConfirmationModal from "../components/common/ConfirmationModal";
import DeleteJobPostingModal from "../components/forms/DeleteJobPostingModal";

const CompanyJobPostingsPage = () => {
  const { darkMode } = useOutletContext();
  const {
    companies,
    loading: companyLoading,
    error: companyError,
    clearError: clearCompanyError,
    addCompany,
    editCompany,
    removeCompany,
  } = useCompanyData();

  const {
    jobs,
    loading: jobLoading,
    error: jobError,
    clearError: clearJobError,
    addJob,
    editJob,
    removeJob,
    toggleJobStatus,
  } = useJobPosting();

  const [search, setSearch] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");
  const [department, setDepartment] = useState("");
  const [batch, setBatch] = useState("");
  const [status, setStatus] = useState("");

  const [jobFormMode, setJobFormMode] = useState("create");
  const [editingJob, setEditingJob] = useState(null);
  const [editingCompany, setEditingCompany] = useState(null);
  const [viewCompany, setViewCompany] = useState(null);
  const [isCompanyFormOpen, setIsCompanyFormOpen] = useState(false);
  const [isJobFormOpen, setIsJobFormOpen] = useState(false);

  useEffect(() => {
    if (!viewCompany) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setViewCompany(null);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [viewCompany]);

  useEffect(() => {
    if (!isCompanyFormOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsCompanyFormOpen(false);
        setEditingCompany(null);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isCompanyFormOpen]);

  useEffect(() => {
    if (!isJobFormOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsJobFormOpen(false);
        setEditingJob(null);
        setJobFormMode("create");
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isJobFormOpen]);

  // States for confirmation modals
  const [companyToDelete, setCompanyToDelete] = useState(null);
  const [jobToDelete, setJobToDelete] = useState(null);

  // Filtering consumed from hook
  const { filteredCompanies, filteredJobs } = useJobFilters({
    companies,
    jobs,
    search,
    company: selectedCompany,
    department,
    batch,
    status,
  });

  const openJobs = jobs.filter(
    (job) => job.status === "Open"
  ).length;

  const closedJobs = jobs.filter(
    (job) => job.status === "Closed"
  ).length;

  // ---------------- Company ----------------

  const handleAddCompany = () => {
    setEditingCompany(null);
    setIsCompanyFormOpen(true);
  };

  const handleEditCompany = (company) => {
    setEditingCompany(company);
    setIsCompanyFormOpen(true);
  };

  const handleCloseCompanyForm = () => {
    setIsCompanyFormOpen(false);
    setEditingCompany(null);
  };

  const handleViewCompany = (company) => {
    setViewCompany(company);
  };

  const handleSubmitCompany = async (data) => {
    const payload = {
      name: data.name,
      location: data.location,
      package: data.package,
      email: data.email,
    };

    try {
      if (editingCompany) {
        await editCompany(editingCompany.id, payload);

        if (viewCompany?.id === editingCompany.id) {
          setViewCompany({
            ...viewCompany,
            ...payload,
          });
        }
      } else {
        await addCompany(payload);
      }

      handleCloseCompanyForm();
      return true;
    } catch {
      // Keep the modal open so the user can retry.
      return false;
    }
  };
  const handleDeleteCompanyClick = (id) => {
    setCompanyToDelete(id);
  };

  const handleConfirmDeleteCompany = async () => {
    if (companyToDelete) {
      try {
        await removeCompany(companyToDelete);
        if (viewCompany?.id === companyToDelete) {
          setViewCompany(null);
        }
      } catch {
        // Handled by timed error state
      } finally {
        setCompanyToDelete(null);
      }
    }
  };

  // ---------------- Job ----------------

  const handleCreateJob = () => {
    setEditingJob(null);
    setJobFormMode("create");
    setIsJobFormOpen(true);
  };

  const handleEditJob = (job) => {
    setEditingJob(job);
    setJobFormMode("edit");
    setIsJobFormOpen(true);
  };

  const handleCancelEditJob = () => {
    setIsJobFormOpen(false);
    setEditingJob(null);
    setJobFormMode("create");
  };

  const handleSubmitJob = async (data) => {
    if (jobFormMode === "edit" && editingJob) {
      await editJob(editingJob.id, data);
    } else {
      await addJob(data);
    }

    handleCancelEditJob();
  };

  const handleDeleteJobClick = (id) => {
    setJobToDelete(id);
  };

  const handleConfirmDeleteJob = async () => {
    if (jobToDelete) {
      try {
        await removeJob(jobToDelete);
        setJobToDelete(null);
      } catch {
        // Keep the confirmation open so the user can retry after an error.
      }
    }
  };

  const currentError = companyError || jobError;
  const handleDismissError = () => {
    if (clearCompanyError) clearCompanyError();
    if (clearJobError) clearJobError();
  };

  if (companyLoading || jobLoading) {
    return <LoadingSpinner darkMode={darkMode} />;
  }

  return (
    <div className={`min-h-screen w-full max-w-none mx-0 px-3 sm:px-4 py-4 sm:py-6 lg:py-8 transition-colors duration-300 ${darkMode ? 'bg-[#0b1220]' : 'bg-linear-to-br from-[#eaf3ff] via-[#f4f8ff] to-[#e2efff]'}`}>

      {/* Error Notification Banner with Go Back & 5s Auto-Close */}
      {currentError && (
        <div className="mb-6">
          <ErrorState
            message={currentError}
            darkMode={darkMode}
            onClose={handleDismissError}
            autoClose={true}
            autoCloseDuration={5000}
            showBackButton={true}
          />
        </div>
      )}

      {/* Header */}

      <div className="mb-8 space-y-2">
        <h1 className={`text-2xl sm:text-3xl font-bold ${darkMode ? 'text-white' : ''}`}>
          Company Job Postings
        </h1>

        <p className={`${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>
          Placement Management Dashboard
        </p>
      </div>

      {/* Statistics */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-8">

        <div className={`rounded-2xl border border-l-4 border-l-blue-500 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3 ${darkMode ? 'bg-[#151d30]' : 'bg-white'}`}>
          <div>
            <p className={`${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>Companies</p>
            <h2 className={`text-3xl font-bold ${darkMode ? 'text-white' : ''}`}>
              {companies.length}
            </h2>
          </div>

          <Building2
            size={42}
            className={darkMode ? 'text-blue-500' : 'text-blue-600'}
          />
        </div>

        <div className={`rounded-2xl border border-l-4 border-l-purple-500 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3 ${darkMode ? 'bg-[#151d30]' : 'bg-white'}`}>
          <div>
            <p className={`${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>Job Postings</p>
            <h2 className={`text-3xl font-bold ${darkMode ? 'text-white' : ''}`}>
              {jobs.length}
            </h2>
          </div>

          <BriefcaseBusiness
            size={42}
            className={darkMode ? 'text-blue-500' : 'text-purple-600'}
          />
        </div>

        <div className={`rounded-2xl border border-l-4 border-l-green-500 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3 ${darkMode ? 'bg-[#151d30]' : 'bg-white'}`}>
          <div>
            <p className={`${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>Open Jobs</p>
            <h2 className={`text-3xl font-bold ${darkMode ? 'text-white' : ''}`}>
              {openJobs}
            </h2>
          </div>

          <CircleCheckBig
            size={42}
            className={darkMode ? 'text-blue-500' : 'text-green-600'}
          />
        </div>

        <div className={`rounded-2xl border border-l-4 border-l-red-500 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-3 ${darkMode ? 'bg-[#151d30]' : 'bg-white'}`}>
          <div>
            <p className={`${darkMode ? 'text-gray-400' : 'text-slate-500'}`}>Closed Jobs</p>
            <h2 className={`text-3xl font-bold ${darkMode ? 'text-white' : ''}`}>
              {closedJobs}
            </h2>
          </div>

          <CircleX
            size={42}
            className={darkMode ? 'text-red-400' : 'text-red-500'}
          />
        </div>

      </div>

      {/* Filters */}

      <div className={`rounded-2xl border shadow-sm p-4 sm:p-6 mb-8 ${darkMode ? 'bg-[#151d30] border-slate-800' : 'bg-white border-slate-200'}`}>

        <h2 className={`text-xl font-semibold mb-5 ${darkMode ? 'text-white' : ''}`}>
          Search & Filters
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 sm:gap-4">

          <SearchCompany
            value={search}
            onSearch={setSearch}
            darkMode={darkMode}
          />

          <CompanyFilter
            companies={companies}
            selectedCompany={selectedCompany}
            onChange={setSelectedCompany}
            darkMode={darkMode}
          />

          <DepartmentFilter
            value={department}
            onChange={setDepartment}
            darkMode={darkMode}
          />

          <BatchFilter
            value={batch}
            onChange={setBatch}
            darkMode={darkMode}
          />

          <JobStatusFilter
            value={status}
            onChange={setStatus}
            darkMode={darkMode}
          />

        </div>

      </div>

      {/* Companies */}
      <div className="mb-10">
        <div className="flex justify-stretch sm:justify-end mb-4">
          <button
            type="button"
            onClick={handleAddCompany}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#080D1B] to-[#2563EB] px-5 py-3 font-semibold text-white shadow-sm transition hover:from-[#050914] hover:to-[#1D4ED8]"
          >
            <Building2 size={18} />
            Add Company
          </button>
        </div>

        {filteredCompanies.length ? (
          <CompanyTable
            companies={filteredCompanies}
            onView={handleViewCompany}
            onEdit={handleEditCompany}
            onDelete={handleDeleteCompanyClick}
            darkMode={darkMode}
          />
        ) : (
          <EmptyState message="No Companies Found" darkMode={darkMode} />
        )}
      </div>

      {isCompanyFormOpen && (
        <div
          className="fixed inset-0 z-120 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={handleCloseCompanyForm}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingCompany ? "Edit company" : "Add company"}
            className={`relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl ${
              darkMode
                ? "bg-[#151d30] border border-slate-800"
                : "bg-white"
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCloseCompanyForm}
              aria-label="Close company form"
              title="Close"
              className={`absolute right-4 top-4 z-10 rounded-lg p-2 ${
                darkMode
                  ? "text-gray-300 hover:bg-[#3D3D3D]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <X size={22} />
            </button>

            <div className="p-4 sm:p-6">
              <CompanyForm
                key={editingCompany?.id ?? "new-company"}
                editingCompany={editingCompany}
                onSubmit={handleSubmitCompany}
                companies={companies}
                darkMode={darkMode}
              />
            </div>
          </div>
        </div>
      )}

      {viewCompany && (
        <div
          className="fixed inset-0 z-110 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setViewCompany(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Company details"
            className={`relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border shadow-2xl ${
              darkMode ? "bg-[#151d30] border-slate-800" : "bg-white border-slate-200"
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setViewCompany(null)}
              aria-label="Close company details"
              title="Close"
              className={`absolute right-4 top-4 z-10 rounded-lg p-2 ${
                darkMode ? "text-gray-300 hover:bg-[#3D3D3D]" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <X size={22} />
            </button>

            <div className="p-2 sm:p-4">
              <CompanyDetails company={viewCompany} darkMode={darkMode} />
            </div>
          </div>
        </div>
      )}

      {/* Jobs */}

      <div className="mb-5 flex justify-end">
        <button
          type="button"
          onClick={handleCreateJob}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#080D1B] to-[#2563EB] px-5 py-3 font-semibold text-white shadow-sm transition hover:from-[#050914] hover:to-[#1D4ED8]"
        >
          <BriefcaseBusiness size={18} />
          Create Job Posting
        </button>
      </div>

      <div className="min-w-0">
        {filteredJobs.length ? (
          <JobPostingTable
            jobs={filteredJobs}
            onEdit={handleEditJob}
            onDelete={handleDeleteJobClick}
            onToggleStatus={toggleJobStatus}
            darkMode={darkMode}
          />
        ) : (
          <EmptyState message="No Job Postings Found" darkMode={darkMode} />
        )}
      </div>

      {isJobFormOpen && (
        <div
          className="fixed inset-0 z-120 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={handleCancelEditJob}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingJob ? "Edit job posting" : "Create job posting"}
            className={`relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl ${
              darkMode
                ? "bg-[#151d30] border border-slate-800"
                : "bg-white"
            }`}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={handleCancelEditJob}
              aria-label="Close job form"
              title="Close"
              className={`absolute right-4 top-4 z-10 rounded-lg p-2 ${
                darkMode
                  ? "text-gray-300 hover:bg-[#3D3D3D]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <X size={22} />
            </button>

            <div className="p-4 pt-12 sm:p-6">
              <JobPostingForm
                key={`${jobFormMode}-${editingJob?.id ?? "new"}`}
                editingJob={editingJob}
                onCancelEdit={handleCancelEditJob}
                onSubmit={handleSubmitJob}
                jobs={jobs}
                darkMode={darkMode}
              />
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modals */}
      <ConfirmationModal
        isOpen={!!companyToDelete}
        title="Confirm Delete"
        message="Are you sure you want to delete this company?"
        onConfirm={handleConfirmDeleteCompany}
        onCancel={() => setCompanyToDelete(null)}
        darkMode={darkMode}
      />

      <DeleteJobPostingModal
        isOpen={!!jobToDelete}
        onClose={() => setJobToDelete(null)}
        onConfirm={handleConfirmDeleteJob}
        darkMode={darkMode}
      />

    </div>
  );
};

export default CompanyJobPostingsPage;






