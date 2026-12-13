import { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthContext } from "../contexts/AuthContext";
import { authService, cezService, userService, UnauthorizedError } from "../services";
import { useUI } from "./useUI";

let hasInitiatedAuthCheck = false;

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  const navigate = useNavigate();
  const { t } = useTranslation();
  const { setError, setLoading, setShowCezModal, applyTheme } = useUI();

  const checkAuthStatus = async () => {
    try {
      const profile = await userService.getUserProfile();
      if (profile && profile.userName) {
        ctx.setUsername(profile.userName);
        localStorage.setItem("username", profile.userName);
        ctx.setFullName(profile.fullName || null);

        // Applied on startup so the saved theme is in effect everywhere,
        // not only after the preferences page has been opened.
        try {
          const config = await userService.getUserConfiguration();
          applyTheme(config.theme);
        } catch (configErr) {
          console.debug("[useAuth] User configuration load failed:", configErr);
        }

        try {
          const cezStatus = await cezService.getCezStatus();
          ctx.setIsCezConnected(cezStatus.isConnected);
          ctx.setLastCezSync(cezStatus.lastSyncAt ?? null);
        } catch (cezErr) {
          console.debug("[useAuth] CEZ status check failed:", cezErr);
        }
      } else {
        ctx.setUsername(null);
        ctx.setFullName(null);
        ctx.setIsCezConnected(false);
        ctx.setLastCezSync(null);
        localStorage.removeItem("username");
        localStorage.removeItem("language");
      }
    } catch (err: unknown) {
      ctx.setUsername(null);
      ctx.setFullName(null);
      ctx.setIsCezConnected(false);
      ctx.setLastCezSync(null);
      localStorage.removeItem("username");
      localStorage.removeItem("language");

      if (err instanceof UnauthorizedError) {
        console.debug("[useAuth] Startup auth check: user is not authenticated.");
      } else {
        console.warn("[useAuth] Startup auth check failed:", err);
        setError(t("common.errorConnection"));
      }
    } finally {
      ctx.setIsAuthChecking(false);
    }
  };

  useEffect(() => {
    if (!hasInitiatedAuthCheck) {
      hasInitiatedAuthCheck = true;
      checkAuthStatus();
    }
  }, []);

  const handleLoginSuccess = async (user: string) => {
    localStorage.setItem("username", user);
    ctx.setUsername(user);
    try {
      const profile = await userService.getUserProfile();
      if (profile?.fullName) {
        ctx.setFullName(profile.fullName);
      }
    } catch (profileErr) {
      console.debug("[useAuth] Failed to fetch full profile after login:", profileErr);
    }

    // Each account can have its own theme, so it is loaded and cached right after signing in.
    try {
      const config = await userService.getUserConfiguration();
      applyTheme(config.theme);
    } catch (configErr) {
      console.debug("[useAuth] Failed to fetch configuration after login:", configErr);
    }

    navigate("/home");
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (logoutErr) {
      console.debug("[useAuth] Logout server call failed, proceeding with local cleanup:", logoutErr);
    }
    localStorage.removeItem("username");
    localStorage.removeItem("language");
    ctx.setUsername(null);
    ctx.setFullName(null);
    ctx.setIsCezConnected(false);
    ctx.setLastCezSync(null);
    document.cookie = "accessToken=; Max-Age=0; path=/;";
    document.cookie = "refreshToken=; Max-Age=0; path=/;";
    navigate("/login");
  };

  const handleCezLinkSubmit = async (cezUser: string, cezPass: string) => {
    setLoading(true);
    try {
      if (ctx.username) {
        if (ctx.isCezConnected) {
          throw new Error(t("preferences.alreadyConnectedError"));
        }
        await cezService.connectCez(cezUser, cezPass);
      } else {
        await authService.loginCez(cezUser, cezPass);
        localStorage.setItem("username", cezUser);
        ctx.setUsername(cezUser);
      }
      ctx.setIsCezConnected(true);
      setShowCezModal(false);
      await checkAuthStatus();
    } catch (err: any) {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        return;
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const handleCezDisconnect = async () => {
    setLoading(true);
    try {
      await cezService.disconnectCez();
      ctx.setIsCezConnected(false);
      await checkAuthStatus();
    } catch (err: any) {
      if (err instanceof UnauthorizedError) {
        handleLogout();
        return;
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const displayName = ctx.fullName?.trim() || ctx.username || t("preferences.defaultUsername");

  return {
    username: ctx.username,
    fullName: ctx.fullName,
    displayName,
    isAuthenticated: ctx.username !== null,
    isAuthChecking: ctx.isAuthChecking,
    isCezConnected: ctx.isCezConnected,
    lastCezSync: ctx.lastCezSync,
    setIsCezConnected: ctx.setIsCezConnected,
    setLastCezSync: ctx.setLastCezSync,
    handleLoginSuccess,
    handleLogout,
    handleCezLinkSubmit,
    handleCezDisconnect,
    checkAuthStatus,
  };
}
