import { useState, useEffect } from "react";
import { getCompanies } from "../services/companyService";

export default function DriveCreateModal({
  isOpen = true,
  onClose,
  addDrive,
  onSave,
  darkMode = false,
}) {
  const [companies, setCompanies] = useState([]);
  const [formData, setFormData] = useState({
    title: "",
    company: "",
    minGPA: "",
    requiredSkills: "",
    maxOpenings: "",
    deadline: "",
  });

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const list = await getCompanies();
        setCompanies(list);
        if (list.length > 0) {
          setFormData((prev) => ({
            ...prev,
            company: String(list[0].id),
          }));
        }
      } catch (err) {
        console.error("Error loading companies for drive creation:", err);
      }
    };
    fetchCompanies();
  }, []);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const selectedCompany = companies.find(c => String(c.id) === String(formData.company));
    const newDrive = {
      id: `drive_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      title: formData.title,
      company: selectedCompany ? { id: selectedCompany.id, name: selectedCompany.name } : { name: "" },
      status: "active",
      currentStage: "screening",
      candidates: Number(formData.maxOpenings) || 0,
      minGPA: parseFloat(formData.minGPA) || 0,
      requiredSkills: formData.requiredSkills,
      maxOpenings: parseInt(formData.maxOpenings, 10) || 0,
      deadline: formData.deadline,
    };

    const saveFn = onSave || addDrive;
    if (saveFn) {
      saveFn(newDrive);
    }
    if (onClose) {
      onClose();
    }
  };

  const inputClasses = `w-full border p-2.5 rounded-xl text-xs outline-none transition ${
    darkMode
      ? "bg-[#1E1E1E] border-[#383838] text-white placeholder:text-gray-500 focus:border-orange-500"
      : "bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-orange-500"
  }`;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
      <div
        className={`p-6 rounded-2xl border shadow-2xl w-full max-w-lg ${
          darkMode
            ? "bg-[#242424] border-[#383838] text-white"
            : "bg-white border-gray-200 text-gray-900"
        }`}
      >
        <h2 className="text-xl font-bold mb-4">Create Recruitment Drive</h2>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="text-xs font-semibold text-gray-400 block mb-1">
              Drive Title
            </label>
            <input
              type="text"
              name="title"
              placeholder="e.g. Graduate Software Engineer 2026"
              value={formData.title}
              className={inputClasses}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-400 block mb-1">
              Partner Company
            </label>
            <select
              name="company"
              value={formData.company}
              className={inputClasses}
              onChange={handleChange}
              required
            >
              <option value="">Select Company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-400 block mb-1">
                Minimum CGPA
              </label>
              <input
                type="number"
                step="0.1"
                name="minGPA"
                placeholder="e.g. 7.0"
                value={formData.minGPA}
                className={inputClasses}
                onChange={handleChange}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-400 block mb-1">
                Max Openings
              </label>
              <input
                type="number"
                name="maxOpenings"
                placeholder="e.g. 25"
                value={formData.maxOpenings}
                className={inputClasses}
                onChange={handleChange}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-400 block mb-1">
              Required Skills
            </label>
            <input
              type="text"
              name="requiredSkills"
              placeholder="React, Node.js, SQL"
              value={formData.requiredSkills}
              className={inputClasses}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-400 block mb-1">
              Application Deadline
            </label>
            <input
              type="date"
              name="deadline"
              value={formData.deadline}
              className={inputClasses}
              onChange={handleChange}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                darkMode
                  ? "border-[#383838] text-gray-300 hover:bg-[#2A2A2A]"
                  : "border-gray-200 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer shadow-xs"
            >
              Create Drive
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}