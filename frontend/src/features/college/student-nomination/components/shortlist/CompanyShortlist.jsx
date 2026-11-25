import { useMemo, useState, useEffect, useRef } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";

import SearchStudent from "../filters/SearchStudent";
import CompanyFilter from "../filters/CompanyFilter";
import ShortlistCard from "./ShortlistCard";
import Pagination from "../common/Pagination";

const CompanyShortlist = ({ data = [] }) => {
  // Safe destructuring fallback in case of missing Outlet context
  const { darkMode = false } = useOutletContext() || {};

  /* =====================================
            STATES
  ====================================== */
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");
  const [expandedCompanies, setExpandedCompanies] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);

  const scrollRefs = useRef({});
  const COMPANIES_PER_PAGE = 5;

  /* =====================================
        EVENT HANDLERS
  ====================================== */
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleCompanyChange = (value) => {
    const val = typeof value === "string" ? value : (value?.target?.value ?? "");
    setSelectedCompany(val);
  };

  const companyOptions = useMemo(() => {
    const set = new Set();
    data.forEach((student) => {
      const name = student.company || student.company_name;
      if (name && name !== "—") set.add(name);
    });
    return Array.from(set).sort();
  }, [data]);

  /* =====================================
          FILTER STUDENTS
  ====================================== */
  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return data.filter((student) => {
      const studentName = (student.student || student.student_name || student.name || "").toLowerCase();
      const role = (student.role || student.job_title || "").toLowerCase();
      const company = (student.company || student.company_name || "").toLowerCase();

      const matchesSearch =
        !query ||
        studentName.includes(query) ||
        role.includes(query) ||
        company.includes(query);

      const matchesCompany =
        !selectedCompany || company === selectedCompany.toLowerCase();

      return matchesSearch && matchesCompany;
    });
  }, [data, searchTerm, selectedCompany]);

  /* =====================================
          GROUP BY COMPANY
  ====================================== */
  const companyGroups = useMemo(() => {
    const grouped = {};

    filteredStudents.forEach((student) => {
      const compName = student.company || student.company_name || "Unassigned";
      if (!grouped[compName]) {
        grouped[compName] = [];
      }
      grouped[compName].push(student);
    });

    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([company, students]) => {
        const selectedCount = students.filter(
          (s) => s.selected || s.is_selected || (s.status || "").toLowerCase() === "selected"
        ).length;

        return {
          company,
          students,
          totalStudents: students.length,
          selectedStudents: selectedCount,
        };
      });
  }, [filteredStudents]);

  /* =====================================
        RESET PAGINATION & AUTO-EXPAND
  ====================================== */
  useEffect(() => {
    setCurrentPage(1);

    // Auto-expand accordions when active filter/search query is applied
    if (searchTerm.trim() !== "" || selectedCompany !== "") {
      setExpandedCompanies(companyGroups.map((g) => g.company));
    } else {
      setExpandedCompanies([]);
    }
  }, [searchTerm, selectedCompany, companyGroups]);

  /* =====================================
          PAGINATION
  ====================================== */
  const totalPages = Math.ceil(companyGroups.length / COMPANIES_PER_PAGE);

  const paginatedCompanies = companyGroups.slice(
    (currentPage - 1) * COMPANIES_PER_PAGE,
    currentPage * COMPANIES_PER_PAGE
  );

  /* =====================================
        EXPAND / COLLAPSE
  ====================================== */
  const toggleCompany = (companyName) => {
    setExpandedCompanies((prev) =>
      prev.includes(companyName)
        ? prev.filter((item) => item !== companyName)
        : [...prev, companyName]
    );
  };

  /* =====================================
        HORIZONTAL SCROLL
  ====================================== */
  const scrollCards = (companyName, direction) => {
    const container = scrollRefs.current[companyName];
    if (!container) return;

    const card = container.querySelector("[data-shortlist-card]");
    if (!card) return;

    const gap = 24;
    const scrollAmount = card.offsetWidth + gap;

    container.scrollBy({
      left: direction === "left" ? -scrollAmount * 2 : scrollAmount * 2,
      behavior: "smooth",
    });
  };

  return (
    <div className="w-0 min-w-full flex flex-col gap-6">
      {/* PAGE HEADER */}
      <div>
        <h1 className="text-3xl font-bold">Company-wise Shortlists</h1>
        <p className={`mt-1 text-sm ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
          Browse shortlisted students grouped by company.
        </p>
      </div>

      {/* FILTERS */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SearchStudent value={searchTerm} onChange={handleSearchChange} />
        <CompanyFilter value={selectedCompany} onChange={handleCompanyChange} companies={companyOptions} />
      </div>

      {/* COMPANY LIST */}
      <div className="flex flex-col gap-6 w-full min-w-0">
        {paginatedCompanies.map((company) => {
          const isExpanded = expandedCompanies.includes(company.company);

          return (
            <div
              key={company.company}
              className={`overflow-hidden rounded-3xl border w-full min-w-0 transition-all duration-300 ${
                darkMode
                  ? "border-[#3D3D3D] bg-[#2D2D2D]"
                  : "border-slate-200 bg-white"
              }`}
            >
              {/* COMPANY HEADER */}
              <button
                type="button"
                onClick={() => toggleCompany(company.company)}
                className={`w-full px-6 py-5 transition-colors ${
                  darkMode ? "hover:bg-[#1A1A1A]" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left */}
                  <div className="flex items-center gap-4">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                        darkMode
                          ? "bg-[#1A1A1A] text-[#ff6d34]"
                          : "bg-orange-50 text-[#ff7a00]"
                      }`}
                    >
                      <Building2 size={24} strokeWidth={2} />
                    </div>

                    <div className="text-left">
                      <h2 className="text-xl font-bold">{company.company}</h2>
                      <p className={`mt-1 text-sm ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
                        {company.totalStudents} {company.totalStudents === 1 ? "Student" : "Students"} Shortlisted
                      </p>
                    </div>
                  </div>

                  {/* Right */}
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p className={`text-xs uppercase tracking-wide ${darkMode ? "text-slate-500" : "text-slate-400"}`}>
                        Selected
                      </p>
                      <p className="mt-1 text-2xl font-bold text-emerald-500">
                        {company.selectedStudents}
                      </p>
                    </div>

                    <div className={`rounded-xl p-2 ${darkMode ? "bg-[#1A1A1A]" : "bg-slate-100"}`}>
                      {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
                    </div>
                  </div>
                </div>
              </button>

              {/* STUDENTS CAROUSEL */}
              {isExpanded && (
                <div className={`border-t px-8 py-8 w-full min-w-0 ${darkMode ? "border-slate-700" : "border-slate-200"}`}>
                  <div className="relative w-full min-w-0">
                    {/* Left Button */}
                    <button
                      type="button"
                      onClick={() => scrollCards(company.company, "left")}
                      className={`absolute left-0 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full p-3 shadow-xl ${
                        darkMode
                          ? "bg-[#2D2D2D] hover:bg-[#1A1A1A] text-white"
                          : "bg-white hover:bg-slate-100 text-slate-700"
                      }`}
                    >
                      <ChevronLeft size={22} />
                    </button>

                    {/* Right Button */}
                    <button
                      type="button"
                      onClick={() => scrollCards(company.company, "right")}
                      className={`absolute right-0 top-1/2 z-20 translate-x-1/2 -translate-y-1/2 rounded-full p-3 shadow-xl ${
                        darkMode
                          ? "bg-[#2D2D2D] hover:bg-[#1A1A1A] text-white"
                          : "bg-white hover:bg-slate-100 text-slate-700"
                      }`}
                    >
                      <ChevronRight size={22} />
                    </button>

                    <div className="w-full max-w-full overflow-hidden">
                      {/* SCROLL AREA */}
                      <div
                        ref={(el) => {
                          if (el) scrollRefs.current[company.company] = el;
                          else delete scrollRefs.current[company.company];
                        }}
                        className="flex flex-nowrap gap-6 overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory px-1 pb-2 scrollbar-hide [&::-webkit-scrollbar]:hidden w-full"
                      >
                        {company.students.map((student, idx) => (
                          <div
                            key={student.id || student._id || idx}
                            data-shortlist-card
                            className="flex-none shrink-0 snap-start w-[280px] sm:w-[325px]"
                          >
                            <ShortlistCard student={student} variant="compact" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* EMPTY STATE */}
      {companyGroups.length === 0 && (
        <div className={`flex h-72 flex-col items-center justify-center rounded-3xl border ${darkMode ? "border-[#3D3D3D] bg-[#2D2D2D]" : "border-slate-200 bg-white"}`}>
          <Building2 size={48} className={darkMode ? "text-slate-600" : "text-slate-400"} />
          <h3 className="mt-5 text-xl font-semibold">No Companies Found</h3>
          <p className={`mt-2 max-w-md text-center text-sm ${darkMode ? "text-slate-400" : "text-slate-500"}`}>
            No shortlisted students match your current search or selected company.
          </p>
        </div>
      )}

      {/* PAGINATION */}
      {totalPages > 1 && (
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
      )}
    </div>
  );
};

export default CompanyShortlist;