import { pool } from '../../../config/db.js';
import * as service from '../services/companyReports.service.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';
import PDFDocument from 'pdfkit';

// Helper to retrieve company ID for logged-in user
const getCompanyId = async (req) => {
  const userId = req.user.id || req.user.userId || req.user.uid;
  if (!userId) return null;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return null;
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return result.rows[0]?.id || intUserId;
  } catch (err) {
    return intUserId;
  }
};
// Logo is fetched once and cached; if it can't be loaded a text title is used
let cachedLogo = null;
const getLogoBuffer = async () => {
  if (cachedLogo) return cachedLogo;
  try {
    const response = await fetch('https://uptoskills.com/logo.png');
    if (!response.ok) return null;
    cachedLogo = Buffer.from(await response.arrayBuffer());
    return cachedLogo;
  } catch {
    return null;
  }
};

const sendTablePDF = async (res, { filename, title, headers, rows, weights }) => {
  const logo = await getLogoBuffer();

  // Add S.No column
  const allHeaders = ['S.No', ...headers];
  const allRows = rows.map((r, i) => [i + 1, ...r]);
  const baseWeights =
    weights && weights.length === headers.length ? weights : headers.map(() => 1);
  const w = [0.8, ...baseWeights];

  const doc = new PDFDocument({
    size: 'A4',
    layout: allHeaders.length > 9 ? 'landscape' : 'portrait',
    margin: 36,
    bufferPages: true,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  doc.pipe(res);

  const left = doc.page.margins.left;
  const usableWidth = doc.page.width - left - doc.page.margins.right;
  const bottom = doc.page.height - doc.page.margins.bottom;

  const total = w.reduce((a, b) => a + b, 0);
  const colWidths = w.map((x) => (x / total) * usableWidth);

  const cellText = (v) => (v === null || v === undefined ? '' : String(v));

  const rowHeight = (cells, font, size) => {
    doc.font(font).fontSize(size);
    const heights = cells.map((c, i) =>
      doc.heightOfString(cellText(c), { width: colWidths[i] - 8 })
    );
    return Math.max(...heights) + 12;
  };

  const drawRow = (cells, y, height, { header = false, shade = false } = {}) => {
    if (header) {
      doc.rect(left, y, usableWidth, height).fill('#2563eb');
    } else if (shade) {
      doc.rect(left, y, usableWidth, height).fill('#f8fafc');
    }

    doc
      .font(header ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(header ? 9 : 8.5)
      .fillColor(header ? '#ffffff' : '#1e293b');

    let x = left;
    cells.forEach((c, i) => {
      doc.text(cellText(c), x + 4, y + 6, { width: colWidths[i] - 8 });
      x += colWidths[i];
    });

    if (!header) {
      doc
        .moveTo(left, y + height)
        .lineTo(left + usableWidth, y + height)
        .strokeColor('#e2e8f0')
        .lineWidth(0.5)
        .stroke();
    }
  };

  // ---------- TOP SECTION (logo, title, date, records) ----------
  let y = 36;

  let logoDrawn = false;
  if (logo) {
    try {
      doc.image(logo, left, y, { fit: [150, 50] });
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }
  }
  if (!logoDrawn) {
    doc
      .font('Helvetica-Bold')
      .fontSize(20)
      .fillColor('#0d9488')
      .text('UptoSkills', left, y + 12);
  }
  y += 66;

  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor('#0f172a')
    .text(title, left, y, { width: usableWidth, align: 'center' });
  y += 36;

  const now = new Date();
  const datePart = now.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const timePart = now
    .toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    .toLowerCase();

  doc.font('Helvetica').fontSize(10).fillColor('#334155');
  doc.text(`Generated: ${datePart} at ${timePart}`, left, y);
  doc.text(`Total Records: ${rows.length}`, left, y + 15);
  y += 42;

  doc
    .moveTo(left, y)
    .lineTo(left + usableWidth, y)
    .strokeColor('#cbd5e1')
    .lineWidth(1)
    .stroke();
  y += 14;

  // ---------- TABLE ----------
  let headerH = rowHeight(allHeaders, 'Helvetica-Bold', 9);
  drawRow(allHeaders, y, headerH, { header: true });
  y += headerH;

  if (allRows.length === 0) {
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#64748b')
      .text('No records found.', left, y + 12);
  }

  allRows.forEach((row, index) => {
    const h = rowHeight(row, 'Helvetica', 8.5);

    if (y + h > bottom) {
      doc.addPage();
      y = doc.page.margins.top;
      headerH = rowHeight(allHeaders, 'Helvetica-Bold', 9);
      drawRow(allHeaders, y, headerH, { header: true });
      y += headerH;
    }

    drawRow(row, y, h, { shade: index % 2 === 1 });
    y += h;
  });

  // ---------- PAGE NUMBERS ----------
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94a3b8')
      .text(`Page ${i + 1} of ${range.count}`, left, doc.page.height - 24, {
        width: usableWidth,
        align: 'right',
        lineBreak: false,
      });
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();
};
const getKPIs = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }
    const data = await service.getReportsKPIs(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getFunnel = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }
    const data = await service.getReportsFunnel(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getTrends = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }
    const data = await service.getReportsTrends(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getCollegePerformance = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }
    const data = await service.getCollegePerformance(companyId);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const exportPerformanceReport = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const data = await service.getCollegePerformance(companyId);

    const headers = ['College', 'Applied', 'Screened', 'Trained', 'Shortlisted', 'Selected', 'Success Rate (%)'];

    const rows = data.map((r) => [
      r.college, r.applied, r.screened, r.trained, r.shortlisted, r.selected, r.rate,
    ]);

        return await sendTablePDF (res, {
      filename: 'college_performance_report',
      title: 'College Performance Report',
      headers,
      rows,
      weights: [5, 2, 2, 2, 2, 2, 3],
    });
  } catch (error) {
    next(error);
  }
};


export { getKPIs, getFunnel, getTrends, getCollegePerformance, exportPerformanceReport };
