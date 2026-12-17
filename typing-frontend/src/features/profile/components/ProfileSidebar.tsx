import {
  LayoutDashboard,
  GraduationCap,
  UserRound,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
} from "lucide-react";
import type { ProfileOverview, ProfileTab } from "../types/profile.types";
import { formatDisplayDate, getInitials } from "../utils/profile.utils";

interface ProfileSidebarProps {
  overview: ProfileOverview;
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
}

const TABS = [
  { key: "overview", label: "Profile Overview", icon: LayoutDashboard },
  { key: "personal", label: "Personal Information", icon: UserRound },
  { key: "candidate", label: "Candidate Profile", icon: GraduationCap },
] as const;

export function ProfileSidebar({
  overview,
  activeTab,
  onTabChange,
}: ProfileSidebarProps) {
  const { user, profile } = overview;

  const details = [
    {
      icon: Mail,
      label: "Email Address",
      value: user.email || "Not provided",
    },
    {
      icon: Phone,
      label: "Mobile Number",
      value: profile.mobileNumber || "Not provided",
    },
    {
      icon: MapPin,
      label: "Location",
      value:
        [profile.district, profile.state].filter(Boolean).join(", ") ||
        "Not provided",
    },
    {
      icon: CalendarDays,
      label: "Member Since",
      value: formatDisplayDate(user.createdAt),
    },
  ];

  return (
    <aside className="space-y-5 lg:sticky lg:top-24 lg:col-span-4">
      {/* Profile details */}
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-indigo-600 text-xl font-extrabold text-white">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(user.name)
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <h1 className="truncate text-lg font-extrabold text-slate-900">
              {user.name}
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Account Profile
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4">
          {details.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <Icon size={15} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  {label}
                </p>
                <p className="mt-0.5 break-words text-xs font-semibold text-slate-700">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Profile navigation */}
      <nav
        aria-label="Profile Sections"
        className="space-y-1 rounded-2xl border border-slate-200 bg-white p-2"
      >
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onTabChange(key)}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-3 text-left text-xs transition ${
              activeTab === key
                ? "bg-indigo-50 font-extrabold text-indigo-700"
                : "font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>
    </aside>
  );
}
