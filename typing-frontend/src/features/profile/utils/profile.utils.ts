// profile.utils.ts
import type { ProfileOverview } from "../types/profile.types";
import type { SpeedProgressionPoint } from "../../dashboard/types/typingResults.types";

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "NA"
  );
}

export function formatDisplayDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export function computeAge(iso: string | null): number | null {
  if (!iso) return null;
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate()))
    age--;
  return age;
}

export function getCompletionPercentage({
  user,
  profile,
}: ProfileOverview): number {
  const checks = [
    Boolean(user.name),
    user.emailVerified,
    Boolean(profile.dateOfBirth),
    Boolean(profile.gender),
    Boolean(profile.mobileNumber),
    profile.mobileVerified,
    Boolean(profile.state && profile.district),
    Boolean(user.categoryGroup),
    Boolean(profile.educationQualification),
    profile.preferredExamIds.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// Latest N exams, oldest -> newest (chart order)
export function getLatestSpeedPoints(
  points: SpeedProgressionPoint[],
  limit = 10,
): SpeedProgressionPoint[] {
  return [...points]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-limit);
}

export function getSpeedStats(points: SpeedProgressionPoint[]) {
  const values = points
    .map((point) => point.netWpm)
    .filter((value): value is number => value !== null);

  if (values.length === 0) return { latest: null, average: null, best: null };

  const sum = values.reduce((total, value) => total + value, 0);
  return {
    latest: values[values.length - 1],
    average: Math.round((sum / values.length) * 10) / 10,
    best: Math.max(...values),
  };
}
