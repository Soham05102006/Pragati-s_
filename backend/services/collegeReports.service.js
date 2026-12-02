
import * as model from '../models/collegeReports.model.js';
import {
  buildReportPayload,
  buildReportSummary,
  buildDynamicReportContent
} from '../utils/reportGenerator.js';
import { convertToCSV } from '../utils/exportHelper.js';
import { generateReportPdf } from '../utils/pdfGenerator.js';
import { exportReport } from './collegeReportExports.service.js';

const normalizeFilters = (content = {}) => {
  const filters = content.filtersApplied || content;

  const normalize = (value) => {
    if (!value || String(value).toLowerCase().includes('all')) {
      return 'All';
    }
    return value;
  };

  return {
    department: normalize(filters.department),
    company: normalize(filters.company),
    batch: normalize(filters.batch),
    startDate: filters.startDate || null,
    endDate: filters.endDate || null,
  };
};

const normalizeReportType = (type) => {
  const value = String(type || 'dashboard').toLowerCase();

  const aliases = {
    placement: 'placements',
    placements: 'placements',
    company: 'companies',
    companies: 'companies',
    department: 'departments',
    departments: 'departments',
    student: 'students',
    students: 'students',
    analytics: 'dashboard',
    dashboard: 'dashboard',
    drive: 'drives',
    drives: 'drives',
  };

  return aliases[value] || 'dashboard';
};

const buildSummary = (type, records) => {
  if (!records.length) return {};

  if (type === 'dashboard') {
    const row = records[0];

    return {
      totalStudents: row.total_students || 0,
      totalPlaced: row.total_placed || 0,
      placementRate: `${row.placement_rate || 0}%`,
      averagePackage: `${row.average_package || 0} LPA`,
      activeDrives: row.active_drives || 0,
      totalCompanies: row.total_companies || 0,
    };
  }

  if (type === 'students') {
    const placed = records.filter(
      (r) => String(r.placement_status).toLowerCase() === 'placed'
    ).length;

    return {
      totalStudents: records.length,
      totalPlaced: placed,
      placementRate: `${((placed / records.length) * 100).toFixed(2)}%`,
    };
  }

  if (type === 'placements') {
    const totalStudents = records.reduce(
      (sum, r) => sum + Number(r.total_students || 0), 0
    );
    const totalPlaced = records.reduce(
      (sum, r) => sum + Number(r.total_placed || 0), 0
    );

    return {
      totalStudents,
      totalPlaced,
      placementRate: totalStudents
        ? `${((totalPlaced / totalStudents) * 100).toFixed(2)}%`
        : '0%',
      batches: records.length,
    };
  }

  if (type === 'companies') {
    return {
      totalCompanies: records.length,
      totalHired: records.reduce(
        (sum, r) => sum + Number(r.total_hired || 0), 0
      ),
    };
  }

  if (type === 'departments') {
    return {
      totalDepartments: records.length,
      totalStudents: records.reduce(
        (sum, r) => sum + Number(r.total_students || 0), 0
      ),
      totalPlaced: records.reduce(
        (sum, r) => sum + Number(r.total_placed || 0), 0
      ),
    };
  }

  return { totalRecords: records.length };
};

const listReports = async (filters = {}, collegeId = null) => {
  const page = Number.parseInt(filters.page, 10) || 1;
  const limit = Number.parseInt(filters.limit, 10) || 20;
  const offset = (page - 1) * limit;

  const [reports, total] = await Promise.all([
    model.getReports({ ...filters, collegeId, limit, offset }),
    model.countReports({ ...filters, collegeId }),
  ]);

  return { reports, page, limit, total };
};

const generateReport = async (payload = {}, userId = null, collegeId = null) => {
  if (!collegeId) {
    throw new Error('College profile not found for this user.');
  }

  const reportType = normalizeReportType(payload.type);
  const incomingContent = payload.content || {};
  const filters = normalizeFilters(incomingContent);

  let records = [];

  if (reportType !== 'drives') {
    records = await model.exportAnalyticsReport(
      collegeId,
      reportType,
      filters
    );
  }

  const summary = buildSummary(reportType, records);

  const content = {
    ...incomingContent,
    department: filters.department,
    company: filters.company,
    batch: filters.batch,
    filtersApplied: filters,
    records,
    summary,
    generatedBy: incomingContent.generatedBy || 'College Administrator',
    description: records.length
      ? `${reportType} report containing ${records.length} actual database record(s).`
      : `No matching database records were found for the selected filters.`,
  };

  const report = await model.createReport({
    ...buildReportPayload({
      ...payload,
      type: reportType,
      content,
      createdBy: userId,
      status: 'completed',
    }),
    collegeId,
  });

  await model.createHistoryEntry({
    reportId: report.id,
    action: 'generated',
  });

  return report;
};

