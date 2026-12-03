import { Building2, MapPin, IndianRupee, Mail, CalendarDays, BadgeCheck } from "lucide-react";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
};

const CompanyDetails = ({ company, darkMode }) => {
  if (!company) return null;

  const textClass = darkMode ? "text-gray-300" : "text-slate-700";
  const labelClass = `text-xs font-semibold uppercase tracking-wide ${darkMode ? "text-gray-400" : "text-slate-500"}`;

  const details = [
    {
      label: "Location",
      value: company.location || "-",
      icon: MapPin,
      iconClass: "text-red-500",
    },
    {
      label: "Package",
      value: company.package || "-",
      icon: IndianRupee,
      iconClass: darkMode ? "text-blue-500" : "text-green-600",
    },
    {
      label: "Email",
      value: company.email || "-",
      icon: Mail,
      iconClass: "text-blue-500",
    },
    {
      label: "Status",
      value: company.status || "Not specified",
      icon: BadgeCheck,
      iconClass: "text-emerald-500",
    },
    {
      label: "Created Date",
      value: formatDate(company.createdAt || company.created_at),
      icon: CalendarDays,
      iconClass: "text-blue-500",
    },
  ];

  return (
    <div className={`rounded-xl border shadow-md p-6 sm:p-8 ${darkMode ? "bg-[#151d30] border-slate-800" : "bg-white border-slate-200"}`}>
      <div className="flex items-center gap-3 mb-7">
        <Building2 className={darkMode ? "text-blue-500" : "text-blue-600"} size={32} />
        <h1 className={`text-2xl sm:text-3xl font-bold ${darkMode ? "text-white" : "text-slate-900"}`}>
          {company.name || company.company || "Company Details"}
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {details.map(({ label, value, icon: Icon, iconClass }) => (
          <div key={label} className="flex items-start gap-3 min-w-0">
            <Icon className={`${iconClass} mt-1 shrink-0`} size={20} />
            <div className="min-w-0">
              <p className={labelClass}>{label}</p>
              <p className={`mt-1 text-sm sm:text-base break-words ${textClass}`}>
                {label === "Email" && company.email ? (
                  <a href={`mailto:${company.email}`} className="hover:underline">{value}</a>
                ) : value}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CompanyDetails;


