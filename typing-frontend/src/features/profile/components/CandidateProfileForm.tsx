import { useState } from "react";
import type { FormEvent } from "react";
import { Pencil, X, Check } from "lucide-react";
import { profileApi } from "../services/profileApi";
import type { Notice, ProfileOverview } from "../types/profile.types";
import type { CategoryGroup } from "../../dashboard/types/typingResults.types";
import { parseApiError } from "../../../utils/apiError";
import { ProfileFieldError, PROFILE_INVALID_INPUT } from "./ProfileFieldError";
import { mapProfileFieldErrors, pickFormFields } from "../utils/profileValidation";

const CANDIDATE_FIELDS = [
  "categoryGroup",
  "educationQualification",
  "preferredPost",
  "preparationStatus",
  "preferredExamIds",
] as const;

interface CandidateProfileFormProps {
  overview: ProfileOverview;
  onSaved: (notice: Notice) => void;
  onCancel: () => void;
}

const CATEGORY_CARDS: Array<{
  key: CategoryGroup;
  title: string;
  hint: string;
}> = [
  {
    key: "OPEN",
    title: "OPEN (Unreserved)",
    hint: "Standard unreserved category.",
  },
  {
    key: "RESERVED",
    title: "RESERVED (SC / ST / OBC / EWS)",
    hint: "Reserved category.",
  },
];

