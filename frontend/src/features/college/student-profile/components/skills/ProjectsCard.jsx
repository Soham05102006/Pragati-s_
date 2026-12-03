import React from "react";
import { ExternalLink, Code } from "lucide-react";

export const ProjectsCard = ({ projects = [], darkMode }) => {
  return (
    <div className={`rounded-2xl border p-6 shadow-[0_4px_20px_rgba(0,0,0,0.02)] ${darkMode ? 'bg-[#111827] border-[#1E3A5F]' : 'bg-white border-gray-100'}`}>
      <div className="mb-4">
        <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Academic & Personal Projects</h3>
        <p className="text-xs text-gray-400">Applications built, tech stack utilized, and code bases</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {projects.length === 0 ? (
          <div className="col-span-2 text-center py-6 text-sm text-gray-400">No project listings found.</div>
        ) : (
          projects.map((proj) => (
            <div
              key={proj.id}
              className={`p-5 rounded-xl border flex flex-col justify-between gap-4 transition-all duration-200 ${
                darkMode
                  ? 'border-[#1E3A5F] bg-[#080B12] hover:bg-[#111827]'
                  : 'border-gray-100 bg-slate-50/10 hover:bg-slate-50/30'
              }`}
            >
              <div>
                <div className="flex justify-between items-start gap-4 mb-2">
                  <h4 className={`text-sm font-extrabold leading-snug ${darkMode ? 'text-white' : 'text-gray-800'}`}>{proj.title}</h4>
                  {proj.link && (
                    <a
                      href={proj.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`p-1.5 rounded-lg border transition-colors flex-shrink-0 cursor-pointer ${
                        darkMode
                          ? 'border-[#1E3A5F] bg-[#111827] text-gray-400 hover:text-[#005BFF] hover:bg-[#1E3A5F]'
                          : 'border-gray-100 bg-white text-gray-400 hover:text-indigo-600 hover:bg-slate-50'
                      }`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                <p className={`text-xs leading-relaxed font-medium mb-3 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  {proj.description}
                </p>
              </div>

              {/* Tech Stack tags */}
              <div className={`flex flex-wrap gap-1.5 pt-3 border-t ${darkMode ? 'border-[#1E3A5F]' : 'border-gray-50'}`}>
                {proj.techStack &&
                  proj.techStack.map((tech, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold ${
                        darkMode
                          ? 'bg-[#005BFF]/10 border border-[#005BFF]/20 text-[#005BFF]'
                          : 'bg-indigo-50/50 border border-indigo-100/30 text-indigo-600'
                      }`}
                    >
                      <Code className="w-2.5 h-2.5" />
                      {tech}
                    </span>
                  ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ProjectsCard;
