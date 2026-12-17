import { useCallback, useContext, useEffect, useState } from "react";
import { Globe, Sparkles, Trophy, UserCheck } from "lucide-react";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { AuthContext } from "../../auth/context/auth.context";
import {
  getAuthLeaderboard,
  getMyRank,
  getPublicLeaderboard,
} from "../services/leaderboardApi";
import TopThree from "../components/TopThree";
import LeaderboardTable from "../components/LeaderboardTable";
import { DetailDrawer, MyRankCard } from "../components/Details";
import type {
  ApiMode,
  LeaderboardData,
  LeaderboardEntry,
  Sort,
  SortField,
} from "../types/leaderboard";

// Leaderboard colours, as "R G B". Change these to match your website.
const THEME = `
:root {
  --lb-accent: 79 70 229;   /* buttons, speed, your row */
  --lb-card: 255 255 255;   /* cards, table, drawer */
  --lb-soft: 248 250 252;   /* table header, small tiles, hover */
  --lb-border: 226 232 240;
  --lb-text: 15 23 42;
  --lb-muted: 100 116 139;  /* secondary text */
}

.dark,
[data-theme='dark'] {
  --lb-accent: 99 102 241;
  --lb-card: 15 23 42;
  --lb-soft: 27 37 57;
  --lb-border: 38 47 66;
  --lb-text: 241 245 249;
  --lb-muted: 148 163 184;
}
`;

const TABS = [
  { id: "all", label: "All Ranks", Icon: Globe },
  { id: "mine", label: "My Rank", Icon: UserCheck },
] as const;

const panel =
  "border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] shadow-sm";

export function LeaderboardPage() {
  const [tab, setTab] = useState<"all" | "mine">("all");
  const status = useContext(AuthContext)?.status;
  const signedIn = status === "authenticated";
  // Guests get the public API; signed-in users get the authenticated ones.
  const mode: ApiMode = !signedIn
    ? "public"
    : tab === "mine"
      ? "myRank"
      : "auth";
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>({ field: "rank", asc: true });
  const [selected, setSelected] = useState<LeaderboardEntry | null>(null);
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [myRank, setMyRank] = useState<LeaderboardEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Wait until the session has been restored.
    if (status === "loading") return;

    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    setData(null);
    setMyRank(null);

    const request =
      mode === "myRank"
        ? getMyRank(signal).then(setMyRank)
        : (mode === "auth" ? getAuthLeaderboard : getPublicLeaderboard)(
            page,
            signal,
          ).then(setData);

    request
      .catch((e: unknown) => !signal.aborted && setError(getApiErrorMessage(e)))
      .finally(() => !signal.aborted && setLoading(false));

    return () => controller.abort();
  }, [status, mode, page]);

  const onSort = (field: SortField) =>
    setSort((s) =>
      s.field === field
        ? { field, asc: !s.asc }
        : {
            field,
            asc: ["rank", "candidate", "mistakes"].includes(field),
          },
    );

  const closeDrawer = useCallback(() => setSelected(null), []);
  const topThree = data?.leaderboard
    .filter((r) => r.rank <= 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3);

  return (
    // Background and dark mode come from the site layout.
    <div className="text-[rgb(var(--lb-text))]">
      <style>{THEME}</style>
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[rgb(var(--lb-accent))] text-white shadow-lg shadow-[rgb(var(--lb-accent)/0.3)] ring-1 ring-white/20">
              <Trophy className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-2xl font-black tracking-tight text-transparent sm:text-3xl">
                  Leaderboard
                </h1>
                <span className="hidden items-center gap-1 rounded-full bg-[rgb(var(--lb-accent)/0.1)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[rgb(var(--lb-accent))] ring-1 ring-inset ring-[rgb(var(--lb-accent)/0.2)] sm:inline-flex">
                  <Sparkles className="h-3 w-3" /> Live
                </span>
              </div>
              <p className="text-xs text-[rgb(var(--lb-muted))] sm:text-sm">
                All-time typing rankings • Updated with latest test deltas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {signedIn && (
              <div className={`inline-flex rounded-xl p-1 ${panel}`}>
                {TABS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    onClick={() => {
                      setTab(id);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      tab === id
                        ? "bg-[rgb(var(--lb-accent))] text-white shadow-sm"
                        : "text-[rgb(var(--lb-muted))] hover:text-[rgb(var(--lb-accent))]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {loading && (
          <p className="py-12 text-center text-sm text-[rgb(var(--lb-muted))]">
            Loading…
          </p>
        )}
        {error && (
          <p className="py-12 text-center text-sm font-semibold text-rose-600">
            {error}
          </p>
        )}

        {data && (
          <>
            {topThree && topThree.length > 0 && (
              <TopThree entries={topThree} onSelect={setSelected} />
            )}
            <LeaderboardTable
              data={data}
              sort={sort}
              onSort={onSort}
              onSelect={setSelected}
              onPageChange={setPage}
            />
          </>
        )}

        {mode === "myRank" &&
          !loading &&
          !error &&
          (myRank ? (
            <MyRankCard entry={myRank} />
          ) : (
            <p className="py-12 text-center text-sm text-[rgb(var(--lb-muted))]">
              You are not ranked yet.
            </p>
          ))}
      </div>

      {selected && <DetailDrawer entry={selected} onClose={closeDrawer} />}
    </div>
  );
}
