import { pool } from '../../../config/db.js';
import { resolveUserIntId } from '../../../utils/userResolver.js';
import * as offerService from '../services/companyOffer.service.js';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const LOGO_URL =
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSToh92hrmdSArRhJsxdwgq2EYT6XOXBRWKnrzOb6xZ9g&s=10';

let logoCache = null;
const getLogo = async () => {
  if (logoCache) return logoCache;
  try {
    // Preferred: a local copy of the logo (more reliable than a Google thumbnail URL)
    const localPath = path.join(process.cwd(), 'assets', 'uptoskills-logo.png');
    if (fs.existsSync(localPath)) {
      logoCache = fs.readFileSync(localPath);
      return logoCache;
    }
    const resp = await fetch(LOGO_URL); // Node 18+
    if (!resp.ok) throw new Error('Logo download failed');
    logoCache = Buffer.from(await resp.arrayBuffer());
    return logoCache;
  } catch (err) {
    return null; // fall back to text
  }
};

const formatPackage = (pkg) => {
  if (pkg === null || pkg === undefined || String(pkg).trim() === '') return 'N/A';
  return `${String(pkg).replace(/lpa/i, '').trim()} LPA`;
};

const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

const getCompanyId = async (req) => {
  if (!req.user) return null;
  const userId = req.user.id || req.user.userId;
  const intUserId = await resolveUserIntId(userId);
  if (!intUserId) return null;
  try {
    const result = await pool.query('SELECT id FROM companies WHERE user_id = $1', [intUserId]);
    return result.rows[0]?.id || intUserId;
  } catch (err) {
    return intUserId;
  }
};

export const createOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.createOffer(companyId, req.body);
    return res.status(201).json({
      success: true,
      message: "Offer generated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const getOffers = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offers = await offerService.getOffers(companyId);
    return res.status(200).json({
      success: true,
      data: offers,
    });
  } catch (error) {
    next(error);
  }
};

export const getOfferById = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.getOfferById(req.params.id, companyId);
    if (!offer) {
      return res.status(404).json({
        success: false,
        message: "Offer not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.updateOffer(
      req.params.id,
      req.body,
      companyId
    );

    if (!offer) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer updated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};
export const updateOfferStatus = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const offer = await offerService.updateOfferStatus(
      req.params.id,
      req.body,
      companyId
    );

    if (!offer) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer status updated successfully",
      data: offer,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteOffer = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const deleted = await offerService.deleteOffer(req.params.id, companyId);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Offer not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: "Offer deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

export const downloadOfferLetter = async (req, res, next) => {
  try {
    const companyId = await getCompanyId(req);
    if (!companyId) {
      return res.status(403).json({ success: false, error: 'Company profile not found' });
    }

    const result = await offerService.getOfferDataForPDF(req.params.id, companyId);
    if (!result) {
      return res.status(404).json({ success: false, message: 'Offer not found' });
    }

    const { filename, offer } = result;
    const companyName = offer.companyName || 'Company';
    const candidateName = offer.candidateName || 'Candidate';
    const role = offer.role || 'N/A';
    const dateStr = formatDate(offer.createdAt || new Date());
    const joiningDate = offer.joiningDate ? formatDate(offer.joiningDate) : 'a date to be decided';
    const logo = await getLogo();

    const doc = new PDFDocument({ size: 'A4', margin: 56 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);

    const left = 56;
    const right = doc.page.width - 56;
    const width = right - left;

    // ---- Header: logo ----
    if (logo) {
      try {
        doc.image(logo, left, 40, { fit: [160, 55] });
      } catch (e) {
        doc.font('Helvetica-Bold').fontSize(22).fillColor('#2563eb').text(companyName, left, 50);
      }
    } else {
      doc.font('Helvetica-Bold').fontSize(22).fillColor('#2563eb').text(companyName, left, 50);
    }
    doc.moveTo(left, 105).lineTo(right, 105).lineWidth(1.5).strokeColor('#2563eb').stroke();

    // ---- Date (left) & Ref No (right) ----
    doc.font('Helvetica').fontSize(10).fillColor('#475569');
    doc.text(`Date: ${dateStr}`, left, 120, { width, align: 'left', lineBreak: false });
    doc.text(`Ref No: ${offer.offerLetterNumber || 'N/A'}`, left, 120, {
      width, align: 'right', lineBreak: false,
    });

    // ---- Body ----
    const para = { width, lineGap: 4, align: 'justify' };

    doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a')
      .text(`Dear ${candidateName},`, left, 155, { width });
    doc.moveDown(0.8);

    doc.font('Helvetica').fontSize(10.5).fillColor('#1e293b');

    doc.text(
      `We are pleased to offer you the position of ${role} at ${companyName}. ` +
      `We were impressed by your skills, your approach to problem solving and the potential ` +
      `you showed during our selection process, and we are excited to have you join our team.`,
      left, doc.y, para
    );
    doc.moveDown(0.8);

    doc.text(
      `Your annual compensation package will be ${formatPackage(offer.package)}, ` +
      `subject to applicable statutory deductions and company policies. ` +
      `Your expected date of joining is ${joiningDate}. ` +
      `Further details regarding your role, responsibilities, working hours and reporting ` +
      `manager will be shared with you at the time of onboarding.`,
      left, doc.y, para
    );
    doc.moveDown(0.8);

    doc.text(
      `On the day of joining, you are requested to bring the original copies of your ` +
      `educational certificates, a valid government-issued photo ID, address proof and any ` +
      `previous employment documents for verification. This offer is subject to the ` +
      `successful verification of your documents and background details.` +
      (offer.candidateEmail
        ? ` All further communication regarding this offer will be sent to ${offer.candidateEmail}.`
        : ''),
      left, doc.y, para
    );
    doc.moveDown(0.8);

    doc.text(
      `Please confirm your acceptance of this offer by the date communicated by our HR team. ` +
      `If you have any questions about the offer or the joining process, feel free to reach out ` +
      `to us. We look forward to having you on board and wish you a successful and rewarding ` +
      `career with ${companyName}.`,
      left, doc.y, para
    );
    doc.moveDown(1.8);

    doc.text('Best Regards,', left, doc.y, { width });
    doc.font('Helvetica-Bold').text(`${companyName} Hiring Team`, left, doc.y, { width });

    // ---- Footer (margin zeroed so PDFKit doesn't create a blank page) ----
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor('#94a3b8')
      .text('This is a system generated offer letter.', left, doc.page.height - 40, {
        width, align: 'center', lineBreak: false,
      });

    doc.end();
  } catch (error) {
    next(error);
  }
<<<<<<< HEAD
};
=======
};

>>>>>>> bf804061d340adb31655571b69466676b8770834
