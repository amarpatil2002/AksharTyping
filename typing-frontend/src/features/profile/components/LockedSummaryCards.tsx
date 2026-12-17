// LockedSummaryCards.tsx
import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import type { ProfileOverview, ProfileTab } from "../types/profile.types";
import { computeAge, formatDisplayDate } from "../utils/profile.utils";

interface LockedSummaryCardsProps {
  overview: ProfileOverview;
  onEdit: (tab: ProfileTab) => void;
}

function LockedCard({
  title,
  actionLabel,
  onAction,
  children,
}: {
  title: string;
  actionLabel: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="space-y-4">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only on Overview
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-600">
            <Lock className="h-3 w-3" /> Locked
          </span>
        </div>
        <dl className="space-y-2.5 text-xs">{children}</dl>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-extrabold text-indigo-700 hover:border-indigo-200 hover:bg-indigo-50"
      >
        {actionLabel} →
      </button>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-bold text-slate-900">{children}</dd>
    </div>
  );
}

export function LockedSummaryCards({
  overview,
  onEdit,
}: LockedSummaryCardsProps) {
  const { user, profile } = overview;
  const age = computeAge(profile.dateOfBirth);

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <LockedCard
        title="Personal Information"
        actionLabel="Edit in Personal Info"
        onAction={() => onEdit("personal")}
      >
        <Row label="Date of Birth">
          {formatDisplayDate(profile.dateOfBirth)}
          {age !== null && ` (${age} yrs)`}
        </Row>
        <Row label="Gender">
          <span className="capitalize">{profile.gender}</span>
        </Row>
        <Row label="Mobile">
          <span className="font-mono">{profile.mobileNumber}</span>{" "}
          <span
            className={`rounded border px-1.5 py-0.5 text-xs ${
              profile.mobileVerified
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {profile.mobileVerified ? "Verified" : "Unverified"}
          </span>
        </Row>
        <Row label="Domicile">
          {profile.district}, {profile.state}
        </Row>
      </LockedCard>

      <LockedCard
        title="Candidate Profile"
        actionLabel="Edit in Candidate Profile"
        onAction={() => onEdit("candidate")}
      >
        <Row label="Category Group">
          <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-xs text-amber-800">
            {user.categoryGroup}
          </span>
        </Row>
        <Row label="Qualification">
          <span className="font-mono">{profile.educationQualification}</span>
        </Row>
        <Row label="Preferred Post">{profile.preferredPost}</Row>
        <Row label="Prep Status">
          <span className="font-mono text-emerald-700">
            {profile.preparationStatus}
          </span>
        </Row>
        <div className="space-y-1.5 pt-1">
          <dt className="text-slate-500">
            Preferred Exams ({profile.preferredExamIds.length})
          </dt>
          <dd className="flex flex-wrap gap-1">
            {profile.preferredExamIds.map((id) => (
              <span
                key={id}
                className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700"
              >
                {id}
              </span>
            ))}
          </dd>
        </div>
      </LockedCard>
    </div>
  );
}
