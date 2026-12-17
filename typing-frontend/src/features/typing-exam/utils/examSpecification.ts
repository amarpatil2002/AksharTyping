import type {
  ExamSpecificationSummary,
  SpeedRequirement,
} from "../types/typingExam.types";

export function formatSpeed(speed: { value: number; unit: string }): string {
  const unit = speed.unit === "CHARACTERS_PER_MINUTE" ? "CPM" : speed.unit;
  return `${speed.value} ${unit}`;
}

const MODE_LABELS: Record<string, string> = {
  QUALIFYING_ONLY: "Qualifying",
  MARKS_BASED: "Marks Based",
  BOTH: "Marks + Qualifying",
};

export const formatMode = (mode?: string | null): string =>
  (mode && MODE_LABELS[mode]) || "";

// Pass speed if the exam has one; otherwise the full-marks benchmark
// (marks-based exams such as RSSB, where it is not a pass mark).
export function getHeadlineSpeed(
  requirements: SpeedRequirement[],
): { label: string; value: string } | null {
  const qualifying = requirements.find(
    (item) => item.purpose === "QUALIFYING_SPEED",
  );
  if (qualifying) {
    return { label: "Required Speed", value: formatSpeed(qualifying.speed) };
  }
  const benchmark = requirements[0];
  return benchmark
    ? { label: "Full-Marks Speed", value: formatSpeed(benchmark.speed) }
    : null;
}

export function getMarksLine(
  specification: ExamSpecificationSummary,
): string | null {
  const { scoring } = specification;
  if (!scoring.enabled || scoring.maximumMarks == null) return null;
  return scoring.minimumPassingMarks != null
    ? `${scoring.maximumMarks} (Pass ${scoring.minimumPassingMarks})`
    : String(scoring.maximumMarks);
}

export const RULE_STATUS: Record<string, { label: string; className: string }> =
  {
    REQUIRED: { label: "Required", className: "bg-indigo-50 text-indigo-700" },
    ALLOWED: { label: "Allowed", className: "bg-emerald-50 text-emerald-700" },
    NOT_ALLOWED: {
      label: "Not Allowed",
      className: "bg-rose-50 text-rose-700",
    },
    OPTIONAL: { label: "Optional", className: "bg-slate-100 text-slate-600" },
  };
