import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import Modal from "react-modal";
import useMentorManagement from "../hooks/useMentorManagement";
import MentorTable from "../components/MentorTable";
import toast from "react-hot-toast";

Modal.setAppElement("#root");

export default function MentorManagement() {
  const { darkMode } = useOutletContext();

  const {
    loading,
    currentMentors,
    totalCount,

    currentPage,
    setCurrentPage,
    totalPages,

    search,
    setSearch,

    expertise,
    setExpertise,

    status,
    setStatus,

    addMentor,
    removeMentor,
    assignMentor,
    replaceMentor,
    toggleMentorStatus,
  } = useMentorManagement();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    bio: "",
    expertise: [],
  });

  const handleAddMentorClick = () => {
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

  const handleAddMentorSubmit = async () => {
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
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <div>
          <p className="font-semibold text-sm mb-2">
            Showing {currentMentors.length} of {totalCount} mentors
          </p>

          <MentorTable
            mentors={currentMentors}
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

          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-4">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1 rounded border text-sm ${
                  currentPage === 1
                    ? "opacity-50 cursor-not-allowed"
                    : "cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                Prev
              </button>

              <span className="text-sm">
                Page {currentPage} of {totalPages}
              </span>

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className={`px-3 py-1 rounded border text-sm ${
                  currentPage === totalPages
                    ? "opacity-50 cursor-not-allowed"
                    : "cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                Next
              </button>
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
              Password * (min. 8 characters)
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
