import { useState } from "react";
import type { FormEvent } from "react";
import { Pencil, X, Check } from "lucide-react";
import { profileApi } from "../services/profileApi";
import type { Gender, Notice, ProfileOverview } from "../types/profile.types";
import { computeAge } from "../utils/profile.utils";
import { parseApiError } from "../../../utils/apiError";
import { ProfileFieldError, PROFILE_INVALID_INPUT } from "./ProfileFieldError";
import { mapProfileFieldErrors, pickFormFields } from "../utils/profileValidation";

const PERSONAL_FIELDS = [
  "dateOfBirth",
  "gender",
  "mobileNumber",
  "state",
  "district",
] as const;

interface PersonalInfoFormProps {
  overview: ProfileOverview;
  onSaved: (notice: Notice) => void;
  onCancel: () => void;
}

export function PersonalInfoForm({
  overview,
  onSaved,
  onCancel,
}: PersonalInfoFormProps) {
  const { user, profile } = overview;

  const [editing, setEditing] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState(
    profile.dateOfBirth?.slice(0, 10) ?? "",
  );
  const [gender, setGender] = useState<Gender | null>(profile.gender ?? null);
  const [mobileNumber, setMobileNumber] = useState(profile.mobileNumber ?? "");
  const [state, setState] = useState(profile.state ?? "");
  const [district, setDistrict] = useState(profile.district ?? "");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const age = computeAge(dateOfBirth || null);

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

  const labelClass = "space-y-1.5 text-xs font-extrabold text-slate-700";

  const handleCancel = () => {
    setDateOfBirth(profile.dateOfBirth?.slice(0, 10) ?? "");
    setGender(profile.gender ?? null);
    setMobileNumber(profile.mobileNumber ?? "");
    setState(profile.state ?? "");
    setDistrict(profile.district ?? "");
    setFieldErrors({});
    setEditing(false);
    onCancel();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    if (dateOfBirth && new Date(dateOfBirth).getTime() > Date.now()) {
      nextErrors.dateOfBirth = "Date of birth cannot be in the future.";
    }
    if (
      mobileNumber.trim() &&
      !/^\+?[0-9()\-\s]{7,20}$/.test(mobileNumber.trim())
    ) {
      nextErrors.mobileNumber = "Please enter a valid mobile number.";
    }
    if (state.trim().length > 100) {
      nextErrors.state = "State cannot exceed 100 characters.";
    }
    if (district.trim().length > 100) {
      nextErrors.district = "District cannot exceed 100 characters.";
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    setSaving(true);

    try {
      const message = await profileApi.updatePersonal({
        dateOfBirth: dateOfBirth || null,
        gender,
        mobileNumber: mobileNumber.trim() || null,
        state: state.trim() || null,
        district: district.trim() || null,
      });

      setEditing(false);

      onSaved({
        type: "success",
        message: message || "Personal information updated successfully.",
      });
    } catch (error) {
      const parsed = parseApiError(error);
      const serverFields = pickFormFields(
        mapProfileFieldErrors(parsed.fieldErrors),
        PERSONAL_FIELDS,
      );
      setFieldErrors(serverFields);
      // Field errors show under their inputs; anything else is a toast.
      if (Object.keys(serverFields).length === 0) {
        onSaved({
          type: "error",
          message: parsed.message || "Could not update personal information.",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (value: string | null | undefined) =>
    value?.trim() || "Not provided";

  const genderLabel: Record<Gender, string> = {
    male: "Male",
    female: "Female",
    other: "Other",
    prefer_not_to_say: "Prefer not to say",
  };

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Personal Information
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage your date of birth, contact details and domicile.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit personal information"
            title="Edit personal information"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Pencil size={15} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name and email - display only */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={labelClass}>
            Full Name
            <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
              {displayValue(user.name)}
            </div>
          </div>

          <div className={labelClass}>
            <span className="flex items-center justify-between gap-2">
              Email Address
              <span
                className={
                  user.emailVerified ? "text-emerald-700" : "text-amber-700"
                }
              >
                {user.emailVerified ? "Verified" : "Unverified"}
              </span>
            </span>

            <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
              {displayValue(user.email)}
            </div>
          </div>
        </div>

        {/* Date of birth and gender */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={labelClass}>
            <span className="flex justify-between">
              Date of Birth
              {age !== null && (
                <span className="rounded bg-indigo-50 px-2 font-mono text-xs text-indigo-700">
                  Age {age}
                </span>
              )}
            </span>

            {editing ? (
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  setFieldErrors((current) => ({ ...current, dateOfBirth: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                className={`${inputClass} ${fieldErrors.dateOfBirth ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                {dateOfBirth || "Not provided"}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.dateOfBirth} />}
          </div>

          <div className={labelClass}>
            Gender
            {editing ? (
              <select
                value={gender ?? ""}
                onChange={(e) => {
                  setGender((e.target.value || null) as Gender | null);
                  setFieldErrors((current) => ({ ...current, gender: "" }));
                }}
                aria-invalid={Boolean(fieldErrors.gender)}
                className={`${inputClass} ${fieldErrors.gender ? PROFILE_INVALID_INPUT : ""}`}
              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                {gender ? genderLabel[gender] : "Not provided"}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.gender} />}
          </div>
        </div>

        {/* Mobile */}
        <div className={labelClass}>
          <span className="flex justify-between">
            Mobile Number
            <span
              className={
                profile.mobileVerified ? "text-emerald-700" : "text-amber-700"
              }
            >
              {profile.mobileVerified ? "Verified" : "Unverified"}
            </span>
          </span>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {editing ? (
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => {
                  setMobileNumber(e.target.value);
                  setFieldErrors((current) => ({ ...current, mobileNumber: "" }));
                }}
                maxLength={20}
                placeholder="Enter mobile number"
                aria-invalid={Boolean(fieldErrors.mobileNumber)}
                className={`${inputClass} flex-1 font-mono ${fieldErrors.mobileNumber ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 flex-1 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-700">
                {displayValue(mobileNumber)}
              </div>
            )}
          </div>
          {editing && <ProfileFieldError message={fieldErrors.mobileNumber} />}
        </div>

        {/* State and district - manual text inputs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Domicile State
            {editing ? (
              <input
                type="text"
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setFieldErrors((current) => ({ ...current, state: "" }));
                }}
                maxLength={100}
                placeholder="Enter state"
                aria-invalid={Boolean(fieldErrors.state)}
                className={`${inputClass} ${fieldErrors.state ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                {displayValue(state)}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.state} />}
          </label>

          <label className={labelClass}>
            District
            {editing ? (
              <input
                type="text"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setFieldErrors((current) => ({ ...current, district: "" }));
                }}
                maxLength={100}
                placeholder="Enter district"
                aria-invalid={Boolean(fieldErrors.district)}
                className={`${inputClass} ${fieldErrors.district ? PROFILE_INVALID_INPUT : ""}`}
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                {displayValue(district)}
              </div>
            )}
            {editing && <ProfileFieldError message={fieldErrors.district} />}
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
