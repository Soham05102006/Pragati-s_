import { useState } from "react";
import CompanyStatusBadge from "./CompanyStatusBadge";
import { Globe, MapPin, Building2 } from "lucide-react";

export default function CompanyHeader({ company, darkMode = false }) {
  const logoSrc = company?.logo || company?.logoUrl || company?.logo_url || "";
  const [failedLogoSrc, setFailedLogoSrc] = useState(null);
  const imgError = Boolean(logoSrc) && failedLogoSrc === logoSrc;

  const companyName = company?.name || "Unknown Company";
  const initials = companyName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "C";

  const rawWebsite = (company?.website || "").trim();
  const websiteHref = rawWebsite
    ? /^https?:\/\//i.test(rawWebsite)
      ? rawWebsite
      : `https://${rawWebsite}`
    : "";

  return (
    <div className={`rounded-2xl border p-6 mb-6 shadow-sm transition ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
      <div className="flex items-start gap-4">
        {logoSrc && !imgError ? (
          <img
            src={logoSrc}
            alt={companyName}
            onError={() => setFailedLogoSrc(logoSrc)}
            className={`w-20 h-20 rounded-2xl object-cover border shrink-0 ${darkMode ? "border-[#383838]" : "border-gray-200"}`}
          />
        ) : (
          <div
            aria-label={companyName}
            className={`w-20 h-20 rounded-2xl border flex items-center justify-center font-bold text-2xl shrink-0 ${
              darkMode
                ? "bg-orange-500/10 text-orange-400 border-orange-500/20"
                : "bg-orange-50 text-orange-600 border-orange-200"
            }`}
          >
            {initials}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h1 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
              {companyName}
            </h1>
            <CompanyStatusBadge status={company?.status || "pending"} darkMode={darkMode} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Building2 size={16} className={darkMode ? "text-slate-400" : "text-slate-500"} />
              <span className={darkMode ? "text-slate-300" : "text-slate-700"}>
                <strong>Industry:</strong>{" "}
                {company?.industry || "Not specified"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <MapPin size={16} className={darkMode ? "text-slate-400" : "text-slate-500"} />
              <span className={darkMode ? "text-slate-300" : "text-slate-700"}>
                <strong>Location:</strong>{" "}
                {company?.location || "Not specified"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Globe size={16} className={darkMode ? "text-slate-400" : "text-slate-500"} />
              {websiteHref ? (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className={`${darkMode ? "text-sky-400" : "text-blue-500"} hover:underline break-all`}
                >
                  {rawWebsite}
                </a>
              ) : (
                <span className={darkMode ? "text-slate-400" : "text-slate-500"}>
                  Not provided
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}