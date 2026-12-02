import api from "../../../../services/api";
import { API_ENDPOINTS } from "../constants/analyticsConstants";

const parseCSV = (csvText) => {
  if (!csvText) return [];
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return [];

  const headers = lines[0]
    .split(",")
    .map((h) => h.replace(/^["']|["']$/g, "").trim());

  const result = [];
  for (let i = 1; i < lines.length; i++) {
    const currentLine = lines[i]
      .split(",")
      .map((val) => val.replace(/^["']|["']$/g, "").trim());
    if (currentLine.length === headers.length) {
      const obj = {};
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]] = currentLine[j];
      }
      result.push(obj);
    }
  }
  return result;
};

export const getDashboardAnalytics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.DASHBOARD, { params });
  if (data?.success && data.data) {
    const raw = data.data;
    data.data = {
      ...raw,
      totalStudents: raw.total_students,
      totalPlaced: raw.total_placed,
      placementRate: typeof raw.placement_rate === "number" ? `${raw.placement_rate}%` : raw.placement_rate,
      averagePackage: typeof raw.average_package === "number" ? `${raw.average_package} LPA` : raw.average_package,
      topRecruiter: raw.top_recruiter,
      activeDrives: raw.active_drives,
      totalCompanies: raw.total_companies,
      // Distribution/trend charts must be backed by dedicated API fields.
      // Do not infer monthly hiring or package bands from aggregate totals.
      packageDistribution: Array.isArray(raw.package_distribution) ? raw.package_distribution : [],
      monthlyHiring: Array.isArray(raw.monthly_hiring) ? raw.monthly_hiring : [],
    };
  }
  return data;
};

export const getOverviewStatistics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.OVERVIEW, { params });
  if (data?.success && data.data) {
    const raw = data.data;
    data.data = {
      ...raw,
      totalStudents: raw.total_students,
      totalPlaced: raw.total_placed,
      placementRate:
        typeof raw.placement_rate === "number"
          ? `${raw.placement_rate}%`
          : raw.placement_rate,
      averagePackage:
        typeof raw.average_package === "number"
          ? `${raw.average_package} LPA`
          : raw.average_package,
      topRecruiter: raw.top_recruiter,
      activeDrives: raw.active_drives,
      totalCompanies: raw.total_companies,
    };
  }
  return data;
};

export const getPlacementAnalytics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.PLACEMENTS, { params });
  if (data?.success && Array.isArray(data.data)) {
    data.data = data.data.map((item) => ({
      ...item,
      month: String(item.year || ""),
      placed: item.total_placed || 0,
      rate: item.placement_rate || 0,
      avgPkg: item.average_package || 0,
      maxPkg: item.highest_package || 0,
      year: item.year,
      totalStudents: item.total_students,
      total_students: item.total_students,
      total_placed: item.total_placed,
      placement_rate: item.placement_rate,
      average_package: item.average_package,
      highest_package: item.highest_package,
    }));
  }
  return data;
};

export const getPlacementTrends = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.PLACEMENT_TRENDS, { params });
  if (data?.success && Array.isArray(data.data)) {
    data.data = data.data.map((item) => ({
      ...item,
      month: String(item.year || ""),
      placed: item.total_placed || 0,
      rate: item.placement_rate || 0,
      avgPkg: item.average_package || 0,
      maxPkg: item.highest_package || 0,
    }));
  }
  return data;
};

export const getCompanyAnalytics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.COMPANIES, { params });
  if (data?.success && Array.isArray(data.data)) {
    data.data = data.data.map((item) => ({
      ...item,
      company: item.company_name || "",
      offers: item.total_hired || 0,
      company_name: item.company_name,
      total_hired: item.total_hired,
      average_package: item.average_package,
    }));
  }
  return data;
};

export const getDepartmentAnalytics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.DEPARTMENTS, { params });
  if (data?.success && Array.isArray(data.data)) {
    data.data = data.data.map((item) => ({
      ...item,
      dept: item.department_code || item.department_name || "",
      rate: item.placement_rate || 0,
      department_name: item.department_name,
      department_code: item.department_code,
      total_students: item.total_students,
      total_placed: item.total_placed,
      placement_rate: item.placement_rate,
      average_package: item.average_package,
    }));
  }
  return data;
};