export function CandidateProfileForm({
  overview,
  onSaved,
  onCancel,
}: CandidateProfileFormProps) {
  const { user, profile } = overview;

  const [editing, setEditing] = useState(false);
  const [categoryGroup, setCategoryGroup] = useState<CategoryGroup>(
    user.categoryGroup,
  );
  const [qualification, setQualification] = useState(
    profile.educationQualification ?? "",
  );
  const [post, setPost] = useState(profile.preferredPost ?? "");
  const [status, setStatus] = useState(profile.preparationStatus ?? "");
  const [examText, setExamText] = useState(
    profile.preferredExamIds?.join(", ") ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

  const handleCancel = () => {
    setCategoryGroup(user.categoryGroup);
    setQualification(profile.educationQualification ?? "");
    setPost(profile.preferredPost ?? "");
    setStatus(profile.preparationStatus ?? "");
    setExamText(profile.preferredExamIds?.join(", ") ?? "");
    setFieldErrors({});
    setEditing(false);
    onCancel();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const exams = examText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const nextErrors: Record<string, string> = {};
    if (exams.length > 30) nextErrors.preferredExamIds = "Enter at most 30 preferred exams.";

    const normalizedExams = exams.map((exam) => exam.toLowerCase());

    if (new Set(normalizedExams).size !== normalizedExams.length) {
      nextErrors.preferredExamIds = "Duplicate preferred exams are not allowed.";
    }

    if (qualification.trim().length > 100) nextErrors.educationQualification = "Qualification cannot exceed 100 characters.";
    if (post.trim().length > 100) nextErrors.preferredPost = "Preferred post cannot exceed 100 characters.";
    if (status.trim().length > 100) nextErrors.preparationStatus = "Preparation status cannot exceed 100 characters.";
    if (exams.some((exam) => exam.length > 100)) {
      nextErrors.preferredExamIds = "Each exam name cannot exceed 100 characters.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    setSaving(true);

    try {
      const message = await profileApi.updateCandidate({
        categoryGroup,
        educationQualification: qualification.trim() || null,
        preferredPost: post.trim() || null,
        preparationStatus: status.trim() || null,
        preferredExamIds: exams,
      });

      setEditing(false);

      onSaved({
        type: "success",
        message: message || "Candidate profile updated successfully.",
      });
    } catch (error) {
      const parsed = parseApiError(error);
      const serverFields = pickFormFields(
        mapProfileFieldErrors(parsed.fieldErrors),
        CANDIDATE_FIELDS,
      );
      setFieldErrors(serverFields);
      // Field errors show under their inputs; anything else is a toast.
      if (Object.keys(serverFields).length === 0) {
        onSaved({
          type: "error",
          message: parsed.message || "Could not update candidate profile.",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (value: string) => value.trim() || "Not provided";

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Candidate &amp; Exam Profile
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage your category, qualification and exam preferences.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit candidate profile"
            title="Edit candidate profile"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Pencil size={15} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Reservation category */}
        <div className="space-y-2">
          <span className="block text-xs font-extrabold text-slate-700">
            Reservation Category Group
          </span>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {CATEGORY_CARDS.map(({ key, title, hint }) => {
              const selected = categoryGroup === key;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!editing}
                  onClick={() => {
                    setCategoryGroup(key);
                    setFieldErrors((current) => ({ ...current, categoryGroup: "" }));
                  }}
                  className={`rounded-2xl border-2 p-4 text-left transition ${
                    selected
                      ? "border-indigo-600 bg-indigo-50/50"
                      : "border-slate-200 bg-white"
                  } ${
                    editing
                      ? "cursor-pointer hover:border-indigo-300"
                      : "cursor-default"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {title}
                    </span>

                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-indigo-600 bg-indigo-600"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {selected && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-500">{hint}</p>

                  {selected && (
                    <span className="mt-2 inline-block text-xs font-bold text-indigo-700">
                      Selected category
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <ProfileFieldError message={fieldErrors.categoryGroup} />
        </div>

        {/* Qualification and post */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-extrabold text-slate-700">
            Education Qualification
            {editing ? (
              <input
                type="text"
                value={qualification}
                onChange={(e) => {
                  setQualification(e.target.value);
                  setFieldErrors((current) => ({ ...current, educationQualification: "" }));
                }}
                maxLength={100}
                placeholder="e.g. Graduate, 12th, Diploma"
                aria-invalid={Boolean(fieldErrors.educationQualification)}
                className={`${inputClass} ${fieldErrors.educationQualification ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                {displayValue(qualification)}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.educationQualification} />}
          </label>

          <label className="space-y-1.5 text-xs font-extrabold text-slate-700">
            Preferred Post
            {editing ? (
              <input
                type="text"
                value={post}
                onChange={(e) => {
                  setPost(e.target.value);
                  setFieldErrors((current) => ({ ...current, preferredPost: "" }));
                }}
                maxLength={100}
                placeholder="e.g. Junior Clerk"
                aria-invalid={Boolean(fieldErrors.preferredPost)}
                className={`${inputClass} ${fieldErrors.preferredPost ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                {displayValue(post)}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.preferredPost} />}
          </label>

          <label className="space-y-1.5 text-xs font-extrabold text-slate-700">
            Preparation Status
            {editing ? (
              <input
                type="text"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setFieldErrors((current) => ({ ...current, preparationStatus: "" }));
                }}
                maxLength={100}
                placeholder="e.g. Preparing for exam"
                aria-invalid={Boolean(fieldErrors.preparationStatus)}
                className={`${inputClass} ${fieldErrors.preparationStatus ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                {displayValue(status)}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.preparationStatus} />}
          </label>

          <label className="space-y-1.5 text-xs font-extrabold text-slate-700">
            Preferred Target Exams
            {editing ? (
              <input
                type="text"
                value={examText}
                onChange={(e) => {
                  setExamText(e.target.value);
                  setFieldErrors((current) => ({ ...current, preferredExamIds: "" }));
                }}
                maxLength={3029}
                placeholder="e.g. SSC CHSL, Rajasthan LDC"
                aria-invalid={Boolean(fieldErrors.preferredExamIds)}
                className={`${inputClass} ${fieldErrors.preferredExamIds ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                {displayValue(examText)}
              </div>
            )}
            {editing && (
              <span className="block text-xs font-medium text-slate-400">
                Separate multiple exams with commas (maximum 30).
              </span>
            )}
            {editing && <ProfileFieldError message={fieldErrors.preferredExamIds} />}
          </label>
        </div>

        {/* Actions */}
        {editing && (
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-60"
            >
              <X size={14} />
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Check size={14} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
