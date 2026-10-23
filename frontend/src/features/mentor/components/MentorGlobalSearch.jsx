import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  Loader2,
  Users,
  Briefcase,
  Activity,
  ChevronRight,
  ExternalLink
} from "lucide-react";
import { useTheme } from "../../../context/ThemeContext";
import { menteeManagementService } from "../services/menteeManagementService";

export default function MentorGlobalSearch() {
  const navigate = useNavigate();
  const { isDark: darkMode } = useTheme();

  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [results, setResults] = useState({ mentees: [], projects: [], activities: [] });
  const [selectedIndex, setSelectedIndex] = useState(-1);

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced search query with race-condition prevention
  useEffect(() => {
    let isCurrent = true;
    const trimmed = query.trim();

    if (!trimmed || trimmed.length < 2) {
      setResults({ mentees: [], projects: [], activities: [] });
      setLoading(false);
      setError(null);
      setSelectedIndex(-1);
      return;
    }

    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await menteeManagementService.searchEntities(trimmed);
        if (!isCurrent) return;
        setResults(data || { mentees: [], projects: [], activities: [] });
        setSelectedIndex(-1);
      } catch (err) {
        if (!isCurrent) return;
        console.error("Global search error:", err);
        setError("Failed to fetch search results. Please try again.");
      } finally {
        if (isCurrent) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query]);

  // Flattened items list for keyboard navigation and selection
  const flatItems = React.useMemo(() => {
    const list = [];
    (results.mentees || []).forEach((item) =>
      list.push({ ...item, categoryKey: "mentees", type: item.type || "mentee" })
    );
    (results.projects || []).forEach((item) =>
      list.push({ ...item, categoryKey: "projects", type: item.type || "project" })
    );
    (results.activities || []).forEach((item) =>
      list.push({ ...item, categoryKey: "activities", type: item.type || "assessment" })
    );
    return list;
  }, [results]);

  const handleSelect = (item) => {
    if (!item) return;
    setIsOpen(false);
    setQuery("");
    setSelectedIndex(-1);

    // Explicit entity-type routing to guarantee correct destination
    if (item.type === "mentee") {
      navigate("/mentor/mentees", {
        state: {
          openStudentId: item.id,
          studentName: item.name,
          ...item.state,
        },
      });
    } else if (item.type === "project") {
      navigate("/mentor/projects-dashboard", {
        state: {
          projectId: item.id,
          projectTitle: item.title,
          ...item.state,
        },
      });
    } else if (item.type === "assessment" || item.type === "activity") {
      navigate(item.link || "/mentor/activities", {
        state: {
          activityId: item.id,
          activityTitle: item.title,
          ...item.state,
        },
      });
    } else if (item.link) {
      navigate(item.link, { state: item.state });
    }
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < flatItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : flatItems.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < flatItems.length) {
        handleSelect(flatItems[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const handleClear = () => {
    setQuery("");
    setResults({ mentees: [], projects: [], activities: [] });
    setIsOpen(false);
    setError(null);
    setSelectedIndex(-1);
    inputRef.current?.focus();
  };

  const totalResultsCount = flatItems.length;
  const hasActiveQuery = query.trim().length >= 2;

  return (
    <div
      ref={containerRef}
      className="relative hidden sm:block w-[240px] md:w-[340px] lg:w-[380px]"
      role="combobox"
      aria-expanded={isOpen}
      aria-haspopup="listbox"
    >
      {/* Search Input Box */}
      <div className="relative">
        <span
          className={`absolute left-3.5 top-2.5 transition-colors ${
            darkMode ? "text-slate-400" : "text-slate-400"
          }`}
        >
          <Search className="h-4 w-4 mt-0.5" />
        </span>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (query.trim().length >= 2) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search mentees, projects, activities..."
          className={`w-full rounded-full border py-2 pl-9.5 pr-8 text-sm outline-none transition-all focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6] ${
            darkMode
              ? "border-slate-700 bg-slate-800/80 text-slate-100 placeholder-slate-500"
              : "border-slate-200 bg-slate-50 text-slate-800 placeholder-slate-400"
          }`}
        />

        {/* Loading Spinner or Clear Button */}
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#004ac6]" />
          ) : query ? (
            <button
              type="button"
              onClick={handleClear}
              className={`rounded-full p-0.5 transition-colors cursor-pointer ${
                darkMode ? "text-slate-400 hover:text-slate-200" : "text-slate-400 hover:text-slate-600"
              }`}
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Search Results Dropdown */}
      {isOpen && hasActiveQuery && (
        <div
          className={`absolute left-0 right-0 top-full mt-2 z-50 max-h-[460px] overflow-y-auto rounded-2xl border shadow-xl transition-all [scrollbar-width:thin] ${
            darkMode
              ? "border-slate-700 bg-slate-800 text-slate-100"
              : "border-slate-200 bg-white text-slate-800"
          }`}
        >
          {loading && totalResultsCount === 0 && (
            <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#004ac6]" />
              Searching records...
            </div>
          )}

          {error && (
            <div className="p-4 text-xs font-semibold text-rose-500">
              ⚠️ {error}
            </div>
          )}

          {!loading && !error && totalResultsCount === 0 && (
            <div className="py-8 px-4 text-center">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                No matching results found
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Try searching for a student name, course, project title, or assessment.
              </p>
            </div>
          )}

          {/* Results Sections */}
          {!loading && totalResultsCount > 0 && (
            <div className="py-2 divide-y divide-slate-100 dark:divide-slate-700">
              {/* 1. Mentees Section */}
              {results.mentees?.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Users className="h-3 w-3 text-[#004ac6]" />
                    Mentees ({results.mentees.length})
                  </div>
                  <div className="space-y-1 mt-1">
                    {results.mentees.map((mentee) => {
                      const itemIndex = flatItems.findIndex((it) => it.id === mentee.id && it.categoryKey === "mentees");
                      const isHighlighted = itemIndex === selectedIndex;
                      return (
                        <div
                          key={`mentee-${mentee.id}`}
                          onClick={() => handleSelect(mentee)}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 cursor-pointer transition-colors ${
                            isHighlighted
                              ? darkMode ? "bg-slate-700" : "bg-blue-50 text-[#004ac6]"
                              : darkMode ? "hover:bg-slate-700/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">
                              {mentee.name}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {mentee.course} {mentee.batch ? `• ${mentee.batch}` : ""}
                            </div>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-2" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Projects Section */}
              {results.projects?.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Briefcase className="h-3 w-3 text-emerald-600" />
                    Projects ({results.projects.length})
                  </div>
                  <div className="space-y-1 mt-1">
                    {results.projects.map((proj) => {
                      const itemIndex = flatItems.findIndex((it) => it.id === proj.id && it.categoryKey === "projects");
                      const isHighlighted = itemIndex === selectedIndex;
                      return (
                        <div
                          key={`proj-${proj.id}`}
                          onClick={() => handleSelect(proj)}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 cursor-pointer transition-colors ${
                            isHighlighted
                              ? darkMode ? "bg-slate-700" : "bg-blue-50 text-[#004ac6]"
                              : darkMode ? "hover:bg-slate-700/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">
                              {proj.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {proj.category}
                            </div>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-2" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Activities Section */}
              {results.activities?.length > 0 && (
                <div className="p-2">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Activity className="h-3 w-3 text-amber-600" />
                    Activities & Assessments ({results.activities.length})
                  </div>
                  <div className="space-y-1 mt-1">
                    {results.activities.map((act) => {
                      const itemIndex = flatItems.findIndex((it) => it.id === act.id && it.categoryKey === "activities");
                      const isHighlighted = itemIndex === selectedIndex;
                      return (
                        <div
                          key={`act-${act.id}`}
                          onClick={() => handleSelect(act)}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 cursor-pointer transition-colors ${
                            isHighlighted
                              ? darkMode ? "bg-slate-700" : "bg-blue-50 text-[#004ac6]"
                              : darkMode ? "hover:bg-slate-700/60" : "hover:bg-slate-50"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">
                              {act.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              Category: {act.category}
                            </div>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-2" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Help Footer */}
          <div className="bg-slate-50 dark:bg-slate-900/50 px-3.5 py-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[10px] text-slate-400">
            <span>Use ↑ ↓ to navigate</span>
            <span>ESC to close</span>
          </div>
        </div>
      )}
    </div>
  );
}
