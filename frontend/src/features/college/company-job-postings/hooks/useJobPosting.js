import { useEffect, useState, useCallback, useRef } from "react";

import {
  getJobPostings,
  createJobPosting,
  updateJobPosting,
  deleteJobPosting,
  toggleJobStatus as toggleJobStatusAPI,
} from "../services/companyJobPostingService";

const useJobPosting = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const errorTimerRef = useRef(null);

  const setTimedError = useCallback((msg) => {
    setError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    if (msg) {
      errorTimerRef.current = setTimeout(() => {
        setError("");
      }, 5000);
    }
  }, []);

  const clearError = useCallback(() => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setError("");
  }, []);

  const fetchJobs = useCallback(async () => {
    try {
      const data = await getJobPostings();
      setJobs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch Jobs Error:", err);
      setTimedError("Unable to fetch jobs.");
    } finally {
      setLoading(false);
    }
  }, [setTimedError]);

  useEffect(() => {
    const loadJobs = async () => {
      await fetchJobs();
    };
    loadJobs();
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, [fetchJobs]);

  const addJob = async (job) => {
    try {
      clearError();
      await createJobPosting(job);
      await fetchJobs();
    } catch (err) {
      console.error("Add Job Error:", err);
      setTimedError("Unable to add job.");
      throw err;
    }
  };

  const editJob = async (id, updatedJob) => {
    try {
      clearError();
      const payload = {
        company_id: updatedJob.company_id,
        role: updatedJob.role,
        department: updatedJob.department,
        location: updatedJob.location,
        package: updatedJob.package,
        cgpa_limit: Number(updatedJob.cgpa),
        batch: updatedJob.batch,
        application_deadline: updatedJob.deadline,
        job_description: updatedJob.jobDescription,
        hiring_process: updatedJob.hiringProcess,
        status: updatedJob.status,
      };

      const job = await updateJobPosting(id, payload);

      setJobs((prev) =>
        prev.map((item) => (item.id === id ? job : item))
      );
    } catch (err) {
      console.error("Edit Job Error:", err);
      setTimedError("Unable to update job.");
      throw err;
    }
  };

  const removeJob = async (id) => {
    try {
      clearError();
      await deleteJobPosting(id);
      setJobs((prev) => prev.filter((job) => job.id !== id));
    } catch (err) {
      console.error("Delete Job Error:", err);
      setTimedError("Unable to delete job.");
      throw err;
    }
  };

  const toggleJobStatus = async (id) => {
    try {
      clearError();
      const selectedJob = jobs.find((job) => job.id === id);
      if (!selectedJob) return;

      const updatedJob = await toggleJobStatusAPI(id, selectedJob.status);

      setJobs((prev) =>
        prev.map((job) => (job.id === id ? updatedJob : job))
      );
    } catch (error) {
      console.error("Toggle Status Error:", error);
      setTimedError("Unable to toggle job status.");
      throw error;
    }
  };

  return {
    jobs,
    loading,
    error,
    clearError,
    fetchJobs,
    addJob,
    editJob,
    removeJob,
    toggleJobStatus,
  };
};

export default useJobPosting;
