import { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, X } from "lucide-react";

const ErrorState = ({
  message = "An unexpected error occurred.",
  darkMode = false,
  onClose,
  autoClose = true,
  autoCloseDuration = 5000,
  showBackButton = true,
  onGoBack,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil(autoCloseDuration / 1000)
  );

  useEffect(() => {
    if (!autoClose || !onClose) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [autoClose, autoCloseDuration, onClose]);

  const handleGoBack = () => {
    if (onGoBack) {
      onGoBack();
    } else if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else if (onClose) {
      onClose();
    }
  };

  return (
    <div
      role="alert"
      className={`relative overflow-hidden rounded-2xl border p-5 shadow-lg transition-all ${
        darkMode
          ? "border-red-500/40 bg-[#2D1B1B] text-white"
          : "border-red-300 bg-red-50 text-slate-800"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Left: Icon + Text */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              darkMode ? "bg-red-500/20 text-red-400" : "bg-red-100 text-red-600"
            }`}
          >
            <AlertTriangle size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <h3
              className={`text-sm font-semibold sm:text-base leading-snug ${
                darkMode ? "text-red-300" : "text-red-800"
              }`}
            >
              {message}
            </h3>
            {autoClose && onClose && secondsLeft > 0 && (
              <p
                className={`text-xs mt-1 ${
                  darkMode ? "text-red-400/80" : "text-red-600/80"
                }`}
              >
                Notification will close automatically in {secondsLeft}s
              </p>
            )}
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
          {showBackButton && (
            <button
              type="button"
              onClick={handleGoBack}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                darkMode
                  ? "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                  : "border-red-300 bg-white text-red-700 hover:bg-red-100 shadow-xs"
              }`}
            >
              <ArrowLeft size={14} />
              <span>Go Back</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Dismiss alert"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                darkMode
                  ? "border-slate-800 bg-[#111827] text-gray-300 hover:text-white hover:bg-[#1E3A5F]"
                  : "border-slate-300 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 shadow-xs"
              }`}
            >
              <X size={14} />
              <span>Dismiss</span>
            </button>
          )}
        </div>
      </div>

      {/* Auto-close Progress Bar */}
      {autoClose && onClose && (
        <div
          className={`absolute bottom-0 left-0 h-1 bg-red-500/60 transition-all duration-1000 ease-linear ${
            darkMode ? "bg-red-500" : "bg-red-500"
          }`}
          style={{
            width: `${(secondsLeft / (autoCloseDuration / 1000)) * 100}%`,
          }}
        />
      )}
    </div>
  );
};

export default ErrorState;


