import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { searchNotificationUsers } from "../services/adminService";

const RECIPIENT_OPTIONS = [
  { label: "All Users", value: "all" },
  { label: "Students", value: "students" },
  { label: "Mentors", value: "mentors" },
  { label: "Colleges", value: "colleges" },
  { label: "Companies", value: "companies" },
];

const ROLE_LABELS = {
  all: "users",
  students: "students",
  mentors: "mentors",
  colleges: "colleges",
  companies: "companies",
};

const RecipientSelector = ({ value, onChange }) => {
  const selectedGroups = value?.groups || [];
  const selectedUser = value?.selectedUser || null;
  const isAllSelected = selectedGroups.includes("all");

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Determine active role scope for user search
  const activeRoleScope =
    isAllSelected || selectedGroups.length !== 1 ? "all" : selectedGroups[0];

  const handleGroupChange = (group) => {
    let nextGroups;
    if (group === "all") {
      nextGroups = isAllSelected ? [] : ["all"];
    } else {
      const withoutAll = selectedGroups.filter((item) => item !== "all");
      nextGroups = withoutAll.includes(group)
        ? withoutAll.filter((item) => item !== group)
        : [...withoutAll, group];
    }

    // Clear stale selected user / search results when switching role
    setResults([]);
    onChange({
      ...value,
      groups: nextGroups,
      specificUser: "",
      selectedUser: null,
    });
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const users = await searchNotificationUsers({
          q: trimmed,
          role: activeRoleScope,
        });
        if (!cancelled) {
          setResults(users);
          setDropdownOpen(true);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, activeRoleScope]);

  const handleSelectUser = (user) => {
    setQuery("");
    setResults([]);
    setDropdownOpen(false);
    onChange({
      ...value,
      specificUser: String(user.id),
      selectedUser: user,
    });
  };

  const handleClearUser = () => {
    setQuery("");
    setResults([]);
    onChange({
      ...value,
      specificUser: "",
      selectedUser: null,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-2">Recipients</h3>

        <div className="space-y-2">
          {RECIPIENT_OPTIONS.map((option) => {
            const disabled = option.value !== "all" && isAllSelected;
            return (
              <label
                key={option.value}
                className={`flex items-center gap-2 ${
                  disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedGroups.includes(option.value)}
                  disabled={disabled}
                  onChange={() => handleGroupChange(option.value)}
                />

                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="relative">
        <label className="block text-sm font-semibold text-gray-700 mb-2">
          Specific User
        </label>

        {selectedUser ? (
          <div className="inline-flex items-center gap-2 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-sm text-orange-900">
            <span className="font-medium">{selectedUser.name}</span>
            <span className="text-xs text-orange-700">({selectedUser.email})</span>
            <span className="rounded bg-orange-200/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
              {selectedUser.role}
            </span>
            <button
              type="button"
              onClick={handleClearUser}
              className="ml-1 rounded p-0.5 hover:bg-orange-200 cursor-pointer"
              aria-label="Clear selected user"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => {
                if (query.trim()) setDropdownOpen(true);
              }}
              placeholder={`Search ${ROLE_LABELS[activeRoleScope] || "users"} by name or email...`}
              className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />

            {dropdownOpen && query.trim().length >= 1 && (
              <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                {searching ? (
                  <div className="px-3 py-2.5 text-xs text-gray-500">
                    Searching...
                  </div>
                ) : results.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-gray-500">
                    No matching {ROLE_LABELS[activeRoleScope] || "users"} found
                  </div>
                ) : (
                  results.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => handleSelectUser(user)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-orange-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 truncate">
                          {user.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {user.email}
                        </p>
                      </div>
                      <span className="ml-2 shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-700">
                        {user.role}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default RecipientSelector;
