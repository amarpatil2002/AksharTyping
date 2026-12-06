export function countWords(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

export function formatDuration(seconds?: number | null): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0 && remainingSeconds > 0) return `${minutes}m ${remainingSeconds}s`;
  if (minutes > 0) return `${minutes} min`;
  return `${remainingSeconds} sec`;
}

export function formatLanguage(language?: string | null): string {
  if (!language) return "Not specified";
  return language
    .split(/[_\s-]+/u)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function formatScope(scope?: string | null): string {
  if (!scope) return "Scope not specified";
  if (scope === "CENTRAL") return "Central";
  if (scope === "STATE") return "State";
  return scope.replace(/_/gu, " ");
}
