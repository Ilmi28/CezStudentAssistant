import { useCallback, useEffect, useRef } from "react";
import { cezService, signalRService } from "../services";
import { EMPTY_SYNC_PROGRESS } from "../contexts/UIContext";
import type { CezStatusDto } from "../types";
import { useAuth } from "./useAuth";
import { useUI } from "./useUI";

const SYNC_POLL_INTERVAL_MS = 4000;

const STATUS_REFRESH_THROTTLE_MS = 1000;

export function useCezStatus() {
  const { setIsCezConnected, setLastCezSync } = useAuth();
  const { setSyncing, setSyncProgress } = useUI();

  const refreshCezStatus = useCallback(async (): Promise<CezStatusDto | null> => {
    try {
      const status = await cezService.getCezStatus();

      setIsCezConnected(status.isConnected);
      setLastCezSync(status.lastSyncAt ?? null);
      setSyncing(status.isSyncing);
      setSyncProgress(
        status.isSyncing
          ? { total: status.syncTotalCourses, completed: status.syncCompletedCourses }
          : EMPTY_SYNC_PROGRESS
      );

      return status;
    } catch (err) {
      console.debug("[useCezStatus] Failed to read CEZ status:", err);
      return null;
    }
  }, [setIsCezConnected, setLastCezSync, setSyncing, setSyncProgress]);

  return { refreshCezStatus };
}

export function useCezSyncWatcher(onSyncFinished?: () => void) {
  const { refreshCezStatus } = useCezStatus();
  const { syncing } = useUI();

  const wasSyncingRef = useRef(false);
  const lastRefreshAtRef = useRef(0);
  const onSyncFinishedRef = useRef(onSyncFinished);

  useEffect(() => {
    onSyncFinishedRef.current = onSyncFinished;
  }, [onSyncFinished]);

  const refreshAndReport = useCallback(async () => {
    lastRefreshAtRef.current = Date.now();
    const status = await refreshCezStatus();
    if (!status) return;

    if (wasSyncingRef.current && !status.isSyncing) {
      onSyncFinishedRef.current?.();
    }
    wasSyncingRef.current = status.isSyncing;
  }, [refreshCezStatus]);

  useEffect(() => {
    refreshAndReport();

    signalRService.startConnection();
    const unsubscribe = signalRService.subscribeJobStatus(() => {
      if (Date.now() - lastRefreshAtRef.current < STATUS_REFRESH_THROTTLE_MS) return;
      refreshAndReport();
    });

    return unsubscribe;
  }, [refreshAndReport]);

  useEffect(() => {
    if (!syncing) return;

    const intervalId = setInterval(refreshAndReport, SYNC_POLL_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, [syncing, refreshAndReport]);
}
