import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bookmark, BookOpen, CheckCircle2, LockKeyhole, Search } from "lucide-react";
import { Navbar } from "../../../components/layout/Navbar";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { TypingPassage } from "../types/typingExam.types";
import { countWords, formatDuration } from "../utils/format";

type PassageTab = "ALL" | "NOT_ATTEMPTED" | "ATTEMPTED";

export function PassageSelectionPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();
  const { data: exams } = useAsyncData(typingExamApi.getTypingExams, []);
  const { data: passages, loading, error } = useAsyncData(() => typingExamApi.getExamPassages(examId), [examId]);
  const exam = exams?.find((item) => item._id === examId);
  const [tab, setTab] = useState<PassageTab>("ALL");
  const [search, setSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  const filtered = useMemo(() => (passages ?? []).filter((passage) => {
    const matchesSearch = !search || passage.title.toLowerCase().includes(search.toLowerCase());
    // Attempt history/bookmark state is not returned in the supplied passage API.
    // These tabs are presentation placeholders until the attempt/bookmark APIs exist.
    return matchesSearch && (tab !== "ATTEMPTED");
  }), [passages, search, tab]);

  const startPassage = (passage: TypingPassage) => {
    if (passage.guestAccess === false && !sessionStorage.getItem("akshar_ai_access_token")) {
      navigate("/register", { state: { from: `/typing-exams/${examId}/passages` } });
      return;
    }
    navigate(`/typing-exams/${encodeURIComponent(examId)}/type/${encodeURIComponent(passage._id)}`);
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-violet-600">Practice · Passage library</p>
            <h1 className="mt-2 text-3xl font-black">Passage Selection</h1>
            <p className="mt-2 text-sm text-slate-500">Choose a passage and prepare for your typing examination.</p>
          </div>
          <div className="flex gap-3">
            <Stat value={String(passages?.length ?? 0)} label="Total passages" />
            <Stat value={String(bookmarks.length)} label="Bookmarked" />
          </div>
        </div>

        {exam && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"><div><p className="text-sm font-extrabold">{exam.name}</p><p className="mt-1 text-xs text-slate-500">{exam.examType} · {formatDuration(exam.durationSeconds)} · {exam.authority}</p></div><span className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 capitalize">{exam.language}</span></div>}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(["ALL", "NOT_ATTEMPTED", "ATTEMPTED"] as PassageTab[]).map((item) => <button key={item} onClick={() => setTab(item)} className={`rounded-lg px-4 py-2 text-xs font-extrabold ${tab === item ? "bg-violet-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{item === "ALL" ? "All Passages" : item === "NOT_ATTEMPTED" ? "Not Attempted" : "Attempted"}</button>)}
          </div>
          <label className="relative block sm:w-72"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search passages..." className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-violet-400" /></label>
        </div>

        {loading && <LoadingState label="Loading exam passages..." />}
        {!loading && error && <div className="mt-6"><ErrorState message={error} /></div>}
        {!loading && !error && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="hidden grid-cols-[55px_1fr_100px_120px_110px] gap-3 bg-slate-50 px-5 py-3 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 md:grid">
              <span>#</span><span>Passage title</span><span>Words</span><span>Access</span><span className="text-right">Action</span>
            </div>
            {filtered.map((passage, index) => {
              const bookmarked = bookmarks.includes(passage._id);
              const locked = passage.guestAccess === false && !sessionStorage.getItem("akshar_ai_access_token");
              return (
                <div key={passage._id} className="grid gap-3 border-t border-slate-100 px-4 py-4 md:grid-cols-[55px_1fr_100px_120px_110px] md:items-center md:px-5">
                  <span className="text-xs font-bold text-slate-400">{String(index + 1).padStart(2, "0")}</span>
                  <div className="min-w-0"><p className="text-sm font-extrabold text-slate-900">{passage.title}</p><p className="mt-1 line-clamp-1 text-xs text-slate-500">{passage.source || "Passage"} · {passage.language}</p></div>
                  <span className="text-xs font-bold text-slate-600">{passage.wordCount ?? countWords(passage.text)} words</span>
                  <span className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${locked ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{locked ? <LockKeyhole className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}{locked ? "Sign in required" : "Available"}</span>
                  <div className="flex items-center gap-2 md:justify-end">
                    <button onClick={() => setBookmarks((old) => bookmarked ? old.filter((id) => id !== passage._id) : [...old, passage._id])} title="Bookmark locally" className={`rounded-lg border p-2 ${bookmarked ? "border-violet-200 bg-violet-50 text-violet-700" : "border-slate-200 text-slate-400"}`}><Bookmark className="h-4 w-4" /></button>
                    <button onClick={() => startPassage(passage)} className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-violet-700">{locked ? "Unlock" : "Start"} <BookOpen className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && <div className="p-12 text-center"><p className="font-bold">No passages found</p><p className="mt-1 text-sm text-slate-500">Try another search or tab.</p></div>}
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return <div className="min-w-24 rounded-xl border border-slate-200 bg-white px-4 py-3 text-center"><p className="text-lg font-black text-violet-700">{value}</p><p className="text-[10px] font-bold text-slate-500">{label}</p></div>;
}
