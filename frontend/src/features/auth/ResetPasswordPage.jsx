import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { resetPasswordApi } from "./services/auth.services";
import ThemeToggle from "../../components/common/ThemeToggle";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!token) {
      setStatus({ type: "error", text: "Missing or invalid password reset token." });
      return;
    }
    if (newPassword.length < 8) {
      setStatus({ type: "error", text: "Password must be at least 8 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: "error", text: "Passwords do not match." });
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: "", text: "" });
    try {
      const res = await resetPasswordApi({ token, newPassword, confirmPassword });
      if (res?.success) {
        setStatus({
          type: "success",
          text: res.message || "Password reset successfully. You can now sign in.",
        });
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setStatus({
          type: "error",
          text: res?.message || "Could not reset password.",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center p-4 relative transition-colors duration-300">
      <ThemeToggle variant="floating" />
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8">
        <p className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">Pragati Account Security</p>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-2">Choose a new password</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-6">
          Enter a new password of at least 8 characters.
        </p>

        {status.text && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              status.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
            }`}
          >
            {status.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 characters)"
            autoComplete="new-password"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
          />
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            autoComplete="new-password"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
          />
          <button
            type="submit"
            disabled={isSubmitting || !token}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 text-sm disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? "Resetting password..." : "Reset Password"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="w-full mt-4 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          &larr; Go to sign in
        </button>
      </div>
    </div>
  );
}

