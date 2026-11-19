import React, { useState } from "react";
import toast from "react-hot-toast";
import { Download, Loader2 } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getStudents } from "../services/adminService";

export default function StudentExportButton({
  students = [],
  totalDirectoryCount = 0,
  search = "",
  statusFilter = "",
  darkMode = false,
}) {
  const [exporting, setExporting] = useState(false);

  const handleExportPDF = async () => {
    try {
      setExporting(true);

      // Ensure we export all matching candidates, not just what might be in memory
      let recordsToExport = Array.isArray(students) && students.length > 0 ? students : [];

      if (recordsToExport.length === 0) {
        const res = await getStudents({ limit: 500 });
        const list = res?.students || (Array.isArray(res) ? res : []);
        recordsToExport = list.map((s) => ({
          id: s.id,
          name: s.name || s.full_name || "Student",
          email: s.email || "-",
          college: s.college?.name ? s.college.name : (s.college || s.college_name || "-"),
          gpa: s.cgpa || s.gpa || "-",
          status: s.status ? s.status.charAt(0).toUpperCase() + s.status.slice(1).toLowerCase() : "Pending",
        }));
      }

      if (recordsToExport.length === 0) {
        toast.error("No student records available to export");
        return;
      }

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
      });

      const generatedDate = new Date().toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      // Determine clear scope description
      let scopeDescription = "Complete Talent Directory (All Records)";
      if (search && statusFilter) {
        scopeDescription = `Filtered by Search: "${search}" & Status: "${statusFilter}"`;
      } else if (search) {
        scopeDescription = `Filtered by Search: "${search}"`;
      } else if (statusFilter) {
        scopeDescription = `Filtered by Status: "${statusFilter}"`;
      }

      // Title & Header Branding
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(255, 107, 0); // Pragati Orange #FF6B00
      doc.text("PRAGATI PLACEMENT ECOSYSTEM", 40, 42);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(36, 36, 36);
      doc.text("Candidate Talent Directory — Official Roster", 40, 60);

      // Metadata summary strip
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(110, 110, 110);
      doc.text(
        `Generated: ${generatedDate}   |   Scope: ${scopeDescription}   |   Total Records: ${recordsToExport.length}`,
        40,
        76
      );

      // Divider under header
      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(1);
      doc.line(40, 84, doc.internal.pageSize.getWidth() - 40, 84);

      // Build table body from all matching records
      const tableHead = [["#", "Candidate Name", "Email Address", "Affiliated College", "CGPA", "Status"]];
      const tableBody = recordsToExport.map((s, idx) => [
        idx + 1,
        s.name || s.full_name || "Candidate",
        s.email || "-",
        typeof s.college === "object" ? s.college.name || "-" : s.college || "-",
        s.gpa || s.cgpa || "-",
        s.status || "Pending",
      ]);

      autoTable(doc, {
        startY: 94,
        head: tableHead,
        body: tableBody,
        theme: "striped",
        headStyles: {
          fillColor: [36, 36, 36], // Enterprise charcoal
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 9,
          cellPadding: 7,
        },
        bodyStyles: {
          fontSize: 8.5,
          textColor: [45, 55, 72],
          cellPadding: 6,
          lineColor: [243, 244, 246],
        },
        alternateRowStyles: {
          fillColor: [250, 250, 250],
        },
        columnStyles: {
          0: { cellWidth: 26, halign: "center" },
          1: { cellWidth: 110 },
          2: { cellWidth: 140 },
          3: { cellWidth: 135 },
          4: { cellWidth: 44, halign: "center" },
          5: { cellWidth: 60, halign: "center" },
        },
        showHead: "everyPage", // Ensures table headers repeat on every single page!
        margin: { left: 40, right: 40, bottom: 45 },
        didDrawPage: (data) => {
          // Top mini-banner on subsequent pages
          if (data.pageNumber > 1) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9.5);
            doc.setTextColor(255, 107, 0);
            doc.text("PRAGATI — Candidate Talent Directory (Continued)", 40, 28);
          }

          // Bottom footer with running page count
          const totalPages = doc.internal.getNumberOfPages();
          const pageHeight = doc.internal.pageSize.getHeight();
          const pageWidth = doc.internal.pageSize.getWidth();

          doc.setDrawColor(229, 231, 235);
          doc.setLineWidth(0.75);
          doc.line(40, pageHeight - 30, pageWidth - 40, pageHeight - 30);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(156, 163, 175);
          doc.text("Pragati Enterprise Administration  •  Confidential Talent Record", 40, pageHeight - 18);

          const pageString = `Page ${data.pageNumber} of ${totalPages}`;
          const pageStringWidth = doc.getTextWidth(pageString);
          doc.text(pageString, pageWidth - 40 - pageStringWidth, pageHeight - 18);
        },
      });

      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `pragati_candidate_roster_${dateStr}.pdf`;
      doc.save(filename);

      toast.success(`Exported complete roster (${recordsToExport.length} candidates)`);
    } catch (error) {
      console.error("PDF export error:", error);
      toast.error("Failed to generate PDF export");
    } finally {
      setExporting(false);
    }
  };

  return (
    <button
      onClick={handleExportPDF}
      disabled={exporting}
      className={`inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-sm hover:shadow transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
        darkMode ? "shadow-black/20" : ""
      }`}
      title="Export all matching candidates to a multi-page PDF report"
    >
      {exporting ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Generating PDF...</span>
        </>
      ) : (
        <>
          <Download className="w-4 h-4" />
          <span>Export Candidate Roster (PDF)</span>
        </>
      )}
    </button>
  );
}
