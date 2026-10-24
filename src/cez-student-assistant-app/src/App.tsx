import { useLocation } from "react-router-dom";
import { AppProvider } from "./contexts";
import { useAuth, useUI } from "./hooks";
import AppRoutes from "./AppRoutes";
import { Toast, AppSplashLoader } from "./components";

function AppShell() {
  const { isAuthChecking } = useAuth();
  const { errorMsg, successMsg, setErrorMsg, setSuccessMsg } = useUI();
  const location = useLocation();

  const isChatThread = location.pathname.startsWith("/chats/") && location.pathname !== "/chats";

  if (isAuthChecking) {
    return <AppSplashLoader />;
  }

  return (
    <div
      className={
        isChatThread
          ? "h-screen h-[100dvh] overflow-hidden bg-background text-foreground flex flex-col antialiased w-full max-w-full"
          : "min-h-screen bg-background text-foreground flex flex-col antialiased w-full max-w-full"
      }
    >
      <Toast variant="error" message={errorMsg} onClose={() => setErrorMsg(null)} />
      <Toast variant="success" message={successMsg} onClose={() => setSuccessMsg(null)} />
      <AppRoutes />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
