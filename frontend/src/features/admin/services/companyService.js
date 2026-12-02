import api from "../../../services/api";

const pendingCompanyGets = new Map();

const coalesceCompanyGet = (key, fetcher) => {
  if (pendingCompanyGets.has(key)) {
    return pendingCompanyGets.get(key);
  }
  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      pendingCompanyGets.delete(key);
    });
  pendingCompanyGets.set(key, promise);
  return promise;
};

const normalizeCompany = (company) => {
  if (!company) return null;

  return {
    ...company,
    id: Number(company.id ?? company.companyId),
    name: company.name ?? company.company ?? "Unknown Company",
    industry: company.industry || "",
    location: company.location || "",
    website: company.website || "",
    logo: company.logo ?? company.logoUrl ?? company.logo_url ?? "",
    package: company.package ?? company.packageOffered ?? "",
    status: company.status || "Pending",
    activityLogs: Array.isArray(company.activityLogs) ? company.activityLogs : [],
    activeDrives: Array.isArray(company.activeDrives) ? company.activeDrives : [],
  };
};

const normalizeCompanies = (companies) => {
  return Array.isArray(companies)
    ? companies.map(normalizeCompany)
    : [];
};

export const getCompanies = async (filters = {}) => {
  const params = new URLSearchParams();

  if (filters.name) params.append("name", filters.name);
  if (filters.industry) params.append("industry", filters.industry);
  if (filters.status) params.append("status", filters.status);
  if (filters.page) params.append("page", filters.page);
  if (filters.limit) params.append("limit", filters.limit);

  const queryString = params.toString();
  const url = queryString
    ? `/v1/admin/company?${queryString}`
    : "/v1/admin/company";

  return coalesceCompanyGet(`list:${url}`, async () => {
    try {
      const response = await api.get(url);
      const companies =
        response.data?.data ??
        response.data?.companies ??
        response.data ??
        [];
      return normalizeCompanies(companies);
    } catch (error) {
      console.error("Company list API error:", error?.message);
      throw error;
    }
  });
};

export const getCompanyById = async (id) => {
  return coalesceCompanyGet(`detail:${id}`, async () => {
    try {
      const response = await api.get(`/v1/admin/company/${id}`);
      const company = response.data?.company ?? response.data;
      return normalizeCompany(company);
    } catch (error) {
      console.error("Company detail API error:", error?.message);
      throw error;
    }
  });
};

export const updateCompanyStatus = async (companyId, payload) => {
  try {
    const id = Number(companyId);
    const targetStatus = String(payload.status || "").toLowerCase();
    let response;

    if (targetStatus === "approved" || targetStatus === "active") {
      response = await api.put(`/v1/admin/company/${id}/approve`);
    } else if (targetStatus === "rejected") {
      response = await api.put(`/v1/admin/company/${id}/reject`, { reason: payload.reason || "Rejected by admin" });
    } else if (targetStatus === "suspended") {
      response = await api.put(`/v1/admin/company/${id}/suspend`, { reason: payload.reason || "Suspended by admin" });
    } else if (targetStatus === "reinstate" || targetStatus === "reinstated") {
      response = await api.put(`/v1/admin/company/${id}/reinstate`);
    } else {
      response = await api.put(`/v1/admin/company/${id}/approve`);
    }

    const company = response.data?.company ?? response.data;
    return normalizeCompany(company);
  } catch (error) {
    console.error("Company status API error:", error);
    throw error;
  }
};

export const getCompanyStats = async (id) => {
  try {
    // const response = await api.get(`/companies/${id}/stats`);
    const response = await api.get(`/v1/admin/company/${id}/stats`);
    return response.data ?? {};
  } catch (error) {
    console.warn(`Company stats API unavailable for ID ${id}`, error?.message);
    return {};
  }
};

export const getCompanyDrives = async (id) => {
  try {
    // const response = await api.get(`/companies/${id}/drives`);
    const response = await api.get(`/v1/admin/company/${id}/drives`);
    const drives = response.data?.drives ?? response.data ?? [];
    return Array.isArray(drives) ? drives : [];
  } catch (error) {
    console.warn(`Company drives API unavailable for ID ${id}`, error?.message);
    return [];
  }
};

export const getActiveDrives = async () => {
  return coalesceCompanyGet("active-drives", async () => {
    const response = await api.get("/v1/admin/company/active-drives");
    return response.data?.companies ?? response.data?.drives ?? response.data ?? [];
  });
};

export const getCompanyRankings = async (filters = {}) => {
  const params = new URLSearchParams();

  if (filters.limit) params.append("limit", filters.limit);
  if (filters.sort) params.append("sort", filters.sort);

  const queryString = params.toString();
  const url = queryString
    ? `/v1/admin/company/rankings?${queryString}`
    : "/v1/admin/company/rankings";

  return coalesceCompanyGet(`rankings:${url}`, async () => {
    const response = await api.get(url);
    return response.data?.rankings ?? response.data ?? [];
  });
};