export const getStudentAnalytics = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.STUDENTS, { params });
  if (data?.success && data.data) {
    // Keep the API's actual distributions/counts. A CGPA-range breakdown is
    // not a placed-vs-unplaced cross-tab; do not estimate one with percentages.
    data.data.studentPerformance = Array.isArray(data.data.student_performance)
      ? data.data.student_performance
      : [];
  }
  return data;
};

export const getCompanyReport = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.COMPANY_REPORT, { params });
  if (data?.success && data?.data?.report) {
    const parsed = parseCSV(data.data.report);
    return {
      success: true,
      data: parsed.map((item) => ({
        company_name: item["Company Name"] || item["company_name"],
        total_hired: parseInt(
          item["Total Students Placed"] || item["total_hired"] || 0,
          10,
        ),
        average_package: parseFloat(
          item["Average Salary Package (LPA)"] || item["average_package"] || 0,
        ),
        company: item["Company Name"] || item["company_name"] || "",
        offers: parseInt(
          item["Total Students Placed"] || item["total_hired"] || 0,
          10,
        ),
      })),
    };
  }
  return data;
};

export const getDepartmentReport = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.DEPARTMENT_REPORT, { params });
  if (data?.success && data?.data?.report) {
    const parsed = parseCSV(data.data.report);
    return {
      success: true,
      data: parsed.map((item) => ({
        department_name: item["Department Name"] || item["department_name"],
        department_code: item["Code"] || item["department_code"],
        total_students: parseInt(
          item["Total Students"] || item["total_students"] || 0,
          10,
        ),
        total_placed: parseInt(
          item["Placed Students"] || item["total_placed"] || 0,
          10,
        ),
        placement_rate: parseFloat(
          item["Placement Rate (%)"] || item["placement_rate"] || 0,
        ),
        average_package: parseFloat(
          item["Average Salary Package (LPA)"] || item["average_package"] || 0,
        ),
        dept:
          item["Code"] ||
          item["department_code"] ||
          item["Department Name"] ||
          "",
        rate: parseFloat(
          item["Placement Rate (%)"] || item["placement_rate"] || 0,
        ),
      })),
    };
  }
  return data;
};

export const getStudentReport = async (params = {}) => {
  const { data } = await api.get(API_ENDPOINTS.STUDENT_REPORT, { params });
  if (data?.success && data?.data?.report) {
    const parsed = parseCSV(data.data.report);
    const statusCountsMap = {};
    let range_9_10 = 0;
    let range_8_9 = 0;
    let range_7_8 = 0;
    let range_below_7 = 0;

    parsed.forEach((student) => {
      const status = student["Status"] || student["placement_status"] || "Unspecified";
      statusCountsMap[status] = (statusCountsMap[status] || 0) + 1;
      const cgpa = Number.parseFloat(student["CGPA"] || student["cgpa"]);
      if (Number.isFinite(cgpa)) {
        if (cgpa >= 9) range_9_10++;
        else if (cgpa >= 8) range_8_9++;
        else if (cgpa >= 7) range_7_8++;
        else range_below_7++;
      }
    });

    return {
      success: true,
      data: {
        statusCounts: Object.entries(statusCountsMap).map(([status, count]) => ({ status, count })),
        cgpaRanges: { range_9_10, range_8_9, range_7_8, range_below_7 },
        // The report does not contain a CGPA x placement cross-tab.
        // Return no performance series rather than inventing placement estimates.
        studentPerformance: [],
        report: parsed,
      },
    };
  }
  return data;
};

export const exportAnalytics = async (format, reportType = "dashboard", params = {}) => {
  const endpoint =
    format === "pdf" ? API_ENDPOINTS.EXPORT_PDF : API_ENDPOINTS.EXPORT_EXCEL;
  const { data } = await api.get(endpoint, {
    params: { ...params, reportType },
    responseType: "blob",
  });
  return data;
};
