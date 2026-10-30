import { useState } from "react";
import CurriculumOverview from "../curriculum/CurriculumOverview";
import SectionBlock from "../curriculum/SectionBlock";
import AddSectionButton from "../curriculum/AddSectionButton";
import ReorderSectionsModal from "../curriculum/ReorderSectionsModal";
import { useModules } from "../../../../hooks/useModules.js";

export default function Step2Curriculum({
  courseData,
  onUpdate,
  onNext,
  onBack,
}) {
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);

  const {
    moduleLoading,
    moduleError,
    handleAddModule,
    handleDeleteModule,
    handleUpdateModule,
    handleAddLesson,
    handleUpdateLesson,
    handleDeleteLesson,
    handleMoveLesson,
  } = useModules();

  const modules = courseData.modules || [];

  const handleUpdateModules = (updatedModules) => {
    onUpdate({ modules: updatedModules });
  };

  const handleAddSection = async () => {
    try {
      const orderIndex = modules.length;

      const title = `Section ${modules.length + 1}`;
      const newModule = await handleAddModule(
        courseData.courseId, // courseId
        title,
        orderIndex,
      );

      handleUpdateModules([
        ...modules,
        {
          id: newModule.moduleId,
          title,
          status: "Draft",
          duration: "00m",
          lectures: [],
        },
      ]);
    } catch (error) {
      console.error("Failed to create module:", error);
    }
  };

  const handleDeleteSection = async (moduleId) => {
    try {
      await handleDeleteModule(moduleId);
      handleUpdateModules(modules.filter((m) => m.id !== moduleId));
    } catch (error) {
      console.error("Failed to delete course section:", error);
    }
  };

  const handleRenameSection = async (moduleId, title) => {
    try {
      await handleUpdateModule(moduleId, title);
      handleUpdateModules(modules.map((module) =>
        module.id === moduleId ? { ...module, title } : module,
      ));
      return true;
    } catch (error) {
      console.error("Failed to update course section:", error);
      return false;
    }
  };

  const handleAddLecture = async (moduleId, type) => {
    const sectionIndex = modules.findIndex((module) => module.id === moduleId);
    const section = modules[sectionIndex];
    if (!section) return;
    const title = `${sectionIndex + 1}.${(section.lectures || []).length + 1} New ${type} Resource`;
    try {
      const lesson = await handleAddLesson(moduleId, {
        title,
        type,
        estimatedDuration: 300,
        status: "draft",
      });
      handleUpdateModules(modules.map((module) =>
        module.id === moduleId
          ? {
              ...module,
              lectures: [
                ...(module.lectures || []),
                {
                  id: lesson.lessonId,
                  title,
                  type: lesson.type || type,
                  duration: "05:00",
                  status: lesson.status,
                },
              ],
            }
          : module,
      ));
    } catch (error) {
      console.error("Failed to add course lesson:", error);
    }
  };

  const handleRenameLecture = async (moduleId, lessonId, title) => {
    try {
      await handleUpdateLesson(lessonId, { title });
      handleUpdateModules(modules.map((module) =>
        module.id === moduleId
          ? {
              ...module,
              lectures: (module.lectures || []).map((lecture) =>
                lecture.id === lessonId ? { ...lecture, title } : lecture,
              ),
            }
          : module,
      ));
      return true;
    } catch (error) {
      console.error("Failed to update course lesson:", error);
      return false;
    }
  };

  const handleRemoveLecture = async (moduleId, lessonId) => {
    try {
      await handleDeleteLesson(lessonId);
      handleUpdateModules(modules.map((module) =>
        module.id === moduleId
          ? {
              ...module,
              lectures: (module.lectures || []).filter((lecture) => lecture.id !== lessonId),
            }
          : module,
      ));
    } catch (error) {
      console.error("Failed to delete course lesson:", error);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Left Overview Panel Component */}
      <div className="space-y-4">
        <CurriculumOverview courseData={courseData} modules={modules} />
      </div>

      {/* Right Canvas Main Builder Panel Container */}
      <div className="lg:col-span-3 bg-white p-6 rounded-xl border border-gray-200">
        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
          <div>
            <h2 className="text-md font-bold text-gray-800">
              Course Curriculum
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Add sections and lectures to build your course structure.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsReorderModalOpen(true)}
              disabled={modules.length < 2 || moduleLoading}
              className="px-3 py-1.5 text-xs font-semibold text-gray-700 border border-gray-300 rounded-lg flex items-center gap-1.5 hover:bg-gray-50 transition-colors"
            >
              Reorder Sections
            </button>
            <AddSectionButton
              onClick={handleAddSection}
              disabled={moduleLoading}
            />
          </div>
        </div>

        {moduleError && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {moduleError}
          </div>
        )}

        {/* Dynamic Section Mapping Blocks */}
        <div className="space-y-4">
          {modules.map((section) => (
            <SectionBlock
              key={section.id}
              section={section}
              onRenameSection={handleRenameSection}
              onAddLecture={handleAddLecture}
              onRenameLecture={handleRenameLecture}
              onDeleteLecture={handleRemoveLecture}
              onDeleteSection={handleDeleteSection}
            />
          ))}
        </div>
      </div>

      {/* Persistent Steps Multi-Navigation Control Footer Bar */}
      <div className="col-span-1 lg:col-span-4 bg-white border border-gray-200 p-4 rounded-xl flex justify-between items-center mt-6">
        <button
          onClick={onBack}
          className="px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium rounded-lg text-sm transition-colors"
        >
          ← Back: Basic Information
        </button>
        <button
          onClick={onNext}
          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition-colors"
        >
          Next: Pricing →
        </button>
      </div>

      {/* Modals Injections Portal */}
      {isReorderModalOpen && (
        <ReorderSectionsModal
          courseId={courseData.courseId}
          modules={modules}
          onClose={() => setIsReorderModalOpen(false)}
          onSave={handleUpdateModules}
          onMoveLesson={handleMoveLesson}
          error={moduleError}
        />
      )}
    </div>
  );
}
