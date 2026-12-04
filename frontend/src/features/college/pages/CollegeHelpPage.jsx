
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

    if (
      !ticket.name.trim() ||
      !ticket.email.trim() ||
      !ticket.message.trim()
    ) {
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
        setTicket({
          name: "",
          email: "",
          category: "Technical Issue",
          message: "",
        });

        if (res.emailNotification?.accepted) {
          toast.success("Support ticket submitted and confirmation email accepted by Resend.");
        } else if (res.emailNotification?.testingRestricted) {
          toast.success("Support ticket saved! (Resend testing sender only delivers to your Resend account email.)");
        } else {
          toast.success(res.message || "Support ticket submitted! Our team will contact you shortly.");
        }
      } else {
        toast.error(res?.message || "Failed to submit support ticket");
      }
    } catch (err) {
      toast.error(
        err.message || "An error occurred while submitting ticket"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cardStyle = darkMode
    ? "bg-[#080D1B] border-[#1E293B] shadow-[0_4px_25px_rgba(0,0,0,0.25)]"
    : "bg-white border-[#DCE6F7] shadow-sm";

  const mutedText = darkMode
    ? "text-[#94A3B8]"
    : "text-gray-500";

  const inputStyle = `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-all duration-300 ${
    darkMode
      ? "bg-[#050914] border-[#263653] text-white placeholder:text-gray-600 focus:border-[#2563EB] focus:shadow-[0_0_12px_rgba(37,99,235,0.2)]"
      : "bg-white border-gray-300 text-gray-800 placeholder:text-gray-400 focus:border-[#2563EB] focus:shadow-[0_0_12px_rgba(37,99,235,0.12)]"
  }`;

  const iconBoxStyle =
    "w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center text-[#3B82F6] shrink-0";

  const labelStyle = `block text-xs font-semibold mb-2 ${
    darkMode ? "text-gray-300" : "text-gray-700"
  }`;

  return (
    <div
      className={`min-h-screen p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-8 ${
        darkMode ? "text-white" : "text-[#111827]"
      }`}
    >
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/30 flex items-center justify-center">
            <HelpCircle className="w-6 h-6 text-[#3B82F6]" />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Help & Support Center
            </h1>

            <p className={`text-sm mt-1 ${mutedText}`}>
              Find answers to common questions or reach out to the Uptoskills
              technical support team.
            </p>
          </div>
        </div>

        <div className="h-0.5 w-24 bg-linear-to-r from-[#2563EB] to-transparent mt-5 rounded-full" />
      </div>

      {/* Support Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {/* Email Support */}
        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className={iconBoxStyle}>
            <Mail className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <h3 className="text-sm font-bold">Email Support</h3>

            <p className={`text-xs mt-1 break-all ${mutedText}`}>
              support@uptoskills.com
            </p>

            <span className="inline-flex items-center gap-1.5 mt-3 text-[11px] font-semibold text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Avg. response: &lt; 2 hrs
            </span>
          </div>
        </div>

        {/* Helpline */}
        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className={iconBoxStyle}>
            <Phone className="w-5 h-5" />
          </div>

          <div>
            <h3 className="text-sm font-bold">Helpline</h3>

            <p className={`text-xs mt-1 ${mutedText}`}>
              +91 98765 43210
            </p>

            <span className="inline-block mt-3 text-[11px] font-semibold text-[#3B82F6]">
              Toll-free for Colleges
            </span>
          </div>
        </div>

        {/* Working Hours */}
        <div
          className={`rounded-2xl border p-5 flex items-start gap-3.5 transition-all duration-300 hover:border-[#2563EB]/50 ${cardStyle}`}
        >
          <div className={iconBoxStyle}>
            <Clock className="w-5 h-5" />
          </div>

          <div>
            <h3 className="text-sm font-bold">Working Hours</h3>

            <p className={`text-xs mt-1 ${mutedText}`}>
              Monday – Friday
            </p>

            <span className={`inline-block mt-3 text-[11px] font-semibold ${mutedText}`}>
              9:00 AM – 6:00 PM IST
            </span>
          </div>
        </div>
      </div>

      {/* FAQs Section */}
      <section
        className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:border-[#2563EB]/40 ${cardStyle}`}
      >
        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-[#64748B]/20">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-[#3B82F6]" />
          </div>

          <div>
            <h2 className="text-base font-bold">
              Frequently Asked Questions
            </h2>

            <p className={`text-xs mt-1 ${mutedText}`}>
              Quick answers to common college management questions
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, index) => {
            const isOpen = openFaq === index;

            return (
              <div
                key={index}
                className={`rounded-xl border overflow-hidden transition-all duration-300 ${
                  isOpen
                    ? "border-[#2563EB]/60 shadow-[0_0_14px_rgba(37,99,235,0.08)]"
                    : darkMode
                      ? "border-[#263653] bg-[#050914]"
                      : "border-gray-200 bg-[#F8FAFC]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? -1 : index)}
                  className="w-full px-4 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#2563EB]/5 transition-colors"
                >
                  <span className="text-sm font-semibold">
                    {faq.q}
                  </span>

                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-all duration-300 ${
                      isOpen
                        ? "rotate-180 text-[#3B82F6]"
                        : "text-gray-400"
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    className={`px-4 pb-4 pt-3 text-xs leading-relaxed border-t border-[#2563EB]/20 ${
                      darkMode ? "text-[#94A3B8]" : "text-gray-600"
                    }`}
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Support Ticket Submission */}
      <section
        className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 hover:border-[#2563EB]/40 ${cardStyle}`}
      >
        <div className="flex items-center gap-3 pb-4 border-b border-[#64748B]/20">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 border border-[#2563EB]/20 flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-[#3B82F6]" />
          </div>

          <div>
            <h2 className="text-base font-bold">
              Submit a Support Ticket
            </h2>

            <p className={`text-xs mt-1 ${mutedText}`}>
              Need personalized assistance? Send a message directly to our
              engineering desk.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmitTicket}
          className="mt-5 space-y-5 max-w-xl"
        >
          {/* Name and Email */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelStyle}>
                Your Name *
              </label>

              <input
                type="text"
                required
                placeholder="Dr. Rajesh Sharma"
                value={ticket.name}
                onChange={(e) =>
                  setTicket((prev) => ({
                    ...prev,
                    name: e.target.value,
                  }))
                }
                className={inputStyle}
              />
            </div>

            <div>
              <label className={labelStyle}>
                Official Email *
              </label>

              <input
                type="email"
                required
                placeholder="admin@college.edu"
                value={ticket.email}
                onChange={(e) =>
                  setTicket((prev) => ({
                    ...prev,
                    email: e.target.value,
                  }))
                }
                className={inputStyle}
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className={labelStyle}>
              Category
            </label>

            <select
              value={ticket.category}
              onChange={(e) =>
                setTicket((prev) => ({
                  ...prev,
                  category: e.target.value,
                }))
              }
              className={`${inputStyle} ${
                darkMode ? "scheme:dark" : ""
              }`}
            >
              <option value="Technical Issue">
                Technical Issue
              </option>

              <option value="Placement Drive Configuration">
                Placement Drive Configuration
              </option>

              <option value="Student Nomination Discrepancy">
                Student Nomination Discrepancy
              </option>

              <option value="Report Generation & Export">
                Report Generation & Export
              </option>

              <option value="Feature Request">
                Feature Request
              </option>
            </select>
          </div>

          {/* Issue Description */}
          <div>
            <label className={labelStyle}>
              Description of the Issue *
            </label>

            <textarea
              rows={4}
              required
              placeholder="Describe what you experienced or what assistance you need..."
              value={ticket.message}
              onChange={(e) =>
                setTicket((prev) => ({
                  ...prev,
                  message: e.target.value,
                }))
              }
              className={`${inputStyle} resize-y min-h-27.5`}
            />
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm text-white bg-[#2563EB] border border-[#3B82F6] shadow-[0_0_15px_rgba(37,99,235,0.25)] hover:bg-[#1D4ED8] hover:shadow-[0_0_25px_rgba(37,99,235,0.45)] active:scale-95 transition-all duration-300 ${
              isSubmitting
                ? "opacity-60 cursor-not-allowed"
                : ""
            }`}
          >
            <Send className="w-4 h-4" />

            {isSubmitting
              ? "Sending Ticket..."
              : "Submit Ticket"}
          </button>
        </form>
      </section>
    </div>
  );
}
