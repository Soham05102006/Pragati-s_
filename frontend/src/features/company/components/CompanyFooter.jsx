import React from "react";

function CompanyFooter({ darkMode }) {
  const currentYear = new Date().getFullYear();
  return (
    <footer
      className={`mt-auto w-full border-t px-4 py-5 transition-colors duration-300 sm:px-8 sm:py-6 ${
        darkMode
          ? "bg-gray-900 border-gray-800 text-gray-400"
          : "bg-white border-gray-200 text-gray-500"
      }`}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 md:flex-row md:gap-4">
        <div className="text-center text-xs sm:text-sm md:text-left">
          &copy; {currentYear} <span className="font-semibold text-blue-600">Pragati</span> Company Portal. All rights reserved.
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:gap-x-6 sm:text-sm">
          <a href="#support" className="transition-colors hover:text-blue-600">Support</a>
          <a href="#privacy" className="transition-colors hover:text-blue-600">Privacy Policy</a>
          <a href="#terms" className="transition-colors hover:text-blue-600">Terms of Service</a>
        </div>
      </div>
    </footer>
  );
}

export default CompanyFooter;