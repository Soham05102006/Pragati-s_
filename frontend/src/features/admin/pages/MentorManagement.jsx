import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import Modal from "react-modal";
import useMentorManagement from "../hooks/useMentorManagement";
import MentorTable from "../components/MentorTable";
import toast from "react-hot-toast";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";
import { generateAdminMentorCode, getColleges } from "../services/adminService";

Modal.setAppElement("#root");

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function MentorManagement() {
  const { darkMode } = useOutletContext();

  const {
    loading,
    currentMentors,
    totalCount,

    currentPage,
    setCurrentPage,
    totalPages: hookTotalPages,

    search,
    setSearch,

    expertise,
    setExpertise,

    status,
    setStatus,
    creationSource,
    setCreationSource,
    registrationStatus,
    setRegistrationStatus,

    addMentor,
    removeMentor,
    assignMentor,
    replaceMentor,
    toggleMentorStatus,
  } = useMentorManagement();

  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [colleges, setColleges] = useState([]);
  const [formData, setFormData] = useState({
    mentorCode: "",
    associationType: "platform",
    collegeId: "",
    department: "",
    designation: "",
    name: "",
    email: "",
    password: "",
    phone: "",
    bio: "",
    expertise: [],
  });

  useEffect(() => {
    getColleges({ limit: 100 })
      .then((res) => {
        const list = res?.colleges || (Array.isArray(res) ? res : []);
        setColleges(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, expertise, status, itemsPerPage]);

  const mentorList = Array.isArray(currentMentors) ? currentMentors : [];
  const totalItems = totalCount || mentorList.length;
  const computedTotalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const totalPages = Math.max(hookTotalPages || 1, computedTotalPages);


  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedMentors =
    mentorList.length > itemsPerPage
      ? mentorList.slice(startIndex, startIndex + itemsPerPage)
      : mentorList;

  const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + paginatedMentors.length, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const result = [];
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
        result.push("...");
      }
      result.push(sorted[i]);
    }
    return result;
  };

  const handleAddMentorClick = async () => {
    let generated = "";
    try {
      const res = await generateAdminMentorCode("platform");
      generated = res?.mentorCode || "";
    } catch {}
    setFormData({
      mentorCode: generated,
      associationType: "platform",
      collegeId: "",
      department: "",
      designation: "",
      name: "",
      email: "",
      password: "",
      phone: "",
      bio: "",
      expertise: [],
    });
    setIsAddModalOpen(true);
  };

  const handleAddMentorSubmit = async () => {
    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error("Please fill all required fields (Name, Email).");
      return;
    }
    if (formData.associationType === "college" && !formData.collegeId) {
      toast.error("Please select a college for college-associated mentor.");
      return;
    }
    if (formData.password && formData.password.length < 8) {
      toast.error("Password must be at least 8 characters long if provided.");
      return;
    }

    try {
      await addMentor({
        mentorCode: formData.mentorCode.trim() || undefined,
        autoGenerateCode: !formData.mentorCode.trim(),
        associationType: formData.associationType,
        collegeId: formData.associationType === "college" ? Number(formData.collegeId) : null,
        department: formData.department.trim() || null,
        designation: formData.designation.trim() || null,
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password || undefined,
        phone: formData.phone.trim() || null,
        bio: formData.bio.trim() || null,
        expertise: formData.expertise,
      });

      setIsAddModalOpen(false);
    } catch {
      // Error is toasted by the hook
    }
  };

  const _unusedLegacyAddMentorClick = () => {
    setFormData({
      name: "",
      email: "",
      password: "",
      phone: "",
      bio: "",
      expertise: [],
    });
    setIsAddModalOpen(true);
  };




  const _unusedLegacyAddMentorSubmit = async () => {
    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      toast.error("Please fill all required fields (Name, Email, Password).");
      return;
    }

    if (formData.password.length < 8) {
      toast.error("Password must be at least 8 characters long.");
      return;
    }

    if (formData.expertise.length === 0) {
      toast.error("Please select at least one expertise area.");
      return;
    }

    try {
      await addMentor({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phone: formData.phone.trim() || null,
        bio: formData.bio.trim() || null,
        expertise: formData.expertise,
      });

      setIsAddModalOpen(false);
      setFormData({
        name: "",
        email: "",
        password: "",
        phone: "",
        bio: "",
        expertise: [],
      });
    } catch {
      // Error is toasted by the hook
    }
  };

  const handleExpertiseChange = (value) => {
    if (formData.expertise.includes(value)) {
      setFormData({
        ...formData,
        expertise: formData.expertise.filter((item) => item !== value),
      });
    } else {
      setFormData({
        ...formData,
        expertise: [...formData.expertise, value],
      });
    }
  };

  const handleMentorAssign = async (mentorId, assignData) => {
    await assignMentor(mentorId, assignData);
  };

  const handleMentorReplace = async (mentorId, replaceData) => {
    await replaceMentor(mentorId, replaceData);
  };

  return (
    <div
      className={`min-h-screen w-full px-6 py-6 ${
        darkMode ? "bg-[#1E1E1E] text-white" : "bg-slate-50 text-gray-900"
      }`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold truncate">Mentor Management</h1>
            <p
              className={`mt-1 text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}
            >
              Manage mentors, track performance, and coordinate batch assignments.
            </p>
          </div>

          <button
            onClick={handleAddMentorClick}
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-white font-medium hover:bg-orange-600 shadow-sm shadow-orange-500/25 whitespace-nowrap cursor-pointer transition"
          >
            + Add Mentor
          </button>
        </div>

        <div
          className={`p-4 rounded-lg shadow ${
            darkMode
              ? "bg-[#242424] border border-[#383838]"
              : "bg-white border border-slate-200"
          } flex flex-col gap-4 md:flex-row md:items-center`}
        >
          <input
            type="text"
            placeholder="Search mentor by name, email, or skill..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className={`w-full min-w-0 border rounded px-3 py-2 ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white"
                : "bg-gray-50 border-gray-200 text-gray-900"
            }`}
          />

          <select
            value={expertise}
            onChange={(e) => {
              setExpertise(e.target.value);
              setCurrentPage(1);
            }}
            className={`w-full sm:w-auto border rounded px-3 py-2 ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white"
                : "bg-gray-50 border-gray-200 text-gray-900"
            }`}
          >
            <option value="all">All Expertise</option>
            <option value="MERN">MERN</option>
            <option value="React">React</option>
            <option value="Node.js">Node.js</option>
            <option value="PostgreSQL">PostgreSQL</option>
            <option value="AI/ML">AI/ML</option>
            <option value="Python">Python</option>
            <option value="Java">Java</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setCurrentPage(1);
            }}
            className={`w-full sm:w-auto border rounded px-3 py-2 ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white"
                : "bg-gray-50 border-gray-200 text-gray-900"
            }`}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            value={creationSource}
            onChange={(e) => {
              setCreationSource(e.target.value);
              setCurrentPage(1);
            }}
            className={`w-full sm:w-auto border rounded px-3 py-2 ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white"
                : "bg-gray-50 border-gray-200 text-gray-900"
            }`}
          >
            <option value="all">All Sources</option>
            <option value="platform_admin">Platform Admin</option>
            <option value="college_admin">College Admin</option>
          </select>

          <select
            value={registrationStatus}
            onChange={(e) => {
              setRegistrationStatus(e.target.value);
              setCurrentPage(1);
            }}
            className={`w-full sm:w-auto border rounded px-3 py-2 ${
              darkMode
                ? "bg-[#1E1E1E] border-[#383838] text-white"
                : "bg-gray-50 border-gray-200 text-gray-900"
            }`}
          >
            <option value="all">All Registration</option>
            <option value="Not Registered">Not Registered</option>
            <option value="Registration Pending">Registration Pending</option>
            <option value="Registered">Registered</option>
            <option value="Account Active">Account Active</option>
            <option value="Disabled">Disabled</option>
          </select>
        </div>

        <div>
          <MentorTable
            mentors={paginatedMentors}
            loading={loading}
            onMentorRemove={removeMentor}
            onMentorAssign={handleMentorAssign}
            onMentorReplace={handleMentorReplace}
            onStatusToggle={toggleMentorStatus}
            onRemove={removeMentor}
            onAssign={handleMentorAssign}
            onReplace={handleMentorReplace}
            onToggleStatus={toggleMentorStatus}
            darkMode={darkMode}
          />

          {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
          {totalItems > 0 && (
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap text-gray-400">
                <span>Show</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  aria-label="Records per page"
                  className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${
                    darkMode
                      ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                      : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
                  }`}
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option
                      key={size}
                      value={size}
                      className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                    >
                      {size}
                    </option>
                  ))}
                </select>
                <span>per page</span>
                <span>•</span>
                <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
                  Showing {showingFrom}–{showingTo} of {totalItems}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                    currentPage === 1
                      ? "opacity-40 cursor-not-allowed text-gray-500"
                      : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                  }`}
                >
                  &lt; Prev
                </button>

                {getPageNumbers().map((pageNum, idx) =>
                  pageNum === "..." ? (
                    <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                      ...
                    </span>
                  ) : (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                        currentPage === pageNum
                          ? "bg-orange-500 text-white shadow-sm"
                          : darkMode
                          ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                          : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                    currentPage === totalPages
                      ? "opacity-40 cursor-not-allowed text-gray-500"
                      : darkMode
                      ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                  }`}
                >
                  Next &gt;
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Mentor Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onRequestClose={() => setIsAddModalOpen(false)}
        ariaHideApp={false}
        className={`w-full max-w-2xl rounded-xl p-6 mx-auto mt-10 outline-none max-h-[90vh] overflow-y-auto ${
          darkMode ? "bg-[#242424] border border-[#383838] text-white" : "bg-white text-slate-900"
        }`}
        overlayClassName="fixed inset-0 z-50 bg-black/50 flex justify-center items-start p-4 overflow-y-auto"
      >
        <h2 className="text-xl font-bold mb-4">Add New Mentor</h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block text-sm font-medium mb-1 ${darkMode ? "text-slate-300" : "text-slate-900"}`}>
                Mentor Type / Association *
              </label>
              <select
                value={formData.associationType}
                onChange={async (e) => {
                  const nextType = e.target.value;
                  setFormData((prev) => ({ ...prev, associationType: nextType, collegeId: nextType === "platform" ? "" : prev.collegeId }));
                  try {
                    const res = await generateAdminMentorCode(nextType);
                    if (res?.mentorCode) setFormData((prev) => ({ ...prev, mentorCode: res.mentorCode }));
                  } catch {}
                }}
                className={`w-full border rounded px-3 py-2 ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white" : "border-slate-300 text-slate-900"}`}
              >
                <option value="platform">Platform-level Mentor</option>
                <option value="college">College-associated Mentor</option>
              </select>
            </div>

            <div>
              <label className={`block text-sm font-medium mb-1 ${darkMode ? "text-slate-300" : "text-slate-900"}`}>
                Mentor ID (Auto or Custom) *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.mentorCode}
                  onChange={(e) => setFormData({ ...formData, mentorCode: e.target.value.toUpperCase() })}
                  className={`flex-1 border rounded px-3 py-2 font-mono text-sm ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white" : "border-slate-300 text-slate-900"}`}
                  placeholder="e.g. MNT-PLT-1007"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await generateAdminMentorCode(formData.associationType);
                      if (res?.mentorCode) setFormData((prev) => ({ ...prev, mentorCode: res.mentorCode }));
                    } catch {}
                  }}
                  className="px-3 py-2 rounded bg-orange-500/15 text-orange-500 text-xs font-semibold hover:bg-orange-500 hover:text-white transition cursor-pointer"
                >
                  Generate
                </button>
              </div>
            </div>
          </div>

          {formData.associationType === "college" && (
            <div>
              <label className={`block text-sm font-medium mb-1 ${darkMode ? "text-slate-300" : "text-slate-900"}`}>
                Assign to College *
              </label>
              <select
                value={formData.collegeId}
                onChange={(e) => setFormData({ ...formData, collegeId: e.target.value })}
                className={`w-full border rounded px-3 py-2 ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white" : "border-slate-300 text-slate-900"}`}
              >
                <option value="">Select College...</option>
                {colleges.map((c) => (
                  <option key={c.id || c.collegeId} value={c.id || c.collegeId}>
                    {c.name} {c.profileCode || c.profile_code ? `(${c.profileCode || c.profile_code})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block text-sm font-medium mb-1 ${darkMode ? "text-slate-300" : "text-slate-900"}`}>
                Department (Optional)
              </label>
              <input
                type="text"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className={`w-full border rounded px-3 py-2 ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white" : "border-slate-300 text-slate-900"}`}
                placeholder="Computer Science"
              />
            </div>
            <div>
              <label className={`block text-sm font-medium mb-1 ${darkMode ? "text-slate-300" : "text-slate-900"}`}>
                Designation (Optional)
              </label>
              <input
                type="text"
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                className={`w-full border rounded px-3 py-2 ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-white" : "border-slate-300 text-slate-900"}`}
                placeholder="Senior Industry Mentor"
              />
            </div>
          </div>
          <div>
            <label
              className={`block text-sm font-medium mb-1 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Full Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className={`w-full border rounded px-3 py-2 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white"
                  : "border-slate-300 text-slate-900"
              }`}
              placeholder="e.g. Dr. Ramesh Sharma"
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-1 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Email Address *
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              className={`w-full border rounded px-3 py-2 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white"
                  : "border-slate-300 text-slate-900"
              }`}
              placeholder="mentor@example.com"
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-1 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Password (Optional — leave blank so mentor activates via Mentor Signup)
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
              className={`w-full border rounded px-3 py-2 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white"
                  : "border-slate-300 text-slate-900"
              }`}
              placeholder="Enter secure initial password"
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-1 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Phone (Optional)
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              className={`w-full border rounded px-3 py-2 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white"
                  : "border-slate-300 text-slate-900"
              }`}
              placeholder="+91 9876543210"
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-1 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Bio (Optional)
            </label>
            <textarea
              rows={3}
              value={formData.bio}
              onChange={(e) =>
                setFormData({ ...formData, bio: e.target.value })
              }
              className={`w-full border rounded px-3 py-2 ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-white"
                  : "border-slate-300 text-slate-900"
              }`}
              placeholder="Brief professional background..."
            />
          </div>

          <div>
            <label
              className={`block text-sm font-medium mb-2 ${
                darkMode ? "text-slate-300" : "text-slate-900"
              }`}
            >
              Expertise Tags *
            </label>
            <div className="flex flex-wrap gap-2">
              {["MERN", "React", "Node.js", "PostgreSQL", "AI/ML", "Python", "Java", "Cloud"].map(
                (exp) => (
                  <button
                    key={exp}
                    type="button"
                    onClick={() => handleExpertiseChange(exp)}
                    className={`px-3 py-1 rounded text-sm transition cursor-pointer ${
                      formData.expertise.includes(exp)
                        ? "bg-blue-600 text-white font-medium"
                        : darkMode
                        ? "bg-slate-800 border border-slate-700 text-slate-300"
                        : "bg-gray-200 text-slate-900"
                    }`}
                  >
                    {exp} {formData.expertise.includes(exp) ? "✓" : "+"}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-6">
          <button
            onClick={() => setIsAddModalOpen(false)}
            className={`w-full sm:w-auto px-4 py-2 border rounded cursor-pointer ${
              darkMode
                ? "border-slate-600 text-slate-300 hover:bg-slate-800"
                : "border-slate-300 text-slate-900 hover:bg-gray-100"
            }`}
          >
            Cancel
          </button>

          <button
            onClick={handleAddMentorSubmit}
            className="w-full sm:w-auto px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 cursor-pointer font-medium transition"
          >
            Save Mentor
          </button>
        </div>
      </Modal>
    </div>
  );
}