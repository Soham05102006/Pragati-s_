import { FolderOpen } from "lucide-react";

export default function RecentActivityFeed({ projects = [] }) {
  const recentProjects = [...projects]
    .sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0))
    .slice(0, 4);

  return (
    <div className="bg-white rounded-2xl border p-6 shadow-sm">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">
          Recently Updated Projects
        </h2>
      </div>

      <div className="space-y-5">
        {recentProjects.map((project) => (
            <div key={project.id} className="flex gap-4 items-start">
              <div className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-100 text-[#004ac6]">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold truncate">{project.title}</h3>
                <p className="text-gray-500 text-sm">{project.category || "General"}</p>
                <p className="text-xs text-gray-400 mt-1">
                  {Number.isNaN(Date.parse(project.updatedAt || project.createdAt || ""))
                    ? "Recently"
                    : new Date(project.updatedAt || project.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
        ))}
        {recentProjects.length === 0 && (
          <p className="text-sm text-gray-500">No projects have been updated yet.</p>
        )}
      </div>
    </div>
  );
}