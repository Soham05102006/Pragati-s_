import { useState } from "react";
import { moduleService } from "../services/moduleService";

export function useModules() {
  const [moduleLoading, setModuleLoading] = useState(false);
  const [moduleError, setModuleError] = useState(null);

  const handleAddModule = async (courseId, title, orderIndex) => {
    setModuleLoading(true);
    setModuleError(null);
    try {
      const newModule = await moduleService.addModule(
        courseId,
        title,
        orderIndex,
      );
      return newModule;
    } catch (err) {
      setModuleError(
        err.response?.data?.message ||
          "Failed to insert structural course section.",
      );
      throw err;
    } finally {
      setModuleLoading(false);
    }
  };

  const handleDeleteModule = async (moduleId) => {
    setModuleLoading(true);
    setModuleError(null);
    try {
      await moduleService.deleteModule(moduleId);
      return true;
    } catch (err) {
      setModuleError(
        err.response?.data?.message ||
          "Failed to purge section node module asset.",
      );
      throw err;
    } finally {
      setModuleLoading(false);
    }
  };

  const runModuleOperation = async (operation, fallbackMessage) => {
    setModuleLoading(true);
    setModuleError(null);
    try {
      return await operation();
    } catch (err) {
      setModuleError(err.response?.data?.message || fallbackMessage);
      throw err;
    } finally {
      setModuleLoading(false);
    }
  };

  const handleUpdateModule = (moduleId, title) =>
    runModuleOperation(
      () => moduleService.updateModule(moduleId, title),
      "Failed to save section title.",
    );

  const handleAddLesson = (moduleId, lesson) =>
    runModuleOperation(
      () => moduleService.addLesson(moduleId, lesson),
      "Failed to add lesson.",
    );

  const handleUpdateLesson = (lessonId, updates) =>
    runModuleOperation(
      () => moduleService.updateLesson(lessonId, updates),
      "Failed to save lesson.",
    );

  const handleDeleteLesson = (lessonId) =>
    runModuleOperation(
      () => moduleService.deleteLesson(lessonId),
      "Failed to delete lesson.",
    );

  const handleMoveLesson = (lessonId, moduleId) =>
    runModuleOperation(
      () => moduleService.moveLesson(lessonId, moduleId),
      "Failed to move lesson.",
    );

  const handleReorderLessons = async (moduleId, lessonOrderArray) => {
    setModuleLoading(true);
    setModuleError(null);
    try {
      // Re-map localized ordering models into back-end verification parameters
      // Array standard pattern schema: [{ lessonId, orderIndex }]
      const result = await moduleService.reorderLessons(
        moduleId,
        lessonOrderArray,
      );
      return result;
    } catch (err) {
      setModuleError(
        err.response?.data?.message ||
          "Failed to store sequential positioning orders.",
      );
      throw err;
    } finally {
      setModuleLoading(false);
    }
  };

  const handleReorderModules = async (courseId, moduleOrderArray) => {
    setModuleLoading(true);
    setModuleError(null);
    try {
      // Array standard schema: [{ id, orderIndex }]
      const result = await moduleService.reorderModules(
        courseId,
        moduleOrderArray,
      );
      return result;
    } catch (err) {
      setModuleError(
        err.response?.data?.message || "Failed to update section layout.",
      );
      throw err;
    } finally {
      setModuleLoading(false);
    }
  };

  return {
    moduleLoading,
    moduleError,
    handleAddModule,
    handleDeleteModule,
    handleUpdateModule,
    handleAddLesson,
    handleUpdateLesson,
    handleDeleteLesson,
    handleMoveLesson,
    handleReorderLessons,
    handleReorderModules,
  };
}
