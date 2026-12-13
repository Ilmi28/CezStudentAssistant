export interface CezStatusDto {
  isConnected: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: number | null;
  isSyncing: boolean;
  syncTotalCourses: number;
  syncCompletedCourses: number;
}

export interface CezSyncResponseDto {
  jobId?: string;
  message?: string;
}
