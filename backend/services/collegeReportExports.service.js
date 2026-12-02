
import * as model from '../models/collegeReportExports.model.js';
import {
  getReportById,
  createHistoryEntry
} from '../models/collegeReports.model.js';
import { generateReportPdf } from '../utils/pdfGenerator.js';
import { convertToCSV } from '../utils/exportHelper.js';

const listExports = async (filters = {}, collegeId = null) => {
  const page = parseInt(filters.page, 10) || 1;
  const limit = parseInt(filters.limit, 10) || 20;
  const offset = (page - 1) * limit;

  const [exportsData, total] = await Promise.all([
    model.getExports({
      ...filters,
      collegeId,
      page,
      limit,
      offset,
    }),
    model.countExports({
      status: filters.status,
      collegeId,
    }),
  ]);

  return {
    exports: exportsData,
    page,
    limit,
    total,
  };
};

const createExport = async (payload = {}, collegeId = null) => {
  const targetReportId = payload.reportId || payload.report_id;
  if (collegeId !== null && collegeId !== undefined && targetReportId) {
    const ownedReport = await getReportById(targetReportId, collegeId);
    if (!ownedReport) {
      const err = new Error('Report not found');
      err.statusCode = 404;
      throw err;
    }
  }
  return model.createExport(payload);
};

const getExportById = async (id, collegeId = null) => {
  return model.getExportById(id, collegeId);
};

const escapeCsvValue = (value) => {
  let formattedValue = value;

  if (Array.isArray(formattedValue)) {
    formattedValue = formattedValue.join(', ');
  } else if (
    formattedValue !== null &&
    typeof formattedValue === 'object'
  ) {
    formattedValue = JSON.stringify(formattedValue);
  }

  if (formattedValue === null || formattedValue === undefined) {
    formattedValue = '';
  }

  return `"${String(formattedValue).replace(/"/g, '""')}"`;
};

/**
 * Generates PDF, CSV or Excel-compatible CSV report files.
 * Logs successful and failed exports.
 */
const exportReport = async (reportId, format = 'pdf', collegeId = null) => {
  const report = await getReportById(reportId, collegeId);

  if (!report) {
    const err = new Error(`Report with ID ${reportId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const normFormat = (format || report.format || 'pdf').toLowerCase();
  const safeTitle = (report.title || 'report')
    .replace(/\s+/g, '_')
    .toLowerCase();

  try {
    let buffer;
    let contentType;
    let ext = normFormat;

    const content =
      typeof report.content === 'string'
        ? JSON.parse(report.content || '{}')
        : (report.content || {});

    if (normFormat === 'pdf') {
      buffer = await generateReportPdf(report);
      contentType = 'application/pdf';
      ext = 'pdf';

    } else if (
      normFormat === 'csv' ||
      normFormat === 'excel'
    ) {
      ext = 'csv';
      contentType = 'text/csv; charset=utf-8';

      const records = Array.isArray(content.records)
        ? content.records
        : (Array.isArray(content) ? content : []);

      if (records.length > 0) {
        const headers = Object.keys(records[0]);

        const labels = headers.map((header) =>
          header
            .replace(/([A-Z])/g, ' $1')
            .replace(/_/g, ' ')
            .replace(/^./, (character) => character.toUpperCase())
        );

        const csvContent = convertToCSV(
          records,
          headers,
          labels
        );

        buffer = Buffer.from(csvContent, 'utf8');

      } else {
        // Export summary/object data as Metric-Value CSV.
        const summary =
          content.summary &&
          typeof content.summary === 'object' &&
          !Array.isArray(content.summary)
            ? content.summary
            : content;

        const excludedKeys = [
          'records',
          'chartData',
          'filtersApplied'
        ];

        const entries = Object.entries(summary).filter(
          ([key, value]) =>
            !excludedKeys.includes(key) &&
            (
              value === null ||
              typeof value !== 'object' ||
              Array.isArray(value)
            )
        );

        const rows = [
          ['Metric', 'Value'],
          ...entries.map(([key, value]) => [
            key
              .replace(/([A-Z])/g, ' $1')
              .replace(/_/g, ' ')
              .replace(/^./, (character) => character.toUpperCase()),
            value
          ])
        ];

        if (rows.length === 1) {
          rows.push(
            ['Report Title', report.title || 'Generated Report'],
            ['Report Type', report.type || 'Placement'],
            ['Created At', report.createdAt || '']
          );
        }

        const csvContent = rows
          .map((row) => row.map(escapeCsvValue).join(','))
          .join('\n');

        buffer = Buffer.from(csvContent, 'utf8');
      }

    } else {
      ext = 'json';
      contentType = 'application/json';

      const jsonString =
        typeof report.content === 'string'
          ? report.content
          : JSON.stringify(report.content || {}, null, 2);

      buffer = Buffer.from(jsonString, 'utf8');
    }

    await model.createExport({
      reportId: Number(reportId),
      format: normFormat,
      status: 'completed',
    });

    await createHistoryEntry({
      reportId: Number(reportId),
      action: 'exported',
    });

    return {
      buffer,
      filename: `${safeTitle}_${Date.now()}.${ext}`,
      contentType,
    };

  } catch (error) {
    await model.createExport({
      reportId: Number(reportId),
      format: normFormat,
      status: 'failed',
      errorMessage: error.message,
    });

    throw error;
  }
};

export {
  listExports,
  createExport,
  getExportById,
  exportReport,
};

export default {
  listExports,
  createExport,
  getExportById,
  exportReport,
};
