import { useEffect, useState, useCallback } from "react";
import { getCompanies } from "../services/companyService";

export default function useCompanyManagement() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredCompanies = companies.filter((company) => {
    const matchesSearch =
      (company.name || "")
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesIndustry =
      industry === ""
        ? true
        : (company.industry || "")
            .toLowerCase()
            .includes(industry.toLowerCase());

    const matchesLocation =
      location === ""
        ? true
        : (company.location || "")
            .toLowerCase()
            .includes(location.toLowerCase());

    const matchesStatus =
      status === "all"
        ? true
        : (company.status || "")
            .toLowerCase() === status.toLowerCase();

    return (
      matchesSearch &&
      matchesIndustry &&
      matchesLocation &&
      matchesStatus
    );
  });

  const itemsPerPage = Math.max(filteredCompanies.length, 20);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCompanies.length / itemsPerPage)
  );

  const currentCompanies =
    filteredCompanies.slice(
      (currentPage - 1) * itemsPerPage,
      currentPage * itemsPerPage
    );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, industry, location, status]);

  const fetchCompanies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await getCompanies({ limit: 1000 });
      const list = Array.isArray(data) ? data : data?.companies || [];

      setCompanies(
        list.map((c) => ({
          ...c,
          status: (c.status || "pending").toLowerCase(),
        }))
      );
    } catch (err) {
      console.error("Error fetching companies:", err);
      setError(err?.message || "Failed to fetch companies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitialCompanies = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await getCompanies({ limit: 1000 });
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.companies || [];
        setCompanies(
          list.map((c) => ({
            ...c,
            status: (c.status || "pending").toLowerCase(),
          }))
        );
      } catch (err) {
        if (active) {
          console.error("Error fetching companies:", err);
          setError(err?.message || "Failed to fetch companies");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitialCompanies();
    return () => {
      active = false;
    };
  }, []);

  return {
    companies,
    setCompanies,
    filteredCompanies,
    currentCompanies,

    loading,
    error,
    fetchCompanies,

    currentPage,
    setCurrentPage,
    totalPages,

    search,
    setSearch,

    industry,
    setIndustry,

    location,
    setLocation,

    status,
    setStatus,
  };
}