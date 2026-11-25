import { useEffect, useState, useCallback, useRef } from "react";

import {
  getCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
} from "../services/companyJobPostingService";

const useCompanyData = () => {
  const [companies, setCompanies] = useState([]);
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

  const fetchCompanies = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }

      const data = await getCompanies();
      setCompanies(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch Companies Error:", err);
      setTimedError(
        err.response?.data?.message ||
        err.message ||
        "Unable to fetch companies."
      );
    } finally {
      setLoading(false);
    }
  }, [setTimedError]);

  useEffect(() => {
    const load = async () => {
      await fetchCompanies(false);
    };
    load();
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, [fetchCompanies]);

  const addCompany = async (company) => {
    try {
      clearError();
      const payload = {
        name: company.name,
        location: company.location,
        package: company.package,
        email: company.email,
      };

      await createCompany(payload);
      await fetchCompanies(false);
    } catch (err) {
      console.error("Add Company Error:", err);
      const msg = err.response?.data?.message || "Unable to add company.";
      setTimedError(msg);
      throw err;
    }
  };

  const editCompany = async (id, company) => {
    try {
      clearError();
      const updated = await updateCompany(id, company);
      setCompanies((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
    } catch (err) {
      console.error("Edit Company Error:", err);
      const msg = err.response?.data?.message || "Unable to update company.";
      setTimedError(msg);
      throw err;
    }
  };

  const removeCompany = async (id) => {
    try {
      clearError();
      await deleteCompany(id);
      setCompanies((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error("Delete Company Error:", err);
      const msg = err.response?.data?.message || "Unable to delete company.";
      setTimedError(msg);
      throw err;
    }
  };

  return {
    companies,
    loading,
    error,
    clearError,
    fetchCompanies,
    addCompany,
    editCompany,
    removeCompany,
  };
};

export default useCompanyData;
