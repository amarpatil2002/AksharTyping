import { useCallback, useEffect, useMemo, useState } from "react";
import { notify } from "../../../utils/notify";
import { typingResultsApi } from "../../dashboard/services/typingResultApi";
import { ContentTransition } from "../../../components/routing/PageTransition";
import { SpeedProgressionChart } from "../../dashboard/components/SpeedProgressionChart";
import type { SpeedProgressionPoint } from "../../dashboard/types/typingResults.types";
import { AccountForm } from "../components/AccountForm";
import { CandidateProfileForm } from "../components/CandidateProfileForm";
import { LockedSummaryCards } from "../components/LockedSummaryCards";
import { PersonalInfoForm } from "../components/PersonalInfoForm";
import { ProfileSidebar } from "../components/ProfileSidebar";
import { useProfile } from "../context/useProfile";
import type { Notice, ProfileTab } from "../types/profile.types";
import { getLatestSpeedPoints, getSpeedStats } from "../utils/profile.utils";

export function ProfilePage() {
  const { data, loading, error, refresh } = useProfile();

  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [speedPoints, setSpeedPoints] = useState<SpeedProgressionPoint[]>([]);

  // Speed graph data: latest 10 exams from the dashboard charts
  useEffect(() => {
    let active = true;

    typingResultsApi
      .getDashboard()
      .then((dashboard) => {
        if (active) {
          setSpeedPoints(
            getLatestSpeedPoints(dashboard.charts.speedProgression, 10),
          );
        }
      })
      .catch(() => {
        if (active) {
          setSpeedPoints([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => getSpeedStats(speedPoints), [speedPoints]);

  const handleSaved = useCallback(
    async (next: Notice) => {
      if (next.type === "success") notify.success(next.message);
      else if (next.type === "warning") notify.warning(next.message);
      else notify.error(next.message);

      if (next.type === "success") {
        await refresh();
        setActiveTab("overview");
      }
    },
    [refresh],
  );

  if (loading) {
    return (
      <main
        className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
        role="status"
        aria-label="Loading profile"
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-4" />

          <div className="space-y-6 lg:col-span-8">
            <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      </main>
    );
  }

  if (!data && error) {
    return (
      <div
        role="alert"
        className="mx-auto my-10 max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
      >
        <p className="text-sm font-bold text-red-800">
          Could not load your profile
        </p>
        <p className="mt-1 text-sm text-red-700">
          {error || "Profile unavailable."}
        </p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <ProfileSidebar
          overview={data}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />

        <ContentTransition
          transitionKey={activeTab}
          className="space-y-6 lg:col-span-8"
        >
          {activeTab === "overview" && (
            <>
              <AccountForm
                key={data.user.updatedAt}
                user={data.user}
                onSaved={handleSaved}
              />

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Speed Progression — Latest 10 Exams
                    </h2>

                    <p className="mt-0.5 text-xs text-slate-500">
                      Net vs. gross WPM across your most recent skill tests
                    </p>
                  </div>

                  <div className="flex gap-2 text-xs tabular-nums">
                    {[
                      { label: "Latest", value: stats.latest },
                      { label: "10-Test Avg", value: stats.average },
                      { label: "Best", value: stats.best },
                    ].map(({ label, value }) => (
                      <div
                        key={label}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                      >
                        <span className="block text-xs font-bold uppercase text-slate-400">
                          {label}
                        </span>

                        <strong className="font-extrabold text-slate-900">
                          {value !== null ? `${value} WPM` : "—"}
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>

                <SpeedProgressionChart points={speedPoints} />
              </div>

              <LockedSummaryCards overview={data} onEdit={setActiveTab} />
            </>
          )}

          {activeTab === "personal" && (
            <PersonalInfoForm
              overview={data}
              onSaved={handleSaved}
              onCancel={() => setActiveTab("overview")}
            />
          )}

          {activeTab === "candidate" && (
            <CandidateProfileForm
              overview={data}
              onSaved={handleSaved}
              onCancel={() => setActiveTab("overview")}
            />
          )}
        </ContentTransition>
      </div>
    </main>
  );
}
