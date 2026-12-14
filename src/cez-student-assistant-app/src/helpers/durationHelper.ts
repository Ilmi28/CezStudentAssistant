export function formatDuration(startedAt: string, completedAt?: string | null): string | null {
  if (!completedAt) {
    return null;
  }

  const totalSeconds = Math.max(
    0,
    Math.floor((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000)
  );

  if (totalSeconds === 0) {
    return null;
  }

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes === 0) {
    return `${seconds} s`;
  }

  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}
