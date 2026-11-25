import {
  REPORT_FORMATS,
  REPORT_STATUSES,
  REPORT_TYPES,
} from '../constants/collegeReportsGeneration.constants.js';

/**
 * Normalize report content without inventing institutional data.
 *
 * Reports must contain only records supplied by the database/API. Empty or
 * missing datasets remain empty so the UI/PDF can display an honest no-data
 * state instead of fabricated students, companies, packages, or KPIs.
 */
export const buildDynamicReportContent = (inputContent = {}, type = 'placement', title = '') => {
  const content = typeof inputContent === 'string'
    ? JSON.parse(inputContent || '{}')
    : { ...(inputContent || {}) };

  const records = Array.isArray(content.records) ? content.records : [];
  const chartData = Array.isArray(content.chartData) ? content.chartData : [];
  const summary = content.summary && typeof content.summary === 'object'
    ? content.summary
    : {};

  const filtersApplied = content.filtersApplied && typeof content.filtersApplied === 'object'
    ? content.filtersApplied
    : {
        department: content.department || 'All Departments',
        company: content.company || 'All Companies',
        batch: content.batch || 'All Batches',
      };

  return {
    ...content,
    department: content.department || filtersApplied.department || 'All Departments',
    company: content.company || filtersApplied.company || 'All Companies',
    batch: content.batch || filtersApplied.batch || 'All Batches',
    generatedBy: content.generatedBy || 'Not specified',
    description: content.description
      || (records.length
        ? `${type} report containing ${records.length} database record(s).`
        : `${type} report. No matching records were available for the selected filters.`),
    filtersApplied,
    summary,
    records,
    chartData,
    reportTitle: title || content.reportTitle || 'Generated Report',
    hasData: records.length > 0 || chartData.length > 0,
  };
};

const normalizeType = (value) => {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  return Object.values(REPORT_TYPES).includes(normalized) ? normalized : REPORT_TYPES.DASHBOARD;
};

const normalizeFormat = (value) => {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  return Object.values(REPORT_FORMATS).includes(normalized) ? normalized : REPORT_FORMATS.JSON;
};

const buildReportPayload = ({
  title,
  type,
  format,
  content,
  createdBy,
  status = REPORT_STATUSES.COMPLETED,
} = {}) => {
  const normType = normalizeType(type);
  const enrichedContent = buildDynamicReportContent(content, normType, title);

  return {
    title: title || 'Generated Report',
    type: normType,
    format: normalizeFormat(format),
    content: enrichedContent,
    createdBy,
    status,
  };
};

const buildReportSummary = (report = {}) => ({
  id: report.id || null,
  title: report.title || 'Generated Report',
  type: normalizeType(report.type),
  status: report.status || REPORT_STATUSES.COMPLETED,
  format: normalizeFormat(report.format),
  generatedAt: report.createdAt || report.created_at || null,
});

export {
  buildReportPayload,
  buildReportSummary,
};
