import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth, useUI, useCourse, useQuiz, useCezSyncWatcher } from "../hooks";
import { Topbar, CezModal } from "../components";
import { cezService, UnauthorizedError } from "../services";

export default function DashboardLayout() {
  const { username, fullName, handleLogout, handleCezLinkSubmit, setIsCezConnected, setLastCezSync } = useAuth();
  const { loading, setLoading, showCezModal, setShowCezModal, setError } = useUI();
  const { refreshCourses } = useCourse();
  const { refreshQuizzes } = useQuiz();
  const { t } = useTranslation();
  const { pathname } = useLocation();

  const isChatThread = pathname.startsWith("/chats/") && pathname !== "/chats";

  // Keeps the sync banner live while course content is still being processed in the background,
  // and reloads the course list once the whole synchronization finishes.
  useCezSyncWatcher(() => {
    refreshCourses();
  });

  const handleRefreshLists = async () => {
    setLoading(true);
    try {
      await Promise.all([refreshCourses(), refreshQuizzes()]);
      try {
        const cezStatus = await cezService.getCezStatus();
        setIsCezConnected(cezStatus.isConnected);
        setLastCezSync(cezStatus.lastSyncAt);
      } catch (cezErr) {
        console.debug("[DashboardLayout] CEZ status fallback on refresh:", cezErr);
      }
    } catch (err: unknown) {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        return;
      }
      setError(t("common.errorConnection"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Topbar
        loading={loading}
        onRefresh={handleRefreshLists}
        username={username}
        fullName={fullName}
        onLogout={handleLogout}
      />
      <main
        className={
          isChatThread
            ? "flex-1 min-h-0 w-full max-w-7xl mx-auto p-3 pb-3 sm:p-4 md:p-6 sm:pb-4 md:pb-6 flex flex-col overflow-hidden"
            : "flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 pb-6 sm:pb-8 flex flex-col"
        }
      >
        <div className="flex-1 min-h-0 w-full flex flex-col">
          <Outlet />
        </div>
        {!isChatThread && (
          <div className="h-6 sm:h-8 shrink-0 w-full pointer-events-none" aria-hidden="true" />
        )}
      </main>
      <CezModal
        isOpen={showCezModal}
        onClose={() => setShowCezModal(false)}
        onSubmit={handleCezLinkSubmit}
        loading={loading}
      />
    </>
  );
}
