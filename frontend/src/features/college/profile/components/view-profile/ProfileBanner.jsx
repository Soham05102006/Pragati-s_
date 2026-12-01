
import { Edit2, BadgeCheck, Building2, CalendarDays, Layers3, Users } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router-dom';

export default function ProfileBanner({ profile }) {
  const { darkMode } = useOutletContext() || {};
  const navigate = useNavigate();

  if (!profile) return null;

  const initials =
    profile.name
      ?.split(' ')
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'NA';

  const details = [
    {
      label: 'Profile Code',
      value: profile.profile_code || 'N/A',
      icon: Building2,
    },
    {
      label: 'Established',
      value: profile.established || 'N/A',
      icon: CalendarDays,
    },
    {
      label: 'Category',
      value: profile.category || 'N/A',
      icon: Layers3,
    },
    {
      label: 'Partners',
      value: profile.partners ?? '-',
      icon: Users,
    },
  ];

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border mb-6 transition-colors duration-300 ${
        darkMode
          ? 'bg-[#090D18] border-[#1E293B]'
          : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      {/* Decorative background */}
      <div className="absolute top-0 right-0 w-72 h-72 bg-[#2563EB]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#3B82F6]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative p-5 sm:p-7 lg:p-8">

        {/* Main Profile Section */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-8">

          {/* College Logo */}
          <div className="flex justify-center lg:justify-start shrink-0">
            <div className="relative">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl p-[3px] bg-gradient-to-br from-[#60A5FA] via-[#2563EB] to-[#1E3A8A] shadow-lg shadow-blue-600/20">
                <div
                  className={`w-full h-full rounded-[13px] overflow-hidden flex items-center justify-center ${
                    darkMode ? 'bg-[#111827]' : 'bg-slate-50'
                  }`}
                >
                  {profile.logoUrl ? (
                    <img
                      src={profile.logoUrl}
                      alt={`${profile.name} logo`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl font-extrabold tracking-tight bg-gradient-to-br from-[#60A5FA] to-[#1D4ED8] bg-clip-text text-transparent">
                      {initials}
                    </span>
                  )}
                </div>
              </div>

              {profile.verified && (
                <div className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl bg-[#2563EB] border-[3px] border-white dark:border-[#090D18] flex items-center justify-center shadow-md">
                  <BadgeCheck className="w-5 h-5 text-white" />
                </div>
              )}
            </div>
          </div>

          {/* Profile Information */}
          <div className="flex-1 min-w-0 text-center lg:text-left">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">

              <div className="min-w-0">
                <div className="flex flex-wrap justify-center lg:justify-start items-center gap-2 mb-3">
                  <span className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#3B82F6]">
                    Institution Profile
                  </span>

                  {profile.verified && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        darkMode
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          : 'bg-blue-50 text-blue-700 border-blue-100'
                      }`}
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      Verified
                    </span>
                  )}
                </div>

                <h1
                  className={`text-2xl sm:text-3xl font-bold tracking-tight break-words ${
                    darkMode ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {profile.name || 'College Name'}
                </h1>

                <p
                  className={`text-sm mt-2 ${
                    darkMode ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  Manage your institution information and profile details.
                </p>
              </div>

              {/* Edit Button */}
              <button
                onClick={() => navigate('/college/update-profile')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.98] transition-all duration-200 shadow-lg shadow-blue-600/20 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
              >
                <Edit2 className="w-4 h-4" />
                Edit Profile
              </button>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div
          className={`my-7 border-t ${
            darkMode ? 'border-slate-800' : 'border-slate-100'
          }`}
        />

        {/* Profile Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {details.map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className={`group flex items-center gap-3 p-4 rounded-xl border transition-all duration-200 ${
                darkMode
                  ? 'bg-[#111827]/80 border-slate-800 hover:border-blue-500/40'
                  : 'bg-slate-50/80 border-slate-100 hover:border-blue-200 hover:bg-blue-50/40'
              }`}
            >
              <div
                className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center ${
                  darkMode
                    ? 'bg-blue-500/10 text-blue-400'
                    : 'bg-blue-100 text-blue-700'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>

              <div className="min-w-0">
                <p
                  className={`text-[10px] font-bold uppercase tracking-[0.12em] mb-1 ${
                    darkMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {label}
                </p>

                <p
                  title={String(value)}
                  className={`text-sm font-semibold truncate ${
                    darkMode ? 'text-slate-100' : 'text-slate-800'
                  }`}
                >
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
