import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Sparkles, UserCheck, UserX, X } from "lucide-react";
import toast from "react-hot-toast";
import api from "../../../../services/api";
import RegistrationStatusBadge from "../../../../components/common/RegistrationStatusBadge";

export default function CollegeMentorManagementPage() {
  const { darkMode } = useOutletContext();
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [registrationStatus, setRegistrationStatus] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    mentorCode: "",
    name: "",
    email: "",
    phone: "",
    department: "",
    designation: "",
    expertise: "",
    bio: "",
  });

  const fetchMentors = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/college/mentors", {
        params: {
          search: search.trim() || undefined,
          registrationStatus: registrationStatus !== "all" ? registrationStatus : undefined,
        },
      });
      setMentors(res.data?.mentors || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load college mentors");
    } finally {
      setLoading(false);
    }
  }, [search, registrationStatus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMentors();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchMentors]);

  const handleGenerateCode = async () => {
    try {
      const res = await api.get("/college/mentors/generate-code");
      if (res.data?.mentorCode) {
        setForm((prev) => ({ ...prev, mentorCode: res.data.mentorCode }));
      }
    } catch {
      toast.error("Failed to generate Mentor ID");
    }
  };

  const handleCreateMentor = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Mentor name and email are required");
      return;
    }
    try {
      setSubmitting(true);
      await api.post("/college/mentors", {
        mentorCode: form.mentorCode.trim() || undefined,
        autoGenerateCode: !form.mentorCode.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        department: form.department.trim() || null,
        designation: form.designation.trim() || null,
        expertise: form.expertise
          ? form.expertise.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
        bio: form.bio.trim() || null,
      });
      toast.success("Mentor record created successfully");
      setShowAddModal(false);
      setForm({
        mentorCode: "",
        name: "",
        email: "",
        phone: "",
        department: "",
        designation: "",
        expertise: "",
        bio: "",
      });
      fetchMentors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create mentor");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (mentor) => {
    try {
      await api.patch(`/college/mentors/${mentor.id}/status`);
      toast.success(`Mentor ${mentor.isActive ? "disabled" : "enabled"}`);
      fetchMentors();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update mentor status");
    }
  };

  return (
    <div className={`min-h-screen p-4 sm:p-6 space-y-6 ${darkMode ? "bg-[#080B12] text-white" : "bg-slate-50 text-slate-900"}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentor Management</h1>
          <p className={`text-sm mt-1 ${darkMode ? "text-gray-400" : "text-slate-500"}`}>
            Create and manage college mentors, issue Mentor IDs, and track account activation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddModal(true);
            handleGenerateCode();
          }}
          className="inline-flex items-center gap-2 bg-linear-to-r from-[#005BFF] to-[#00A3FF] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-lg shadow-blue-500/20 hover:opacity-95 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Mentor
        </button>
      </div>

      {/* Filters */}
      <div className={`rounded-2xl p-4 border flex flex-col md:flex-row gap-3 ${darkMode ? "bg-[#111827] border-[#1E3A5F]" : "bg-white border-gray-200"}`}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Mentor ID, name, email, or department..."
            className={`w-full pl-10 pr-4 h-10 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white focus:border-[#00A3FF]" : "bg-gray-50 border-gray-200 text-gray-900 focus:border-[#005BFF]"}`}
          />
        </div>
        <select
          value={registrationStatus}
          onChange={(e) => setRegistrationStatus(e.target.value)}
          className={`h-10 px-3 rounded-xl border text-sm outline-none cursor-pointer ${darkMode ? "bg-[#080B12] border-[#26364D] text-gray-200" : "bg-gray-50 border-gray-200 text-gray-700"}`}
        >
          <option value="all">All Registration Statuses</option>
          <option value="Not Registered">Not Registered</option>
          <option value="Registration Pending">Registration Pending</option>
          <option value="Registered">Registered</option>
          <option value="Account Active">Account Active</option>
          <option value="Disabled">Disabled</option>
        </select>
      </div>

      {/* Table */}
      <div className={`rounded-2xl border overflow-hidden ${darkMode ? "bg-[#111827] border-[#263449]" : "bg-white border-gray-200"}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className={`border-b text-[11px] font-semibold uppercase tracking-wider ${darkMode ? "bg-[#0B1220] border-[#263449] text-blue-400" : "bg-gray-50 border-gray-200 text-gray-500"}`}>
                <th className="px-5 py-3.5">Mentor ID</th>
                <th className="px-5 py-3.5">Mentor</th>
                <th className="px-5 py-3.5">Department / Designation</th>
                <th className="px-5 py-3.5">Expertise</th>
                <th className="px-5 py-3.5">Registration</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${darkMode ? "divide-[#263449]" : "divide-gray-100"}`}>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                    Loading mentors...
                  </td>
                </tr>
              ) : mentors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-400">
                    No mentors found. Click &quot;Add Mentor&quot; to create your first college mentor record.
                  </td>
                </tr>
              ) : (
                mentors.map((m) => (
                  <tr key={m.id} className={darkMode ? "hover:bg-[#1A2638]" : "hover:bg-blue-50/40"}>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-500 whitespace-nowrap">
                      {m.mentorCode || `MNT-${m.id}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium">{m.name}</div>
                      <div className="text-xs text-gray-400">{m.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div>{m.department || "—"}</div>
                      <div className="text-gray-400">{m.designation || "Mentor"}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {(m.expertise || []).slice(0, 3).map((exp, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-full text-[11px] bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {exp}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <RegistrationStatusBadge status={m.registrationStatus || "Not Registered"} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(m)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                          m.isActive
                            ? "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                            : "bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"
                        }`}
                      >
                        {m.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {m.isActive ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Mentor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-6 shadow-2xl ${darkMode ? "bg-[#111827] border-[#263449] text-white" : "bg-white border-gray-200 text-gray-900"}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Add College Mentor</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateMentor} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1">Mentor ID *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.mentorCode}
                    onChange={(e) => setForm({ ...form, mentorCode: e.target.value.toUpperCase() })}
                    placeholder="e.g. MNT-COL-1001"
                    className={`flex-1 h-10 px-3 rounded-xl border text-sm font-mono outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                  <button
                    type="button"
                    onClick={handleGenerateCode}
                    className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl text-xs font-semibold bg-blue-600/10 text-blue-500 border border-blue-500/25 hover:bg-blue-600 hover:text-white cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Dr. Meera Iyer"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="meera@college.edu"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Phone</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="9876543210"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Department</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="Computer Science"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Designation</label>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    placeholder="Associate Professor"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Expertise (comma-separated)</label>
                  <input
                    type="text"
                    value={form.expertise}
                    onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                    placeholder="React, Node.js, System Design"
                    className={`w-full h-10 px-3 rounded-xl border text-sm outline-none ${darkMode ? "bg-[#080B12] border-[#26364D] text-white" : "bg-gray-50 border-gray-200"}`}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${darkMode ? "border-[#26364D] text-gray-300" : "border-gray-200 text-gray-600"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Creating..." : "Create Mentor Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

