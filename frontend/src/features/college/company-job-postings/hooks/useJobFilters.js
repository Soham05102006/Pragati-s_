import { useMemo } from "react";

const useJobFilters = ({
  companies = [],
  jobs = [],
  search = "",
  company = "",
  department = "",
  batch = "",
  status = "",
}) => {

  const filteredCompanies = useMemo(() => {
    return companies.filter((item) => {
      const companyName = item.company || item.name || "";
      const matchesSearch = companyName
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesCompany =
        !company || companyName.toLowerCase() === company.toLowerCase();

      return matchesSearch && matchesCompany;
    });
  }, [companies, search, company]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const jobCompanyName = job.company || job.company_name || "";
      const matchesCompany =
        !company || jobCompanyName.toLowerCase() === company.toLowerCase();

      const jobDepartments = Array.isArray(job.departments)
        ? job.departments.map((item) => typeof item === "string" ? item : item.name)
        : [job.department];
      const matchesDepartment =
        !department || jobDepartments.includes(department);

      const matchesBatch =
        !batch || job.batch === batch;

      const matchesStatus =
        !status || job.status === status;

      return (
        matchesCompany &&
        matchesDepartment &&
        matchesBatch &&
        matchesStatus
      );
    });
  }, [jobs, company, department, batch, status]);


  return {
    filteredCompanies,
    filteredJobs,
  };
};

export default useJobFilters;