const getReportById = (id, collegeId = null) => model.getReportById(id, collegeId);

const deleteReport = async (id, collegeId = null) => {
  const existing = await model.getReportById(id, collegeId);
  if (!existing) return null;

  await model.createHistoryEntry({
    reportId: Number(id),
    action: 'deleted',
  });

  return model.deleteReport(id, collegeId);
};

const previewReport = async (id, collegeId = null) => {
  const report = await model.getReportById(id, collegeId);
  if (!report) return null;

  const rawContent =
    typeof report.content === 'string'
      ? JSON.parse(report.content || '{}')
      : (report.content || {});

  const enriched = buildDynamicReportContent(
    rawContent,
    report.type,
    report.title
  );

  return {
    ...buildReportSummary(report),
    preview: true,
    title: report.title || 'Generated Report',
    type: report.type,
    generatedOn: report.createdAt
      ? String(report.createdAt).split('T')[0]
      : new Date().toISOString().split('T')[0],
    generatedBy: enriched.generatedBy,
    description: enriched.description,
    filtersApplied: enriched.filtersApplied,
    summary: enriched.summary,
    records: enriched.records,
    chartData: enriched.chartData,
    content: enriched,
  };
};

const downloadReport = async (id, collegeId = null) => {
  const report = await model.getReportById(id, collegeId);
  if (!report) return null;

  const result = await exportReport(id, 'pdf', collegeId);

  await model.createHistoryEntry({
    reportId: Number(id),
    action: 'downloaded',
  });

  return result;
};

const getMonthlyReport = async (collegeId, query = {}) => ({
  success: true,
  data: await model.getMonthlyReport(collegeId, query),
});

const getYearlyReport = async (collegeId, query = {}) => ({
  success: true,
  data: await model.getYearlyReport(collegeId, query),
});

const reportColumns = {
  placements: [
    ['year', 'total_students', 'total_placed', 'placement_rate', 'average_package', 'highest_package'],
    ['Year', 'Total Students', 'Total Placed', 'Placement Rate (%)', 'Average Package (LPA)', 'Highest Package (LPA)'],
  ],
  companies: [
    ['company_name', 'total_hired', 'average_package'],
    ['Company Name', 'Total Students Placed', 'Average Salary Package (LPA)'],
  ],
  departments: [
    ['department_name', 'department_code', 'total_students', 'total_placed', 'placement_rate', 'average_package'],
    ['Department Name', 'Code', 'Total Students', 'Placed Students', 'Placement Rate (%)', 'Average Salary Package (LPA)'],
  ],
  students: [
    ['enrollment_no', 'name', 'email', 'department', 'course', 'cgpa', 'placement_status', 'placed_at', 'package'],
    ['Enrollment Number', 'Student Name', 'Email ID', 'Department', 'Course', 'CGPA', 'Status', 'Placed At Company', 'Salary Package'],
  ],
  dashboard: [
    ['total_students', 'total_placed', 'placement_rate', 'average_package', 'top_recruiter', 'active_drives', 'total_companies'],
    ['Total Students', 'Total Placed', 'Placement Rate (%)', 'Average Package (LPA)', 'Top Recruiter', 'Active Drives', 'Total Companies Visited'],
  ],
};

const exportAnalytics = async (collegeId, format = 'pdf', reportType = 'dashboard', query = {}) => {
  const type = reportColumns[reportType?.toLowerCase()]
    ? reportType.toLowerCase()
    : 'dashboard';

  const data = await model.exportAnalyticsReport(collegeId, type, query);
  const [headers, labels] = reportColumns[type];

  if (format.toLowerCase() === 'excel' || format.toLowerCase() === 'csv') {
    return {
      content: convertToCSV(data, headers, labels),
      contentType: 'text/csv',
      filename: `${type}_report_${Date.now()}.csv`,
    };
  }

  const pdfBuffer = await generateReportPdf({
    title: `${type[0].toUpperCase()}${type.slice(1)} Analytics Report`,
    type,
    content: { records: data, summary: buildSummary(type, data) },
  });

  return {
    content: pdfBuffer,
    contentType: 'application/pdf',
    filename: `${type}_report_${Date.now()}.pdf`,
  };
};

export {
  listReports,
  generateReport,
  getReportById,
  deleteReport,
  previewReport,
  downloadReport,
  getMonthlyReport,
  getYearlyReport,
  exportAnalytics,
};

export default {
  listReports,
  generateReport,
  getReportById,
  deleteReport,
  previewReport,
  downloadReport,
  getMonthlyReport,
  getYearlyReport,
  exportAnalytics,
};
