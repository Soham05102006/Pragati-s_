
import { useEffect } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { jsPDF } from 'jspdf';

/* ---------- Avatar Colors ---------- */

const getAvatarBgColor = (avatar) => {
  const av = (avatar || "").toUpperCase();

  if (av === "RP") return "#1e88e5";
  if (av === "PS") return "#0284c7";
  if (av === "AK") return "#3f51b5";
  if (av === "SR") return "#00bcd4";
  if (av === "VS") return "#1565c0";

  return "#3b82f6";
};

/* ---------- Resume Generator (rezi-style, with sample fallback data) ---------- */

const SAMPLE = {
  phone: "+91 98765 43210",
  location: "New Delhi, India",
  degree: "Bachelor of Technology, Computer Science & Engineering",
  graduationYear: "2026",
  coursework:
    "Data Structures, Algorithms, DBMS, Operating Systems, Computer Networks, Machine Learning",
  skills: ["Python", "Java", "JavaScript", "C++", "SQL"],
  tools: "React, Node.js, Express, Tailwind CSS, Git, GitHub, Postman, VS Code",
  databases: "PostgreSQL, MySQL, MongoDB",
  languages: "English (advanced), Hindi (native)",
  experience: [
    {
      company: "TechNova Solutions, Remote",
      date: "Jun 2025 - Aug 2025",
      role: "Software Development Intern",
      bullets: [
        "Built REST APIs using Node.js and PostgreSQL, reducing response time by 30%",
        "Developed responsive React components used across the company dashboard",
      ],
    },
    {
      company: "CodeCraft Labs, New Delhi",
      date: "Jan 2025 - Mar 2025",
      role: "Web Development Intern",
      bullets: [
        "Designed and shipped 6 landing pages with React and Tailwind CSS",
        "Improved page load speed by 25% through code splitting and image optimization",
      ],
    },
    {
      company: "DataMinds Analytics, Remote",
      date: "May 2024 - Jul 2024",
      role: "Machine Learning Intern",
      bullets: [
        "Trained classification models in Python with 91% accuracy on a customer dataset",
        "Prepared data cleaning pipelines using Pandas and NumPy",
      ],
    },
  ],
  projects: [
    {
      title: "Smart Recruitment Portal",
      date: "Jan 2026",
      bullets: [
        "Built a full-stack hiring platform with candidate filtering, shortlisting and PDF export",
        "Used React, Express and PostgreSQL with JWT based authentication",
      ],
    },
    {
      title: "SkyPulse Weather App",
      date: "Oct 2025",
      bullets: [
        "Created a weather dashboard with live forecasts and charts using Open-Meteo and Chart.js",
        "Stored search history and user preferences in PostgreSQL",
      ],
    },
    {
      title: "Netflix Clone",
      date: "Aug 2025",
      bullets: [
        "Developed a streaming UI with movie browsing, search and watchlist features",
        "Implemented backend APIs with Express and PostgreSQL",
      ],
    },
  ],
  leadership: [
    {
      title: "Technical Lead, College Coding Club",
      date: "2024 - Present",
      bullets: [
        "Organized 5 coding workshops and a hackathon with 150+ participants",
      ],
    },
  ],
  certifications: [
    {
      certification_name: "Python for Data Science",
      issuing_organization: "NPTEL",
      issue_date: "Mar 2025",
    },
    {
      certification_name: "Full Stack Web Development",
      issuing_organization: "Coursera",
      issue_date: "Nov 2024",
    },
    {
      certification_name: "Oracle Certified Java Foundations Associate",
      issuing_organization: "Oracle",
      issue_date: "Jul 2024",
    },
  ],
};
const generateResumePdf = (candidate) => {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 20;
  const rightX = pageWidth - margin;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 15;

  let y = 28;

  const text = (v) => String(v ?? "").trim();
  const pick = (value, fallback) => (text(value) ? value : fallback);
  const pickArray = (value, fallback) =>
    Array.isArray(value) && value.length ? value : fallback;

  const ensure = (h = 6) => {
    if (y + h > bottomLimit) {
      doc.addPage();
      y = 20;
    }
  };

  const bulletDot = (x, yy) => {
    doc.setFillColor(0, 0, 0);
    doc.circle(x, yy - 1, 0.55, "F");
  };

  const addSection = (heading) => {
    ensure(14);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(heading.toUpperCase(), margin, y);
    y += 2;
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.3);
    doc.line(margin, y, rightX, y);
    y += 6;
  };

  const addRow = (left, right) => {
    ensure(6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(text(left), contentWidth - 32);
    doc.text(lines[0] || "", margin + 1.5, y);
    if (text(right)) doc.text(text(right), rightX - 1.5, y, { align: "right" });
    for (let i = 1; i < lines.length; i++) {
      y += 4.2;
      ensure(5);
      doc.text(lines[i], margin + 1.5, y);
    }
    y += 5;
  };

  const addItalic = (value) => {
    if (!text(value)) return;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.splitTextToSize(text(value), contentWidth - 10).forEach((line) => {
      ensure(5);
      doc.text(line, margin + 6, y);
      y += 4;
    });
    y += 1;
  };

  const addBullet = (value) => {
    if (!text(value)) return;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(text(value), contentWidth - 16);
    lines.forEach((line, i) => {
      ensure(5);
      if (i === 0) bulletDot(margin + 8, y);
      doc.text(line, margin + 12, y);
      y += 4;
    });
    y += 0.5;
  };

  const addLabelLine = (label, value) => {
    ensure(6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(label, margin + 1.5, y);
    const labelW = doc.getTextWidth(label);

    doc.setFont("helvetica", "normal");
    doc.splitTextToSize(value, contentWidth - labelW - 3).forEach((line, i) => {
      if (i > 0) {
        y += 4;
        ensure(5);
      }
      doc.text(line, margin + 1.5 + labelW, y);
    });
    y += 5;
  };

  /* ================= DATA (real data first, sample as fallback) ================= */

  const name = text(candidate.name) || "Candidate Name";
  const email =
    pick(candidate.email, `${name.toLowerCase().replace(/\s+/g, ".")}@example.com`);
  const phone = pick(candidate.phone, SAMPLE.phone);
  const location = pick(candidate.location, SAMPLE.location);
  const college = pick(candidate.college, "Pragati Institute of Technology");
  const degree = pick(candidate.degree, SAMPLE.degree);
  const gradYear = pick(candidate.graduationYear, SAMPLE.graduationYear);
  const skills = pickArray(candidate.skills, SAMPLE.skills);
  const experience = pickArray(candidate.experience, SAMPLE.experience);
  const projects = pickArray(candidate.projects, SAMPLE.projects);
  const certs = pickArray(candidate.certifications, SAMPLE.certifications);

  /* ================= HEADER ================= */

  doc.setFont("helvetica", "normal");
  doc.setFontSize(24);
  doc.setTextColor(0, 0, 0);
  doc.splitTextToSize(name, contentWidth).forEach((line) => {
    doc.text(line, margin + 1.5, y);
    y += 9;
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(
    [email, phone, location].map(text).join("  \u2022  "),
    margin + 1.5,
    y
  );
  y += 6;

  /* ================= EDUCATION ================= */

  addSection("Education");
  addRow(college, gradYear);
  addItalic(
    [text(degree), candidate.gpa ? `GPA: ${candidate.gpa} / 10.0` : "GPA: 8.5 / 10.0"]
      .filter(Boolean)
      .join(", ")
  );
addItalic(`Relevant coursework: ${SAMPLE.coursework}`);

  /* ================= PROFESSIONAL EXPERIENCE ================= */

  addSection("Professional Experience");
  experience.forEach((exp) => {
    addRow(exp.company, exp.date);
    addItalic(exp.role);
    (exp.bullets || []).forEach(addBullet);
  });

  /* ================= PROJECTS & EXTRACURRICULAR ================= */

  addSection("Projects & Extracurricular");
  projects.forEach((p) => {
    addRow(p.title, p.date);
    (p.bullets || []).forEach(addBullet);
  });
    SAMPLE.leadership.forEach((l) => {
    addRow(l.title, l.date);
    (l.bullets || []).forEach(addBullet);
  });

  /* ================= CERTIFICATIONS ================= */

  addSection("Certifications");
  certs.forEach((cert) => {
    addRow(cert.certification_name, cert.issue_date);
    addItalic(cert.issuing_organization);
    if (cert.credential_id) addBullet(`Credential ID: ${cert.credential_id}`);
    if (cert.credential_url) addBullet(`Credential URL: ${cert.credential_url}`);
    if (cert.expiry_date) addBullet(`Expiry Date: ${cert.expiry_date}`);
  });

  /* ================= SKILLS ================= */

    addSection("Skills");
  addLabelLine("Programming languages: ", skills.join(", "));
  addLabelLine("Frameworks / tools: ", SAMPLE.tools);
  addLabelLine("Databases: ", SAMPLE.databases);
  addLabelLine("Languages: ", SAMPLE.languages);

  /* ================= SAVE ================= */

  const safeName = name.replace(/[^a-z0-9_-]/gi, "_");
  doc.save(`${safeName}_resume.pdf`);
};

/* ---------- Candidate Drawer Component ---------- */

export const CandidateDrawer = ({
  isOpen,
  candidate,
  onClose,
  onShortlist,
  onReject,
  isUpdating,
  inline = false
}) => {

  /* Handle ESC key to close drawer */

  useEffect(() => {
    const handleEscKey = (event) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscKey);

      return () => {
        document.removeEventListener('keydown', handleEscKey);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen || !candidate) return null;

  /* Download Resume */

  const handleDownloadResume = () => {
    if (!candidate) return;

    try {
      generateResumePdf(candidate);

      toast.success(
        "Candidate profile PDF downloaded successfully!"
      );
    } catch (error) {
      console.error("Resume PDF generation failed:", error);

      toast.error(
        "Unable to generate the PDF. Please try again."
      );
    }
  };

  /* Candidate Drawer Content */

  const content = (
    <div className={inline ? 'p-6 space-y-6' : 'p-8 space-y-8'}>

      {/* Candidate Header */}

      <div className="flex items-center gap-4 relative pr-8">

        <div
          className="h-16 w-16 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-md shrink-0"
          style={{
            backgroundColor: getAvatarBgColor(candidate.avatar)
          }}
        >
          {candidate.avatar}
        </div>

        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {candidate.name}
          </h2>

          <div className="flex items-center gap-1.5 text-gray-500 text-sm mt-1 font-medium">
            <span className="text-gray-400">🎓</span>
            <span>{candidate.college}</span>
          </div>
        </div>

      </div>

      {/* Skills Tags */}

      {candidate.skills && candidate.skills.length > 0 && (
        <div className="flex flex-wrap gap-2">

          {candidate.skills.map((skill, idx) => (
            <span
              key={idx}
              className="px-3 py-1 bg-blue-50 text-blue-600 text-xs rounded-full font-semibold border border-blue-100/50"
            >
              {skill}
            </span>
          ))}

        </div>
      )}

      {/* Contact Information */}

      <div className="space-y-4">

        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
          Contact Information
        </h3>

        <div className="space-y-3">

          <div className="flex items-center gap-3 text-sm text-gray-700 font-medium">
            <span className="text-gray-400 text-base">✉️</span>
            <span className="break-all">{candidate.email}</span>
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-700 font-medium">
            <span className="text-gray-400 text-base">📞</span>
            <span>{candidate.phone}</span>
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-700 font-medium">
            <span className="text-gray-400 text-base">📍</span>
            <span>{candidate.location}</span>
          </div>

        </div>
      </div>

      {/* Academic Details */}

      <div>

        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">
          Academic Details
        </h3>

        <div className="bg-gray-50 rounded-lg p-5 space-y-4">

          <div className="flex justify-between items-center text-sm font-medium">
            <span className="text-gray-500">GPA</span>
            <span className="text-gray-950 font-semibold">
              {candidate.gpa}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm font-medium">
            <span className="text-gray-500">Degree</span>
            <span className="text-gray-950 font-semibold">
              {candidate.degree}
            </span>
          </div>

          <div className="flex justify-between items-center text-sm font-medium">
            <span className="text-gray-500">Graduation Year</span>
            <span className="text-gray-950 font-semibold">
              {candidate.graduationYear}
            </span>
          </div>

        </div>
      </div>

      {/* Certifications */}

      <div className="mb-6">

        <h3 className="text-lg font-semibold text-gray-900 mb-3">
          Certifications
        </h3>

        {candidate.certifications && candidate.certifications.length > 0 ? (

          <div className="space-y-3">

            {candidate.certifications.map((certification) => (

              <div
                key={certification.id}
                className="border border-gray-200 rounded-lg p-4"
              >

                <h4 className="font-semibold text-gray-900">
                  {certification.certification_name}
                </h4>

                {certification.issuing_organization && (
                  <p className="text-sm text-gray-600 mt-1">
                    Issued by: {certification.issuing_organization}
                  </p>
                )}

                {certification.issue_date && (
                  <p className="text-sm text-gray-600 mt-1">
                    Issue Date: {certification.issue_date}
                  </p>
                )}

                {certification.expiry_date && (
                  <p className="text-sm text-gray-600 mt-1">
                    Expiry Date: {certification.expiry_date}
                  </p>
                )}

                {certification.credential_id && (
                  <p className="text-sm text-gray-600 mt-1">
                    Credential ID: {certification.credential_id}
                  </p>
                )}

                {certification.credential_url && (
                  <a
                    href={certification.credential_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-sm text-blue-600 hover:underline mt-2"
                  >
                    View Credential
                  </a>
                )}

              </div>
            ))}

          </div>

        ) : (

          <div className="border border-dashed border-gray-300 rounded-lg p-4 text-center">
            <p className="text-sm text-gray-500">
              No certifications available.
            </p>
          </div>

        )}

      </div>

      {/* Assessment Score */}

      <div>

        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">
          Assessment Score
        </h3>

        <div
          className="rounded-xl p-8 text-center text-white shadow-lg hover:shadow-xl transition-shadow"
          style={{ backgroundColor: '#38bdf8' }}
        >

          <div className="text-5xl font-bold text-white">
            {candidate.score}%
          </div>

          <div className="text-sm font-medium text-white/95 mt-3">
            Overall Score
          </div>

        </div>
      </div>

      {/* Resume Download */}

      <div>

        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">
          Resume
        </h3>

        <button
          onClick={handleDownloadResume}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-gray-700 font-semibold hover:border-gray-300 cursor-pointer"
        >
          <Download size={20} />
          <span>Download Resume</span>
        </button>

      </div>

      {/* Interview Feedback */}

      <div>

        <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">
          Interview Feedback
        </h3>

        <div className="bg-amber-50 border border-amber-100 rounded-lg p-5">

          <p className="text-sm text-gray-700 leading-relaxed">
            {candidate.feedback}
          </p>

        </div>
      </div>

      {/* Action Buttons */}

      <div
        className={`sticky bottom-0 bg-white border-t border-gray-100 ${
          inline ? '-mx-6 px-6' : '-mx-8 px-8'
        } py-6 flex gap-3`}
      >

        <button
          onClick={() => onReject(candidate.id)}
          disabled={isUpdating}
          className="flex-1 px-4 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:border-gray-400 hover:bg-gray-50 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-base"
        >
          Reject
        </button>

        <button
          onClick={() => onShortlist(candidate.id)}
          disabled={isUpdating}
          className="flex-1 px-4 py-3 text-white rounded-lg hover:opacity-90 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-base shadow-lg hover:shadow-xl"
          style={{ backgroundColor: '#3b82f6' }}
        >
          Shortlist
        </button>

      </div>

    </div>
  );

  /* Inline Drawer */

  if (inline) {
    return (

      <div className="w-full bg-white h-[calc(100vh-110px)] overflow-y-auto relative">

        <button
          onClick={onClose}
          type="button"
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors duration-150 flex items-center justify-center bg-white border border-gray-100"
          style={{ zIndex: 100 }}
          aria-label="Close candidate details"
        >
          <span className="text-gray-600 text-xl font-light leading-none">
            ×
          </span>
        </button>

        {content}

      </div>
    );
  }

  /* Normal Drawer */

  return (

    <>

      {/* Overlay */}

      <div
        className="fixed inset-0 bg-black bg-opacity-40 z-40 transition-all duration-200"
        onClick={onClose}
      />

      {/* Drawer */}

      <div className="responsive-drawer fixed right-0 top-[68px] h-[calc(100vh-68px)] w-96 bg-white shadow-2xl z-50 overflow-y-auto animate-slideIn">

        <button
          onClick={onClose}
          type="button"
          className="absolute top-4 right-4 p-3 hover:bg-gray-100 rounded-full transition-colors duration-150 flex items-center justify-center bg-white"
          style={{ zIndex: 100 }}
          aria-label="Close candidate details"
        >
          <span className="text-gray-600 text-2xl font-light leading-none">
            ×
          </span>
        </button>

        {content}

      </div>

    </>

  );
};
