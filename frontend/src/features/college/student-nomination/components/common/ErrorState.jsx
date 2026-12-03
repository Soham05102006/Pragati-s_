import React from "react";
import { AlertCircle, RefreshCw, ArrowLeft } from "lucide-react";
import { useOutletContext } from "react-router-dom";

const ErrorState = ({
  message = "An error occurred while handling records.",
  onRetry,
  retryLabel = "Reload Records",
}) => {
  const { darkMode = false } = useOutletContext() || {};

  return (
    <div
      className={`relative overflow-hidden w-full rounded-3xl border p-12 text-center transition-all duration-300 shadow-md ${
        darkMode
          ? "bg-[#0D1119] border-[#1F2A3D] shadow-black/20"
          : "bg-white border-slate-200 shadow-slate-100/80"
      }`}
    >
      {/* Top Accent Stripe */}
      <div
        className={`absolute top-0 left-0 right-0 h-[5px] bg-gradient-to-r ${
          darkMode ? "from-[#8FB4F5] to-[#cc5829]" : "from-[#1558C9] to-[#1249A8]"
        }`}
      />

      <div className="relative flex flex-col items-center justify-center max-w-md mx-auto">
        {/* Icon Container */}
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-2xl mb-5 ${
            darkMode ? "bg-[#1F2A3D] text-[#8FB4F5]" : "bg-blue-50 text-[#1558C9]"
          }`}
        >
          <AlertCircle size={26} strokeWidth={2.5} />
        </div>

        {/* Title */}
        <h3
          className={`text-xl font-bold tracking-tight mb-2 ${
            darkMode ? "text-white" : "text-slate-900"
          }`}
        >
          Something went wrong
        </h3>

        {/* Error Message */}
        <p
          className={`text-sm font-medium leading-relaxed mb-6 ${
            darkMode ? "text-slate-400" : "text-slate-500"
          }`}
        >
          {message}
        </p>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.history.back()}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
              darkMode
                ? "border-[#1F2A3D] bg-[#111827] text-gray-300 hover:text-white hover:bg-[#1E3A5F]"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 shadow-xs"
            }`}
          >
            <ArrowLeft size={15} />
            <span>Go Back</span>
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="group flex items-center gap-2 bg-[#1558C9] hover:bg-[#1249A8] text-white text-sm font-semibold px-6 py-2.5 rounded-xl shadow-sm transition-all duration-200 active:scale-[0.98] cursor-pointer"
            >
              <RefreshCw
                size={15}
                className="group-hover:rotate-180 transition-transform duration-500 ease-out"
              />
              {retryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ErrorState;