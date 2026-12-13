import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { CourseContext } from "../contexts/CourseContext";
import { EMPTY_SYNC_PROGRESS } from "../contexts/UIContext";
import { courseService, cezService, UnauthorizedError } from "../services";
import { useAuth } from "./useAuth";
import { useCezStatus } from "./useCezSync";
import { useUI } from "./useUI";

export function useCourse() {
  const ctx = useContext(CourseContext);
  if (!ctx) {
    throw new Error("useCourse must be used within a CourseProvider");
  }

  const { t } = useTranslation();
  const { handleLogout } = useAuth();
  const { setError, setSyncing, setSyncProgress } = useUI();
  const { refreshCezStatus } = useCezStatus();

  const refreshCourses = async (pageNumber: number = 1, pageSize: number = 100, searchTerm?: string) => {
    try {
      const pagedResult = await courseService.getCourses(pageNumber, pageSize, searchTerm);
      ctx.setCourses(pagedResult.items);
      return pagedResult;
    } catch (err: any) {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        throw err;
      }
      setError(t("common.errorConnection"));
    }
  };

  const handleSyncCourses = async () => {
    setSyncing(true);
    setSyncProgress(EMPTY_SYNC_PROGRESS);
    try {
      await cezService.syncCourses();
      await refreshCourses();
      // The POST only enqueues the job: the banner stays in the syncing state
      // until the status endpoint reports that every course has been processed.
      await refreshCezStatus();
    } catch (err: any) {
      setSyncing(false);
      if (err instanceof UnauthorizedError) {
        handleLogout();
        return;
      }
      setError(err.message || t("common.errorConnection"));
    }
  };

  const createCourse = async (name: string, description?: string) => {
    try {
      await courseService.createCourse(name, description);
      await refreshCourses();
    } catch (err: any) {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        throw err;
      }
      throw err;
    }
  };

  return {
    courses: ctx.courses,
    setCourses: ctx.setCourses,
    refreshCourses,
    handleSyncCourses,
    createCourse,
  };
}
