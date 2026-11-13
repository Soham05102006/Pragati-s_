import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  Loader2,
  Users,
  GraduationCap,
  Building2,
  Rocket,
  ArrowRight,
  Command,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { getStudents, getColleges, getDrives } from "../services/adminService";
import { getCompanies } from "../services/companyService";

export default function AdminGlobalSearch({ darkMode }) {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return false;
  });
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({
    students: [],
    colleges: [],
    companies: [],
    drives: [],
  });

  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const handleExpand = () => {
    setIsExpanded(true);
    setTimeout(() => {
      inputRef.current?.focus();
      if (query.trim().length >= 2) {
        setIsOpen(true);
      }
    }, 120);
  };

  const handleCollapse = () => {
    setIsExpanded(false);
    setIsOpen(false);
  };

  // Global Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleExpand();
      }
      if (e.key === "Escape") {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [query]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced search across real endpoints
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) {
      setResults({ students: [], colleges: [], companies: [], drives: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const q = trimmed.toLowerCase();
        const [studentsRes, collegesRes, companiesRes, drivesRes] =
          await Promise.allSettled([
            getStudents({ search: trimmed }),
            getColleges({ search: trimmed }),
            getCompanies({ name: trimmed }),
            getDrives(),
          ]);

        // 1. Students
        const rawStudents =
          studentsRes.status === "fulfilled"
            ? studentsRes.value?.students ||
              (Array.isArray(studentsRes.value) ? studentsRes.value : [])
            : [];
        const matchedStudents = rawStudents
          .filter((s) => {
            const name = (s.name || s.fullName || "").toLowerCase();
            const email = (s.email || "").toLowerCase();
            const dept = (s.department || "").toLowerCase();
            return name.includes(q) || email.includes(q) || dept.includes(q);
          })
          .slice(0, 4)
          .map((s) => ({
            id: s.id,
            title: s.name || s.fullName || "Student",
            subtitle: s.college?.name || s.department || s.email || "Candidate",
            badge: s.status || "Active",
            link: `/admin/students/${s.id}`,
            category: "students",
          }));

        // 2. Colleges
        const rawColleges =
          collegesRes.status === "fulfilled"
            ? collegesRes.value?.colleges ||
              (Array.isArray(collegesRes.value) ? collegesRes.value : [])
            : [];
        const matchedColleges = rawColleges
          .filter((c) => {
            const name = (c.name || "").toLowerCase();
            const loc = (c.location || "").toLowerCase();
            return name.includes(q) || loc.includes(q);
          })
          .slice(0, 4)
          .map((c) => ({
            id: c.id ?? c.collegeId,
            title: c.name || "College",
            subtitle: c.location || "Campus Partner",
            badge: `${c.studentStrength ?? c.student_strength ?? 0} Students`,
            link: `/admin/colleges/${c.id ?? c.collegeId}`,
            category: "colleges",
          }));

        // 3. Companies
        const rawCompanies =
          companiesRes.status === "fulfilled" && Array.isArray(companiesRes.value)
            ? companiesRes.value
            : [];
        const matchedCompanies = rawCompanies
          .filter((comp) => {
            const name = (comp.name || comp.company || "").toLowerCase();
            const loc = (comp.location || "").toLowerCase();
            return name.includes(q) || loc.includes(q);
          })
          .slice(0, 4)
          .map((comp) => ({
            id: comp.id,
            title: comp.name || comp.company || "Enterprise",
            subtitle: comp.location || comp.industry || "Hiring Partner",
            badge: comp.status || "Approved",
            link: `/admin/companies/${comp.id}`,
            category: "companies",
          }));

        // 4. Drives
        const rawDrives =
          drivesRes.status === "fulfilled"
            ? drivesRes.value?.drives ||
              (Array.isArray(drivesRes.value) ? drivesRes.value : [])
            : [];
        const matchedDrives = rawDrives
          .filter((d) => {
            const title = (d.title || "").toLowerCase();
            const comp = (d.company?.name || "").toLowerCase();
            return title.includes(q) || comp.includes(q);
          })
          .slice(0, 4)
          .map((d) => ({
            id: d.id,
            title: d.title || "Placement Drive",
            subtitle: d.company?.name || "Campus Drive",
            badge: d.status || "Active",
            link: `/admin/drives/${d.id}`,
            category: "drives",
          }));

        setResults({
          students: matchedStudents,
          colleges: matchedColleges,
          companies: matchedCompanies,
          drives: matchedDrives,
        });
      } catch (err) {
        console.error("Global search error:", err);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const totalResultsCount =
    results.students.length +
    results.colleges.length +
    results.companies.length +
    results.drives.length;

  const handleSelect = (link) => {
    navigate(link);
    setIsOpen(false);
    setQuery("");
  };

  const categories = [
    { key: "all", label: "All", count: totalResultsCount },
    { key: "students", label: "Students", count: results.students.length, icon: Users },
    { key: "colleges", label: "Colleges", count: results.colleges.length, icon: GraduationCap },
    { key: "companies", label: "Companies", count: results.companies.length, icon: Building2 },
    { key: "drives", label: "Drives", count: results.drives.length, icon: Rocket },
  ];

  return (
    <div ref={searchRef} className="relative flex items-center gap-1.5 max-w-full">
      {/* Collapsed State: Compact Search Icon */}
      {!isExpanded && (
        <button
          type="button"
          onClick={handleExpand}
          className={`p-2 rounded-xl border transition-all duration-200 shrink-0 cursor-pointer flex items-center justify-center ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] text-orange-500 hover:text-orange-400 hover:border-orange-500/60"
              : "bg-gray-100/80 border-gray-200 text-orange-500 hover:text-orange-600 hover:bg-white hover:border-orange-500/60"
          }`}
          title="Search (Ctrl+K)"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>
      )}

      {/* Expanded Search Input Container with smooth width & opacity transition */}
      <div
        className={`transition-all duration-300 ease-in-out flex items-center ${
          isExpanded
            ? "w-[220px] xs:w-[260px] sm:w-[320px] md:w-[360px] lg:w-[400px] opacity-100"
            : "w-0 opacity-0 pointer-events-none overflow-hidden"
        }`}
      >
        <div
          className={`flex items-center gap-2 w-full px-3 py-1.5 rounded-xl border transition-all duration-200 ${
            darkMode
              ? "bg-[#1E1E1E] border-[#383838] focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20"
              : "bg-gray-100/80 border-gray-200 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 focus-within:bg-white"
          }`}
        >
          <Search className="w-4 h-4 text-gray-400 shrink-0" />

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="Search students, colleges, companies..."
            className={`w-full bg-transparent text-xs outline-none ${
              darkMode
                ? "text-white placeholder:text-gray-500"
                : "text-gray-900 placeholder:text-gray-400"
            }`}
          />

          {loading ? (
            <Loader2 className="w-3.5 h-3.5 text-orange-500 animate-spin shrink-0" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="text-gray-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd
              onClick={() => {
                inputRef.current?.focus();
                setIsOpen(true);
              }}
              className={`hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono rounded border select-none cursor-pointer ${
                darkMode
                  ? "bg-[#282828] text-gray-400 border-[#383838]"
                  : "bg-white text-gray-500 border-gray-200 shadow-xs"
              }`}
            >
              <Command className="w-2.5 h-2.5" />K
            </kbd>
          )}
        </div>
      </div>

      {/* Chevron Toggle Button next to search field */}
      <button
        type="button"
        onClick={() => {
          if (isExpanded) {
            handleCollapse();
          } else {
            handleExpand();
          }
        }}
        className={`p-2 rounded-xl border transition-all duration-200 shrink-0 cursor-pointer flex items-center justify-center ${
          darkMode
            ? "bg-[#1E1E1E] border-[#383838] text-gray-400 hover:text-white hover:border-orange-500"
            : "bg-gray-100/80 border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-white hover:border-orange-500"
        }`}
        title={isExpanded ? "Collapse search" : "Expand search"}
        aria-label={isExpanded ? "Collapse search" : "Expand search"}
      >
        {isExpanded ? (
          <ChevronLeft className="w-4 h-4" />
        ) : (
          <ChevronRight className="w-4 h-4" />
        )}
      </button>

      {/* Categorized Dropdown Popup */}
      {isOpen && isExpanded && (
        <div
          className={`absolute top-full left-0 mt-2 rounded-2xl border shadow-xl z-50 overflow-hidden backdrop-blur-md transition-all duration-150 ${
            darkMode
              ? "bg-[#242424] border-[#383838] text-white shadow-black/40"
              : "bg-white border-gray-200 text-gray-900 shadow-gray-200/80"
          }`}
          style={{ width: "min(400px, calc(100vw - 32px))" }}
        >
          {/* Category Filter Pills (shown when query exists) */}
          {query.trim().length >= 2 && (
            <div
              className={`flex items-center gap-1.5 p-2 border-b overflow-x-auto text-[11px] ${
                darkMode
                  ? "border-[#333333] bg-[#1E1E1E]/60"
                  : "border-gray-100 bg-gray-50/60"
              }`}
            >
              {categories.map((cat) => {
                const isSelected = activeCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    onClick={() => setActiveCategory(cat.key)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? "bg-orange-500 text-white shadow-xs shadow-orange-500/20"
                        : darkMode
                        ? "text-gray-400 hover:text-white hover:bg-[#2A2A2A]"
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-200"
                    }`}
                  >
                    {cat.label} ({cat.count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Results List */}
          <div className="max-h-[360px] overflow-y-auto p-2 space-y-3">
            {query.trim().length < 2 ? (
              <div className="py-6 px-4 text-center">
                <Search className="w-6 h-6 mx-auto text-orange-500/60 mb-2" />
                <p
                  className={`text-xs font-semibold ${
                    darkMode ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  Global Directory Search
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                  Type at least 2 characters to search across Students, Colleges, Companies, and Drives.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5 mt-3">
                  <button
                    onClick={() => handleSelect("/admin/students")}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20 hover:bg-orange-500/20"
                  >
                    Browse Students →
                  </button>
                  <button
                    onClick={() => handleSelect("/admin/companies")}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20 hover:bg-orange-500/20"
                  >
                    Browse Companies →
                  </button>
                  <button
                    onClick={() => handleSelect("/admin/colleges")}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20 hover:bg-orange-500/20"
                  >
                    Browse Colleges →
                  </button>
                </div>
              </div>
            ) : loading ? (
              <div className="py-8 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 text-orange-500 animate-spin" />
                <span>Searching ecosystem database...</span>
              </div>
            ) : totalResultsCount === 0 ? (
              <div className="py-8 px-4 text-center">
                <p className="text-xs font-medium text-gray-400">
                  No records matching <span className="text-orange-500 font-semibold">"{query}"</span>
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  Check your spelling or try searching by candidate name, college, or company.
                </p>
              </div>
            ) : (
              <>
                {/* 1. Students Section */}
                {(activeCategory === "all" || activeCategory === "students") &&
                  results.students.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                        <Users className="w-3 h-3 text-orange-500" />
                        <span>Students</span>
                        <span className="text-[10px] ml-auto font-normal lowercase text-gray-500">
                          {results.students.length} matches
                        </span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {results.students.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleSelect(item.link)}
                            className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer ${
                              darkMode
                                ? "hover:bg-[#1E1E1E] hover:border-orange-500/30"
                                : "hover:bg-orange-50/50 hover:border-orange-200"
                            } border border-transparent`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{item.title}</p>
                              <p className="text-[11px] text-gray-400 truncate">{item.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 font-medium">
                                {item.badge}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-gray-400 opacity-60" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* 2. Colleges Section */}
                {(activeCategory === "all" || activeCategory === "colleges") &&
                  results.colleges.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                        <GraduationCap className="w-3 h-3 text-orange-500" />
                        <span>Colleges</span>
                        <span className="text-[10px] ml-auto font-normal lowercase text-gray-500">
                          {results.colleges.length} matches
                        </span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {results.colleges.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleSelect(item.link)}
                            className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer ${
                              darkMode
                                ? "hover:bg-[#1E1E1E] hover:border-orange-500/30"
                                : "hover:bg-orange-50/50 hover:border-orange-200"
                            } border border-transparent`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{item.title}</p>
                              <p className="text-[11px] text-gray-400 truncate">{item.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium">
                                {item.badge}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-gray-400 opacity-60" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* 3. Companies Section */}
                {(activeCategory === "all" || activeCategory === "companies") &&
                  results.companies.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                        <Building2 className="w-3 h-3 text-orange-500" />
                        <span>Companies</span>
                        <span className="text-[10px] ml-auto font-normal lowercase text-gray-500">
                          {results.companies.length} matches
                        </span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {results.companies.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleSelect(item.link)}
                            className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer ${
                              darkMode
                                ? "hover:bg-[#1E1E1E] hover:border-orange-500/30"
                                : "hover:bg-orange-50/50 hover:border-orange-200"
                            } border border-transparent`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{item.title}</p>
                              <p className="text-[11px] text-gray-400 truncate">{item.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                                {item.badge}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-gray-400 opacity-60" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* 4. Drives Section */}
                {(activeCategory === "all" || activeCategory === "drives") &&
                  results.drives.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                        <Rocket className="w-3 h-3 text-orange-500" />
                        <span>Drives</span>
                        <span className="text-[10px] ml-auto font-normal lowercase text-gray-500">
                          {results.drives.length} matches
                        </span>
                      </div>
                      <div className="space-y-1 mt-1">
                        {results.drives.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleSelect(item.link)}
                            className={`flex items-center justify-between p-2 rounded-xl transition cursor-pointer ${
                              darkMode
                                ? "hover:bg-[#1E1E1E] hover:border-orange-500/30"
                                : "hover:bg-orange-50/50 hover:border-orange-200"
                            } border border-transparent`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{item.title}</p>
                              <p className="text-[11px] text-gray-400 truncate">{item.subtitle}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 font-medium">
                                {item.badge}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-gray-400 opacity-60" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

