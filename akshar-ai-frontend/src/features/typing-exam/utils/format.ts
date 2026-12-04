export function formatDuration(seconds = 600): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds
    ? `${minutes}m ${remainingSeconds}s`
    : `${minutes} min`;
}

export function countWords(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

export function formatLanguage(language?: string): string {
  if (!language) return "Not specified";
  return language.charAt(0).toUpperCase() + language.slice(1).toLowerCase();
}

export function formatScope(scope?: string): string {
  if (scope === "CENTRAL") return "Central";
  if (scope === "STATE") return "State";
  return scope || "Not specified";
}

export function getErrorMessage(error: string | null): string {
  return error || "Unable to load data. Please try again.";
}
