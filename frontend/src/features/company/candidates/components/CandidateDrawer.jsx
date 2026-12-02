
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

/* ---------- Resume Generator ---------- */

const generateResumePdf = (candidate) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const rightX = pageWidth - margin;
  const contentWidth = rightX - margin;
  const bottomLimit = pageHeight - 16;
  let y = 22;

  const clean = (value) => {
    if (value === null || value === undefined) return '';
    if (Array.isArray(value)) return value.map(clean).filter(Boolean).join(', ');
    if (typeof value === 'object') return '';
    return String(value).trim();
  };

  const first = (...values) => values.map(clean).find(Boolean) || '';
  const asArray = (value) => Array.isArray(value) ? value.filter(Boolean) : [];
  const dateOf = (item) => first(item?.date, item?.duration, item?.period, item?.issue_date, item?.graduationYear);
  const addPageIfNeeded = (height = 5) => {
    if (y + height > bottomLimit) {
      doc.addPage();
      y = 18;
    }
  };
  const setText = (font = 'normal', size = 8.5) => {
    doc.setFont('helvetica', font);
    doc.setFontSize(size);
    doc.setTextColor(0, 0, 0);
  };
  const writeWrapped = (value, x, maxWidth, lineHeight = 4) => {
    const valueText = clean(value);
    if (!valueText) return;
    const lines = doc.splitTextToSize(valueText, maxWidth);
    lines.forEach((line) => {
      addPageIfNeeded(lineHeight + 1);
      doc.text(line, x, y);
      y += lineHeight;
    });
  };
  const addSection = (heading) => {
    addPageIfNeeded(13);
    y += 3;
    setText('normal', 8.5);
    doc.text(heading.toUpperCase(), margin, y);
    y += 2.2;
    doc.setDrawColor(70, 70, 70);
    doc.setLineWidth(0.25);
    doc.line(margin, y, rightX, y);
    y += 5.5;
  };
  const addRow = (left, right = '') => {
    if (!clean(left) && !clean(right)) return;
    addPageIfNeeded(6);
    setText('bold', 8.7);
    const rightText = clean(right);
    const rightWidth = rightText ? doc.getTextWidth(rightText) : 0;
    const leftWidth = Math.max(30, contentWidth - (rightWidth ? rightWidth + 5 : 0));
    const lines = doc.splitTextToSize(clean(left), leftWidth);
    doc.text(lines[0] || '', margin + 1, y);
    if (rightText) doc.text(rightText, rightX - 1, y, { align: 'right' });
    y += 4.2;
    for (let i = 1; i < lines.length; i++) {
      addPageIfNeeded(5);
      doc.text(lines[i], margin + 1, y);
      y += 4.2;
    }
  };
  const addSubline = (value, italic = true) => {
    if (!clean(value)) return;
    addPageIfNeeded(5);
    setText(italic ? 'italic' : 'normal', 8);
    writeWrapped(value, margin + 5, contentWidth - 7, 3.9);
    y += 0.5;
  };
  const addBullet = (value) => {
    if (!clean(value)) return;
    const lines = doc.splitTextToSize(clean(value), contentWidth - 13);
    lines.forEach((line, index) => {
      addPageIfNeeded(5);
      if (index === 0) {
        doc.setFillColor(0, 0, 0);
        doc.circle(margin + 7, y - 1, 0.45, 'F');
      }
      setText('normal', 8);
      doc.text(line, margin + 11, y);
      y += 3.9;
    });
    y += 0.4;
  };
  const getBullets = (item) => {
    const raw = first(item?.bullets, item?.responsibilities, item?.description, item?.details, item?.summary);
    if (Array.isArray(item?.bullets)) return item.bullets.map(clean).filter(Boolean);
    if (Array.isArray(item?.responsibilities)) return item.responsibilities.map(clean).filter(Boolean);
    return raw ? raw.split(/\n|\r|•/).map((part) => part.replace(/^[-*\s]+/, '').trim()).filter(Boolean) : [];
  };

  // Missing profile fields are filled with clearly illustrative demo content,
  // so the downloaded PDF looks complete while real candidate data takes priority.
  const name = first(candidate?.name, 'Sample Candidate');
  const email = first(candidate?.email, 'candidate@example.com');
  const phone = first(candidate?.phone, '+91 98765 43210');
  const location = first(candidate?.location, candidate?.city, candidate?.address, 'New Delhi, India');
  const college = first(candidate?.college, candidate?.institution, candidate?.university, 'ABC Institute of Technology');
  const degree = first(candidate?.degree, candidate?.course, candidate?.qualification, 'B.Tech in Computer Science and Engineering');
  const graduationYear = first(candidate?.graduationYear, candidate?.graduation_year, candidate?.passingYear, '2026');
  const gpa = first(candidate?.gpa, candidate?.cgpa, candidate?.percentage, '8.2/10');
  const coursework = first(candidate?.relevantCoursework, candidate?.coursework, candidate?.relevant_coursework, 'Data Structures and Algorithms, Database Management Systems, Operating Systems, Computer Networks');
  const experience = asArray(candidate?.experience || candidate?.workExperience || candidate?.work_experience).length
    ? asArray(candidate?.experience || candidate?.workExperience || candidate?.work_experience)
    : [{ company: 'Tech Solutions Pvt. Ltd.', role: 'Software Developer Intern', location: 'Remote', date: 'Jan 2026 – Apr 2026', bullets: ['Developed and tested responsive application features using React and JavaScript.', 'Integrated REST APIs and collaborated with team members to resolve application issues.', 'Improved code readability by creating reusable components and documenting key workflows.'] }];
  const projects = asArray(candidate?.projects).length ? asArray(candidate?.projects) : [
    { title: 'Student Management System', date: '2025', technologies: 'Python, Flask, MySQL, HTML, CSS', bullets: ['Built a web application to manage student records, courses, and academic information.', 'Implemented CRUD operations and database connectivity with input validation.'] },
    { title: 'Personal Portfolio Website', date: '2025', technologies: 'React, JavaScript, Tailwind CSS', bullets: ['Created a responsive portfolio to present technical skills and project work.', 'Designed reusable UI components and optimized layouts for mobile and desktop screens.'] }
  ];
  const certifications = asArray(candidate?.certifications).length ? asArray(candidate?.certifications) : [
    { certification_name: 'Python Programming', issuing_organization: 'Example Learning Platform', issue_date: '2025' },
    { certification_name: 'Introduction to Cloud Computing', issuing_organization: 'Example Learning Platform', issue_date: '2025' }
  ];
  const extracurricular = asArray(candidate?.extracurricular || candidate?.activities || candidate?.leadership).length
    ? asArray(candidate?.extracurricular || candidate?.activities || candidate?.leadership)
    : [{ title: 'Technical Team Volunteer', date: '2024 – 2025', bullets: ['Supported the organization of college technical events and student activities.'] }];
  const skills = candidate?.skills && (Array.isArray(candidate.skills) ? candidate.skills.length : Object.keys(candidate.skills).length)
    ? candidate.skills
    : { 'Programming Languages': 'Python, JavaScript, SQL', 'Frameworks & Tools': 'React, Node.js, Flask, Git, GitHub', 'Databases': 'MySQL, MongoDB' };
  const languages = first(candidate?.languages, 'English, Hindi');

  // Header: name and contact details, matching the supplied one-column resume.
  setText('normal', 23);
  writeWrapped(name, margin + 1, contentWidth - 2, 8.5);
  const contact = [email, phone, location].filter(Boolean).join('  •  ');
  addPageIfNeeded(6);
  setText('bold', 8);
  writeWrapped(contact, margin + 1, contentWidth - 2, 4.2);
  y += 2;
  setText('italic', 6.5);
  doc.setTextColor(110, 110, 110);
  doc.text('Illustrative sample content is used wherever candidate details are unavailable.', margin + 1, y);
  y += 3;

  // Education
  if (college || degree || graduationYear || gpa || coursework) {
    addSection('Education');
    addRow(college || degree || 'Education', graduationYear);
    const educationDetails = [degree, gpa ? `GPA: ${gpa}` : ''].filter(Boolean).join(', ');
    if (educationDetails) addSubline(educationDetails);
    if (coursework) addSubline(`Relevant coursework: ${coursework}`, false);
  }

  // Professional Experience
  if (experience.length) {
    addSection('Professional Experience');
    experience.forEach((item) => {
      addRow(first(item.company, item.organization, item.employer, item.title, item.role), dateOf(item));
      const role = first(item.role, item.position, item.job_title);
      const companyLocation = first(item.location, item.work_location);
      const subline = [role, companyLocation].filter(Boolean).join(' | ');
      if (subline) addSubline(subline);
      getBullets(item).forEach(addBullet);
      y += 1;
    });
  }

  // Projects and extracurricular activities
  if (projects.length || extracurricular.length) {
    addSection('Projects & Extracurricular');
    projects.forEach((item) => {
      addRow(first(item.title, item.name, item.project_name), dateOf(item));
      const tech = first(item.technologies, item.techStack, item.tech_stack, item.tools);
      if (tech) addSubline(tech, false);
      getBullets(item).forEach(addBullet);
      y += 1;
    });
    extracurricular.forEach((item) => {
      if (typeof item === 'string') {
        addRow(item);
      } else {
        addRow(first(item.title, item.role, item.position, item.name), dateOf(item));
        getBullets(item).forEach(addBullet);
      }
      y += 1;
    });
  }

  // Certifications
  if (certifications.length) {
    addSection('Certifications');
    certifications.forEach((cert) => {
      addRow(first(cert.certification_name, cert.name, cert.title), first(cert.issue_date, cert.date, cert.issued));
      const issuer = first(cert.issuing_organization, cert.issuer, cert.organization);
      if (issuer) addSubline(issuer);
      if (cert.credential_id) addSubline(`Credential ID: ${cert.credential_id}`, false);
      if (cert.credential_url) addSubline(`Credential URL: ${cert.credential_url}`, false);
    });
  }

  // Skills: supports either an array or categorized object.
  const hasSkills = Array.isArray(skills) ? skills.length > 0 : skills && typeof skills === 'object' && Object.values(skills).some((v) => clean(v));
  if (hasSkills || clean(candidate?.languages)) {
    addSection('Skills');
    if (Array.isArray(skills)) {
      addSubline(`Technical Skills: ${skills.map(clean).filter(Boolean).join(', ')}`, false);
    } else if (skills && typeof skills === 'object') {
      Object.entries(skills).forEach(([category, values]) => {
        const value = Array.isArray(values) ? values.map(clean).filter(Boolean).join(', ') : clean(values);
        if (value) addSubline(`${category}: ${value}`, false);
      });
    }
      if (languages) {
      const languageText = Array.isArray(languages) ? languages.map(clean).filter(Boolean).join(', ') : clean(languages);
      if (languageText) addSubline(`Languages: ${languageText}`, false);
    }
  }

  const safeName = name.replace(/[^a-z0-9_-]/gi, '_') || 'Candidate';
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
