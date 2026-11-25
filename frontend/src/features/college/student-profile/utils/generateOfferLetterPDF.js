import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Creates a jsPDF document instance compatible with both CJS and ESM bundling.
 */
const createDocumentInstance = (options) => {
  if (typeof jsPDF === "function") {
    return new jsPDF(options);
  }
  if (jsPDF && typeof jsPDF.default === "function") {
    return new jsPDF.default(options);
  }
  if (jsPDF && typeof jsPDF.jsPDF === "function") {
    return new jsPDF.jsPDF(options);
  }
  throw new Error("jsPDF constructor is not available");
};

/**
 * Applies table generation to the document, with fallback to native jsPDF drawing
 * if jspdf-autotable plugin fails to bind in the browser/Vite bundle.
 */
const applyTable = (doc, options) => {
  try {
    if (typeof autoTable === "function") {
      autoTable(doc, options);
      return;
    }
    if (autoTable && typeof autoTable.default === "function") {
      autoTable.default(doc, options);
      return;
    }
    if (autoTable && typeof autoTable.autoTable === "function") {
      autoTable.autoTable(doc, options);
      return;
    }
    if (typeof doc.autoTable === "function") {
      doc.autoTable(options);
      return;
    }
  } catch (err) {
    console.warn("jspdf-autotable call failed, falling back to primitive renderer:", err);
  }

  // Robust manual fallback table
  let currentY = options.startY || 115;
  const leftMargin = 15;
  const tableWidth = 180;
  const rowHeight = 7.5;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(leftMargin, currentY, tableWidth, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Employment Parameter", leftMargin + 4, currentY + 5.5);
  doc.text("Offer Details", leftMargin + 65, currentY + 5.5);
  currentY += 8;

  // Body
  if (options.body && Array.isArray(options.body)) {
    options.body.forEach(([param, val], idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(leftMargin, currentY, tableWidth, rowHeight, "F");
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(String(param || ""), leftMargin + 4, currentY + 5);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      doc.text(String(val || ""), leftMargin + 65, currentY + 5);
      currentY += rowHeight;
    });
  }

  doc.lastAutoTable = { finalY: currentY };
};

/**
 * Generates an official, branded employment offer letter PDF
 * for a placed student and triggers browser download.
 *
 * @param {Object} student - Student profile object
 * @param {Object} offer - Job offer record
 * @returns {boolean} Success status
 */
export const generateOfferLetterPDF = (student = {}, offer = {}) => {
  try {
    const doc = createDocumentInstance({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const studentName = student.name || "Student Candidate";
    const enrollmentNo = student.enrollmentNo || "N/A";
    const department = student.department || "Engineering";
    const course = student.course || "B.Tech";
    const batch = student.batch || "2026";
    const company = offer.company || "Hiring Partner";
    const role = offer.role || "Graduate Trainee";
    const ctc = offer.ctc || "As Per Norms";
    const issueDate = new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const refNo = `PRG-OFFER-${Date.now().toString().slice(-6)}-${student.id || "01"}`;

    // ── Header Banner ────────────────────────────────────────────────────────
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 210, 38, "F");

    // Brand accent line
    doc.setFillColor(255, 109, 52); // brand orange #ff6d34
    doc.rect(0, 38, 210, 2.5, "F");

    // Header Title
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("PRAGATI TRAINING & PLACEMENT CELL", 15, 16);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225); // slate-300
    doc.text("CAMPUS RECRUITMENT & CORPORATE RELATIONS DIVISION", 15, 23);
    doc.text("Official Employment Verification & Offer Record", 15, 28);

    // Reference & Date (Right aligned)
    doc.setFontSize(8);
    doc.setTextColor(226, 232, 240);
    doc.text(`Ref: ${refNo}`, 195, 16, { align: "right" });
    doc.text(`Date: ${issueDate}`, 195, 23, { align: "right" });

    // ── Candidate Address Block ─────────────────────────────────────────────
    let y = 50;
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("EMPLOYMENT OFFER & SELECTION CERTIFICATE", 15, y);

    y += 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105); // slate-600

    doc.text(`To:`, 15, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${studentName}`, 22, y);

    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`Enrollment Number: ${enrollmentNo}`, 15, y);
    doc.text(`Course: ${course} (${department})`, 105, y);

    y += 5;
    doc.text(`Batch Cohort: Class of ${batch}`, 15, y);
    doc.text(`Academic Standing: CGPA ${Number(student.cgpa || 0).toFixed(2)}`, 105, y);

    // Divider line
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(15, y, 195, y);

    // ── Formal Salutation & Body ─────────────────────────────────────────────
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);

    const introText =
      `We are pleased to formally issue this Employment Offer Letter on behalf of ${company}. ` +
      `Following the successful conclusion of the campus recruitment process, technical assessments, and interview rounds, ` +
      `we hereby certify that you have been selected for the position detailed below.`;

    const splitIntro = doc.splitTextToSize(introText, 180);
    doc.text(splitIntro, 15, y);
    y += splitIntro.length * 4.5 + 4;

    // ── Terms of Employment Table ────────────────────────────────────────────
    applyTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      theme: "striped",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 9,
        fontStyle: "bold",
        halign: "left",
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [51, 65, 85],
        cellPadding: 3,
      },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 60, textColor: [15, 23, 42] },
        1: { cellWidth: 120 },
      },
      head: [["Employment Parameter", "Offer Details"]],
      body: [
        ["Hiring Organization", company],
        ["Designated Role / Title", role],
        ["Annual Compensation (CTC)", ctc],
        ["Employment Type", "Full-Time Campus Placement"],
        ["Joining Location", offer.location || "As assigned by employer"],
        ["Selection Status", offer.status === "Placed" ? "Accepted & Institutional Record Verified" : "Offer Extended"],
        ["Verification Authority", "Pragati Central Placement Administration"],
      ],
    });

    const tableFinalY = doc.lastAutoTable?.finalY ?? (y + 55);
    y = tableFinalY + 8;

    // ── Institutional Endorsement & Terms ────────────────────────────────────
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);

    const endorsementText =
      "This document serves as an authorized institutional certificate confirming the student's campus placement offer. " +
      "The terms of appointment, detailed salary break-up, statutory benefits, and reporting schedule are governed by " +
      "the employer's master service agreement. Acceptance has been registered on the institutional placement portal.";

    const splitEndorsement = doc.splitTextToSize(endorsementText, 180);
    doc.text(splitEndorsement, 15, y);
    y += splitEndorsement.length * 4.2 + 14;

    // ── Signatures Section ───────────────────────────────────────────────────
    if (y > 240) {
      doc.addPage();
      y = 30;
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.5);

    // Left: Candidate
    doc.line(15, y, 75, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Candidate Signature", 15, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(studentName, 15, y + 8.5);
    doc.text(`Enr: ${enrollmentNo}`, 15, y + 12);

    // Right: Placement Officer
    doc.line(135, y, 195, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Head of Corporate Relations & TPO", 135, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Pragati Placement Directorate", 135, y + 8.5);
    doc.text("Authorized Signatory", 135, y + 12);

    // ── Official Footer ──────────────────────────────────────────────────────
    const pageCount = typeof doc.getNumberOfPages === "function"
      ? doc.getNumberOfPages()
      : (doc.internal?.getNumberOfPages ? doc.internal.getNumberOfPages() : 1);

    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.setDrawColor(226, 232, 240);
      doc.line(15, 282, 195, 282);
      doc.text(
        "Confidential • Generated via Pragati Placement Management System • Valid with Institutional Verification",
        15,
        287
      );
      doc.text(`Page ${i} of ${pageCount}`, 195, 287, { align: "right" });
    }

    // ── Download File ────────────────────────────────────────────────────────
    const safeStudentName = String(studentName).replace(/[^a-zA-Z0-9]/g, "_");
    const safeCompany = String(company).replace(/[^a-zA-Z0-9]/g, "_");
    const filename = `Offer_Letter_${safeStudentName}_${safeCompany}.pdf`;

    let downloaded = false;
    // Primary: Blob URL download via hidden anchor (bulletproof in modern Chrome/Firefox/Safari/Edge)
    if (typeof window !== "undefined" && typeof document !== "undefined" && typeof URL?.createObjectURL === "function") {
      try {
        const blob = doc.output("blob");
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.style.display = "none";
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(blobUrl);
        }, 500);
        downloaded = true;
      } catch (blobErr) {
        console.warn("Blob download failed, falling back to doc.save():", blobErr);
      }
    }

    if (!downloaded) {
      doc.save(filename);
    }

    return true;
  } catch (err) {
    console.error("Failed to generate Offer Letter PDF:", err);
    throw err;
  }
};

export default generateOfferLetterPDF;
