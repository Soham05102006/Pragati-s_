import { pool } from '../../../config/db.js';
import * as service from '../services/companyCandidate.service.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';
   import PDFDocument from 'pdfkit';
   import fs from 'fs';      
import path from 'path'; 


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
const LOGO_URL =
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSToh92hrmdSArRhJsxdwgq2EYT6XOXBRWKnrzOb6xZ9g&s=10';

let logoCache = null;
const getLogo = async () => {
  if (logoCache) return logoCache;
  try {
    const localPath = path.join(process.cwd(), 'assets', 'uptoskills-logo.png');
    if (fs.existsSync(localPath)) {
      logoCache = fs.readFileSync(localPath);
      return logoCache;
    }
    const resp = await fetch(LOGO_URL);
    if (!resp.ok) throw new Error('Logo download failed');
    logoCache = Buffer.from(await resp.arrayBuffer());
    return logoCache;
  } catch (err) {
    return null;
  }
};
const sendTablePDF = async (res, { filename, title, headers, rows, weights }) => {
  const logo = await getLogo();

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margin: 30,
    bufferPages: true,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=${filename}.pdf`);
  doc.pipe(res);

  const left = doc.page.margins.left;
  const usableWidth = doc.page.width - left - doc.page.margins.right;
  const bottom = doc.page.height - doc.page.margins.bottom;

  const w = weights && weights.length === headers.length ? weights : headers.map(() => 1);
  const total = w.reduce((a, b) => a + b, 0);
  const colWidths = w.map((x) => (x / total) * usableWidth);

  const HEADER_FONT = 7.5;
  const BODY_FONT = 7;
  const PAD = 3;

  const cellText = (v) => (v === null || v === undefined || v === '' ? '-' : String(v));

  const rowHeight = (cells, font, size) => {
    doc.font(font).fontSize(size);
    const heights = cells.map((c, i) =>
      doc.heightOfString(cellText(c), { width: colWidths[i] - PAD * 2 })
    );
    return Math.max(...heights) + 10;
  };

  const drawRow = (cells, y, height, { header = false, shade = false } = {}) => {
    if (header) {
      doc.rect(left, y, usableWidth, height).fill('#2563eb');
    } else if (shade) {
      doc.rect(left, y, usableWidth, height).fill('#f8fafc');
    }

    doc
      .font(header ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(header ? HEADER_FONT : BODY_FONT)
      .fillColor(header ? '#ffffff' : '#1e293b');

    let x = left;
    cells.forEach((c, i) => {
      doc.text(cellText(c), x + PAD, y + 5, { width: colWidths[i] - PAD * 2 });
      x += colWidths[i];
    });

    if (!header) {
      doc.moveTo(left, y + height).lineTo(left + usableWidth, y + height)
        .strokeColor('#e2e8f0').lineWidth(0.5).stroke();
    }
  };

  // ---- Logo (left) ----
  if (logo) {
    try { doc.image(logo, left, 28, { fit: [150, 50] }); }
    catch (e) { doc.font('Helvetica-Bold').fontSize(20).fillColor('#2563eb').text('UptoSkills', left, 38); }
  } else {
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#2563eb').text('UptoSkills', left, 38);
  }

  // ---- Title: logo ke neeche, center mein ----
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0f172a')
    .text(title, left, 88, { width: usableWidth, align: 'center' });

  // ---- Date & records: left side ----
  const generated = new Date().toLocaleString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  doc.font('Helvetica').fontSize(10).fillColor('#475569');
  doc.text(`Generated: ${generated}`, left, 118, { width: usableWidth, align: 'left' });
  doc.text(`Total Records: ${rows.length}`, left, 132, { width: usableWidth, align: 'left' });

  doc.moveTo(left, 150).lineTo(left + usableWidth, 150)
    .lineWidth(1).strokeColor('#cbd5e1').stroke();

  let y = 162;

  // ---- Table header ----
  let headerH = rowHeight(headers, 'Helvetica-Bold', HEADER_FONT);
  drawRow(headers, y, headerH, { header: true });
  y += headerH;

  if (rows.length === 0) {
    doc.font('Helvetica').fontSize(10).fillColor('#64748b')
      .text('No records found.', left, y + 12);
  }

  rows.forEach((row, index) => {
    const h = rowHeight(row, 'Helvetica', BODY_FONT);

    if (y + h > bottom - 15) {
      doc.addPage();
      y = doc.page.margins.top;
      headerH = rowHeight(headers, 'Helvetica-Bold', HEADER_FONT);
      drawRow(headers, y, headerH, { header: true });
      y += headerH;
    }

    drawRow(row, y, h, { shade: index % 2 === 1 });
    y += h;
  });

  // ---- Page numbers ----
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    const savedBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor('#94a3b8')
      .text(`Page ${i + 1} of ${range.count}`, left, doc.page.height - 24, {
        width: usableWidth, align: 'right', lineBreak: false,
      });
    doc.page.margins.bottom = savedBottom;
  }

  doc.end();
};
const getCandidates = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { search, status, college, role, skills, gpa, location, assessmentScore, page, limit } = req.query;
    const filters = { search, status, college, role, skills, gpa, location, assessmentScore };

    const data = await service.listCandidates(companyId, filters, {page, limit});
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getCandidateById = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const candidateId = parseInt(req.params.id, 10);
    const data = await service.getCandidateById(candidateId, companyId);
    if (!data) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }

    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const shortlistCandidate = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const candidateId = parseInt(req.params.id, 10);
    const updated = await service.shortlistCandidate(candidateId, companyId);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Candidate not found or drive progress missing' });
    }

    return res.status(200).json({ success: true, message: 'Candidate shortlisted successfully' });
  } catch (error) {
    next(error);
  }
};

const rejectCandidate = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const candidateId = parseInt(req.params.id, 10);
    const updated = await service.rejectCandidate(candidateId, companyId);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Candidate not found or drive progress missing' });
    }

    return res.status(200).json({ success: true, message: 'Candidate rejected successfully' });
  } catch (error) {
    next(error);
  }
};

const moveCandidateStage = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);

    if (!companyId) {
      return res.status(403).json({
        success: false,
        error: 'Company profile not found'
      });
    }

    const candidateId = parseInt(req.params.id, 10);
    const { current_stage, stage, notes } = req.body;

    if (!Number.isInteger(candidateId) || candidateId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Valid candidate ID is required'
      });
    }

    if (!stage || typeof stage !== 'string' || !stage.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Candidate stage is required'
      });
    }

    const updated = await service.moveCandidateStage(
      candidateId,
      companyId,
      current_stage,
      stage.trim(),
      notes
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Candidate stage updated successfully',
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

const exportCandidates = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { search, status, college, role, skills, gpa, location, assessmentScore } = req.query;
    const filters = { search, status, college, role, skills, gpa, location, assessmentScore };

    const candidates = await service.listCandidates(companyId, filters);

    const fmt = (v) => (v === null || v === undefined || v === '' ? '-' : Number(v).toFixed(2));
    const cap = (s) => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '-');

    const headers = [
      'S.No', 'Name', 'Email', 'Phone', 'College', 'GPA',
      'Skills', 'Score', 'Status',
    ];

    const rows = candidates.map((c, i) => [
      i + 1,
      c.name || '-',
      c.email || '-',
      c.phone || '-',
      c.college || '-',
      fmt(c.gpa),
      Array.isArray(c.skills) && c.skills.length ? c.skills.join(', ') : '-',
      fmt(c.score),
      cap(c.status),
    ]);

    return await sendTablePDF(res, {
      filename: 'candidates',
      title: 'Candidates Report',
      headers,
      rows,
      weights: [4.5, 12, 21, 13, 15, 5, 12, 5.5, 9],
    });
  } catch (error) {
    next(error);
  }
};
   

const updateCandidate = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);

    if (!companyId) {
      return res.status(403).json({
        success: false,
        error: 'Company profile not found'
      });
    }

    const candidateId = parseInt(req.params.id, 10);
    const {
      name,
      college,
      score,
      department_id,
      departmentId,
      college_id,
      collegeId,
    } = req.body;

    if (!Number.isInteger(candidateId) || candidateId <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Valid candidate ID is required'
      });
    }

    if (
      department_id !== undefined ||
      departmentId !== undefined ||
      college_id !== undefined ||
      collegeId !== undefined
    ) {
      return res.status(403).json({
        success: false,
        error: 'Company users cannot modify college-owned academic identity fields'
      });
    }

    if (
      (name !== undefined && (typeof name !== 'string' || !name.trim())) ||
      (college !== undefined && (typeof college !== 'string' || !college.trim())) ||
      (score !== undefined && score !== null &&
        (!Number.isFinite(Number(score)) || Number(score) < 0 || Number(score) > 100))
    ) {
      return res.status(400).json({
        success: false,
        error: 'Invalid candidate details'
      });
    }

    const updated = await service.updateCandidateProfile(
      candidateId,
      companyId,
      {
        name: name?.trim(),
        college: college?.trim(),
        score: score === '' ? null : score
      }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Candidate updated successfully',
      candidate: updated
    });
  } catch (error) {
    next(error);
  }
};

const bulkShortlistCandidates = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'Invalid candidate IDs list' });
    }

    const updated = await service.bulkShortlistCandidates(ids, companyId);
    return res.status(200).json({ success: true, message: `${updated.length} candidates shortlisted successfully` });
  } catch (error) {
    next(error);
  }
};

const bulkRejectCandidates = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'Invalid candidate IDs list' });
    }

    const updated = await service.bulkRejectCandidates(ids, companyId);
    return res.status(200).json({ success: true, message: `${updated.length} candidates rejected successfully` });
  } catch (error) {
    next(error);
  }
};

const bulkMoveCandidatesStage = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const { ids, current_stage, stage } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, error: 'Invalid candidate IDs list' });
    }

    const updated = await service.bulkMoveCandidatesStage(ids, companyId, current_stage, stage);
    return res.status(200).json({ success: true, message: `${updated.length} candidates stage updated successfully` });
  } catch (error) {
    next(error);
  }
};

export {
  getCandidates,
  getCandidateById,
  shortlistCandidate,
  rejectCandidate,
  moveCandidateStage,
  exportCandidates,
  bulkShortlistCandidates,
  bulkRejectCandidates,
  bulkMoveCandidatesStage,
  updateCandidate
};
