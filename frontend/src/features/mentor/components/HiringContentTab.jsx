import { GraduationCap, BriefcaseBusiness } from "lucide-react";

function RequirementCard({ item, kind, onToggle, saving }) {
  return (
    <div className="flex items-center justify-between rounded-xl border px-5 py-4 transition hover:bg-gray-50">
      <div><h3 className="font-semibold text-gray-800">{item.title}</h3><p className="text-sm text-gray-500">{item.category || kind}</p></div>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
        <span>{item.required ? "Required" : "Optional"}</span>
        <input type="checkbox" checked={Boolean(item.required)} disabled={saving} onChange={(event) => onToggle(item.id, event.target.checked)} className="h-4 w-4 accent-blue-600" />
      </label>
    </div>
  );
}

export default function HiringContentTab({ data, onCourseToggle, onProjectToggle, saving = false }) {
  const courses = data?.courses || [];
  const projects = data?.projects || [];
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-lg bg-blue-50 p-2"><GraduationCap className="h-5 w-5 text-blue-600" /></div><div><h2 className="text-lg font-semibold">Required Courses</h2><p className="text-sm text-gray-500">Courses from your database.</p></div></div><span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">{courses.filter((item) => item.required).length} Selected</span></div>
        <div className="space-y-3">{courses.length ? courses.map((item) => <RequirementCard key={item.id} item={item} kind="Course" onToggle={onCourseToggle} saving={saving} />) : <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">No courses are assigned to this drive.</p>}</div>
      </section>
      <section className="rounded-xl border bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><div className="rounded-lg bg-orange-50 p-2"><BriefcaseBusiness className="h-5 w-5 text-orange-600" /></div><div><h2 className="text-lg font-semibold">Practical Projects</h2><p className="text-sm text-gray-500">Projects from your database.</p></div></div><span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">{projects.filter((item) => item.required).length} Selected</span></div>
        <div className="space-y-3">{projects.length ? projects.map((item) => <RequirementCard key={item.id} item={item} kind="Project" onToggle={onProjectToggle} saving={saving} />) : <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">No projects are assigned to this drive.</p>}</div>
      </section>
    </div>
  );
}
