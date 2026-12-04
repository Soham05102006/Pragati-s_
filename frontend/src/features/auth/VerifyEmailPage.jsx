import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmailApi } from "./services/auth.services";
import ThemeToggle from "../../components/common/ThemeToggle";

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [state, setState] = useState({
    loading: Boolean(token),
    success: false,
    message: token ? "Verifying your email address..." : "Missing verification token.",
  });

  useEffect(() => {
    if (!token) return;
    let active = true;
    verifyEmailApi(token).then((res) => {
      if (!active) return;
      setState({
        loading: false,
        success: Boolean(res?.success),
        message: res?.message || (res?.success ? "Email verified successfully." : "Verification link is invalid or expired."),
      });
    });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center p-4 relative transition-colors duration-300">
      <ThemeToggle variant="floating" />
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 text-center">
        <p className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">Pragati Verification</p>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white mt-2">
          {state.loading ? "Verifying Email..." : state.success ? "Email Verified" : "Verification Failed"}
        </h1>
        <p
          className={`mt-4 text-sm rounded-xl border px-4 py-3 ${
            state.loading
              ? "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              : state.success
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400"
          }`}
        >
          {state.message}
        </p>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="w-full mt-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 text-sm transition-colors"
        >
          Continue to Sign In
        </button>
      </div>
    </div>
  );
}

