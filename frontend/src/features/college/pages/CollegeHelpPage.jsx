import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  HelpCircle,
  Mail,
  Phone,
  Clock,
  ChevronDown,
  Send,
  MessageSquare,
  BookOpen,
  CheckCircle2,
} from "lucide-react";
import toast from "react-hot-toast";
import { submitSupportTicket } from "../services/collegeService";

const FAQS = [
  {
    q: "How do I edit department courses and student details?",
    a: "Navigate to Departments from the sidebar, click the 'Edit' button on any department card. You can update the department name, code, HOD name, total students, and total courses. When you click 'Update Department', both the relational course count and statistics are automatically persisted.",
  },
  {
    q: "How do I create and view Placement Drives?",
    a: "Open 'Placement Drives' from the sidebar. You can view all upcoming, active, and completed placement drives with their evaluation rounds, registered candidate counts, and minimum CGPA criteria. Click 'Create Drive' to configure a new drive schedule and add interview rounds.",
  },
  {
    q: "How does Bulk Student Nomination work?",
    a: "On the 'Student Nomination' page, select an active placement drive from the dropdown. The system automatically filters eligible students based on the drive's cutoff criteria. Check the students you want to submit and click 'Bulk Nominate'. You can also track each candidate through the 5-stage nomination lifecycle.",
  },
  {
    q: "How do I export placement reports as PDF?",
    a: "Go to 'Reports', choose your report type (Placement, Nominations, or Companies), configure any desired batch/department filters, and click 'Export PDF'. The system generates a genuine, high-resolution binary PDF report ready for download.",
  },
  {
    q: "Why are some students marked as ineligible for a drive?",
    a: "Student eligibility is determined by the drive's CGPA cutoff, allowed branches/departments, and current active backlogs. If a student does not meet the CGPA or branch requirement, the nomination module disables nomination to ensure institutional compliance.",
  },
];

export default function CollegeHelpPage() {
  const { darkMode } = useOutletContext() || {};
  const [openFaq, setOpenFaq] = useState(0);
  const [ticket, setTicket] = useState({
    name: "",
    email: "",
    category: "Technical Issue",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!ticket.name.trim() || !ticket.email.trim() || !ticket.message.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await submitSupportTicket({
        name: ticket.name.trim(),
        email: ticket.email.trim(),
        category: ticket.category,
        message: ticket.message.trim(),
      });

      if (res && res.success) {
        setTicket({ name: "", email: "", category: "Technical Issue", message: "" });
        toast.success(res.message || "Support ticket submitted! Our team will contact you shortly.");
      } else {
        toast.error((res && res.message) || "Failed to submit support ticket");
      }
    } catch (err) {
      toast.error(err.message || "An error occurred while submitting ticket");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`p-6 max-w-5xl mx-auto space-y-8 ${darkMode ? "text-white" : "text-gray-800"}`}>
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2.5">
          <HelpCircle className="w-7 h-7 text-[#ff6d34]" />
          Help & Support Center
        </h1>
        <p className={`text-sm mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
          Find answers to common questions or reach out to the Uptoskills technical support team.
        </p>
      </div>

      {/* Support Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/10 flex items-center justify-center text-[#ff6d34] flex-shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Email Support</h3>
            <p className={`text-xs mt-0.5 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              support@uptoskills.com
            </p>
            <span className="inline-block mt-2 text-[11px] font-semibold text-emerald-500">
              Avg. response: &lt; 2 hrs
            </span>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-500 flex-shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Helpline</h3>
            <p className={`text-xs mt-0.5 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              +91 98765 43210
            </p>
            <span className="inline-block mt-2 text-[11px] font-semibold text-blue-500">
              Toll-free for Colleges
            </span>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all ${
            darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center text-purple-500 flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Working Hours</h3>
            <p className={`text-xs mt-0.5 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              Monday – Friday
            </p>
            <span className={`inline-block mt-2 text-[11px] font-semibold ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              9:00 AM – 6:00 PM IST
            </span>
          </div>
        </div>
      </div>

      {/* FAQs Section */}
      <div
        className={`rounded-2xl border p-6 transition-all ${
          darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
        }`}
      >
        <div className="flex items-center gap-2.5 mb-5 pb-3 border-b border-gray-100 dark:border-[#3D3D3D]">
          <BookOpen className="w-5 h-5 text-[#ff6d34]" />
          <h2 className="text-base font-bold">Frequently Asked Questions</h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className={`rounded-xl border transition-all ${
                  darkMode ? "border-[#3D3D3D] bg-[#1A1A1A]" : "border-gray-200 bg-gray-50/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : index)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4"
                >
                  <span className="text-sm font-semibold">{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 flex-shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#ff6d34]" : "text-gray-400"
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-[#2D2D2D]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Support Ticket Submission */}
      <div
        className={`rounded-2xl border p-6 transition-all ${
          darkMode ? "bg-[#2D2D2D] border-[#3D3D3D]" : "bg-white border-gray-100 shadow-sm"
        }`}
      >
        <div className="flex items-center gap-2.5 mb-2 pb-3 border-b border-gray-100 dark:border-[#3D3D3D]">
          <MessageSquare className="w-5 h-5 text-[#ff6d34]" />
          <div>
            <h2 className="text-base font-bold">Submit a Support Ticket</h2>
            <p className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              Need personalized assistance? Send a message directly to our engineering desk.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitTicket} className="mt-5 space-y-4 max-w-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                Your Name *
              </label>
              <input
                type="text"
                required
                placeholder="Dr. Rajesh Sharma"
                value={ticket.name}
                onChange={(e) => setTicket((prev) => ({ ...prev, name: e.target.value }))}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                    : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
                }`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
                Official Email *
              </label>
              <input
                type="email"
                required
                placeholder="admin@college.edu"
                value={ticket.email}
                onChange={(e) => setTicket((prev) => ({ ...prev, email: e.target.value }))}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                  darkMode
                    ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                    : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
                }`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
              Category
            </label>
            <select
              value={ticket.category}
              onChange={(e) => setTicket((prev) => ({ ...prev, category: e.target.value }))}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                darkMode
                  ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                  : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
              }`}
            >
              <option value="Technical Issue">Technical Issue</option>
              <option value="Placement Drive Configuration">Placement Drive Configuration</option>
              <option value="Student Nomination Discrepancy">Student Nomination Discrepancy</option>
              <option value="Report Generation & Export">Report Generation & Export</option>
              <option value="Feature Request">Feature Request</option>
            </select>
          </div>

          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
              Description of the Issue *
            </label>
            <textarea
              rows={4}
              required
              placeholder="Describe what you experienced or what assistance you need..."
              value={ticket.message}
              onChange={(e) => setTicket((prev) => ({ ...prev, message: e.target.value }))}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${
                darkMode
                  ? "bg-[#1A1A1A] border-[#3D3D3D] text-white focus:border-[#ff6d34]"
                  : "bg-white border-gray-300 text-gray-800 focus:border-[#ff6d34]"
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs text-white bg-[#ff6d34] hover:bg-[#e85d2b] transition-colors ${
              isSubmitting ? "opacity-70 cursor-not-allowed" : ""
            }`}
          >
            <Send className="w-4 h-4" />
            {isSubmitting ? "Sending Ticket..." : "Submit Ticket"}
          </button>
        </form>
      </div>
    </div>
  );
}

