import { useState } from "react";
import type { FormEvent } from "react";
import { Pencil, X, Check } from "lucide-react";
import { profileApi } from "../services/profileApi";
import type { Notice, ProfileUser } from "../types/profile.types";
import { parseApiError } from "../../../utils/apiError";
import { ProfileFieldError, PROFILE_INVALID_INPUT } from "./ProfileFieldError";

interface AccountFormProps {
  user: ProfileUser;
  onSaved: (notice: Notice) => void;
}

export function AccountForm({ user, onSaved }: AccountFormProps) {
  const [name, setName] = useState(user.name);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

  const handleCancel = () => {
    setName(user.name);
    setFieldError("");
    setEditing(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const trimmedName = name.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setFieldError("Name must contain 2 to 80 characters.");
      return;
    }
    setFieldError("");

    if (trimmedName === user.name) {
      setEditing(false);
      return;
    }

    setSaving(true);

    try {
      const message = await profileApi.updateAccount({
        name: trimmedName,
      });

      setEditing(false);

      onSaved({
        type: "success",
        message: message || "Account name updated successfully.",
      });
    } catch (error) {
      const parsed = parseApiError(error);
      const serverNameError = parsed.fieldErrors.name;
      if (serverNameError) {
        // Validation belongs under the input; no extra toast.
        setFieldError(serverNameError);
      } else {
        onSaved({
          type: "error",
          message: parsed.message || "Could not update your account name.",
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Account Profile
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage your basic account information.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setFieldError("");
              setEditing(true);
            }}
            aria-label="Edit account name"
            title="Edit account name"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <Pencil size={16} />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Account details */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Name */}
          <div className="space-y-1.5 text-xs font-extrabold text-slate-700">
            <label htmlFor="account-name">Full Name</label>

            {editing ? (
              <input
                id="account-name"
                maxLength={80}
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFieldError("");
                }}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? "account-name-error" : undefined}
                className={`${inputClass} ${fieldError ? PROFILE_INVALID_INPUT : ""}`}
                placeholder="Enter your full name"
              />
            ) : (
              <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900">
                {user.name || "Not provided"}
              </div>
            )}
            {editing && <div id="account-name-error"><ProfileFieldError message={fieldError} /></div>}
          </div>

          {/* Email */}
          <div className="space-y-1.5 text-xs font-extrabold text-slate-700">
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

            <div className="flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-600">
              {user.email || "Not provided"}
            </div>
          </div>
        </div>

        {/* Avatar */}
        <div className="space-y-1.5 text-xs font-extrabold text-slate-700">
          Avatar
          <div className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt="Profile avatar"
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-extrabold text-indigo-700">
                {user.name?.charAt(0)?.toUpperCase() || "U"}
              </div>
            )}

            <span className="text-xs font-medium text-slate-600">
              {user.avatarUrl ? "Profile image" : "Default profile initials"}
            </span>
          </div>
        </div>

        {/* Edit actions */}
        {editing && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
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
