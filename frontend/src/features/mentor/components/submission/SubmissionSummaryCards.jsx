import { Users, CheckCircle2, Hourglass, CircleDashed, TriangleAlert, TrendingUp } from "lucide-react";

export default function SubmissionSummaryCards({ summary = {} }) {
  const cards = [
    { title: "TOTAL", value: summary.total ?? 0, icon: Users, iconBg: "bg-blue-100", iconColor: "text-blue-600" },
    { title: "SUBMITTED", value: summary.submitted ?? 0, icon: CheckCircle2, iconBg: "bg-green-100", iconColor: "text-green-600" },
    { title: "IN PROGRESS", value: summary.inProgress ?? 0, icon: Hourglass, iconBg: "bg-amber-100", iconColor: "text-amber-600" },
    { title: "NOT STARTED", value: summary.notStarted ?? 0, icon: CircleDashed, iconBg: "bg-slate-100", iconColor: "text-slate-600" },
    { title: "LATE", value: summary.late ?? 0, icon: TriangleAlert, iconBg: "bg-red-100", iconColor: "text-red-600" },
    { title: "AVG COMPLETION", value: `${summary.avgCompletion ?? 0}%`, icon: TrendingUp, iconBg: "bg-indigo-100", iconColor: "text-indigo-600" },
  ];
  return <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">{cards.map((card) => { const Icon = card.icon; return <div key={card.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><p className="text-[11px] font-semibold tracking-widest text-slate-500">{card.title}</p><div className={`flex h-10 w-10 items-center justify-center rounded-full ${card.iconBg}`}><Icon className={`h-5 w-5 ${card.iconColor}`} /></div></div><h2 className="text-3xl font-bold text-slate-900">{card.value}</h2></div>; })}</div>;
}
