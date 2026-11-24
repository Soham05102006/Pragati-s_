import { useEffect, useState, useCallback, useRef } from "react";
import toast from "react-hot-toast";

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
      const createdJob = await createJobPosting(job);
      setJobs((prev) => [createdJob, ...prev]);
      toast.success("Job posting created successfully.");
    } catch (err) {
      console.error("Add Job Error:", err);
      setTimedError(err.response?.data?.message || "Unable to add job.");
      throw err;
    }
  };

  const editJob = async (id, updatedJob) => {
    try {
      clearError();
      const job = await updateJobPosting(id, updatedJob);
      if (!job || job.id === undefined || job.id === null) {
        throw new Error("The server did not return the updated job posting.");
      }

      setJobs((prev) => {
        const updatedId = String(job.id);
        const exists = prev.some((item) => String(item.id) === updatedId);
        return exists
          ? prev.map((item) => String(item.id) === updatedId ? job : item)
          : [job, ...prev];
      });
      await fetchJobs();
      toast.success("Job posting updated successfully.");
    } catch (err) {
      console.error("Edit Job Error:", err);
      setTimedError(err.response?.data?.message || "Unable to update job.");
      throw err;
    }
  };

  const removeJob = async (id) => {
    try {
      clearError();
      await deleteJobPosting(id);
      setJobs((prev) => prev.filter((job) => String(job.id) !== String(id)));
      toast.success("Job posting deleted successfully.");
    } catch (err) {
      console.error("Delete Job Error:", err);
      setTimedError(err.response?.data?.message || "Unable to delete job.");
      throw err;
    }
  };

  const toggleJobStatus = async (id) => {
    try {
      clearError();
      const selectedJob = jobs.find((job) => job.id === id);
      if (!selectedJob) {
        throw new Error("Job posting not found.");
      }

      const updatedJob = await toggleJobStatusAPI(id, selectedJob.status);

      setJobs((prev) =>
        prev.map((job) => (String(job.id) === String(id) ? updatedJob : job))
      );
      toast.success(`Job posting ${updatedJob.status.toLowerCase()} successfully.`);
    } catch (error) {
      console.error("Toggle Status Error:", error);
      setTimedError(error.response?.data?.message || "Unable to toggle job status.");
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
