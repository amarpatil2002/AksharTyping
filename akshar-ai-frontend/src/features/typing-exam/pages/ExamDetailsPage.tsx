import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight, BookOpen, CheckCircle2, Clock3, ExternalLink,
  Info, ListChecks, Target, Trophy,
} from "lucide-react";
import { Navbar } from "../../../components/layout/Navbar";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { ExamSpecification } from "../types/typingExam.types";
import { formatDuration, formatLanguage, formatScope } from "../utils/format";

type Tab = "overview" | "rules" | "pattern" | "faqs" | "sources";

export function ExamDetailsPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const { data: exams, loading: examsLoading } = useAsyncData(typingExamApi.getTypingExams, []);
  const { data: specification, loading, error } = useAsyncData(
    () => typingExamApi.getExamSpecification(examId),
    [examId],
  );
  const exam = useMemo(
    () => exams?.find((item) => item._id === examId) ?? specification?.exam ?? null,
    [exams, examId, specification],
  );

  if (loading || examsLoading) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><LoadingState label="Loading exam details..." /></main></>;
  if (error) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><ErrorState message={error} /></main></>;
  if (!exam) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><ErrorState message="Exam not found in the active catalogue." /></main></>;

  const spec = specification as ExamSpecification | null;
  const speed = spec?.speedRequirements?.[0]?.speed;
  const duration = spec?.speedRequirements?.[0]?.durationSeconds ?? exam.durationSeconds;
  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "rules", label: "Rules & Instructions" },
    { id: "pattern", label: "Pattern & Marks" },
    { id: "faqs", label: "FAQs" },
    { id: "sources", label: "Official Sources" },
  ];

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 text-xs font-semibold text-slate-500">
          <button onClick={() => navigate("/typing-exams")} className="hover:text-violet-700">Typing Exams</button>
          <span className="mx-2">/</span> Exam Details
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-xl font-black text-violet-700">
                {exam.authority.slice(0, 3).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-950 sm:text-2xl">{exam.name}</h1>
                <p className="mt-1 text-sm text-slate-500">{exam.authority} · {exam.post}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[formatScope(exam.scope), exam.state, formatLanguage(exam.language), "Word Typing"].filter(Boolean).map((tag) => (
                    <span key={tag} className="rounded-full bg-violet-50 px-3 py-1 text-[10px] font-extrabold text-violet-700">{tag}</span>
                  ))}
                </div>
              </div>
            </div>
            <button
              onClick={() => navigate(`/typing-exams/${encodeURIComponent(exam._id)}/passages`)}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-extrabold text-white hover:bg-violet-700"
            >
              <BookOpen className="h-4 w-4" /> Select Passage <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <nav className="mt-7 flex gap-5 overflow-x-auto border-b border-slate-200">
            {tabs.map((item) => (
              <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap border-b-2 px-1 pb-3 text-xs font-extrabold ${tab === item.id ? "border-violet-600 text-violet-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                {item.label}
              </button>
            ))}
          </nav>

          <div className="pt-6">
            {tab === "overview" && (
              <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
                <div className="rounded-xl border border-slate-200 p-5">
                  <h2 className="text-sm font-black">Exam Overview</h2>
                  <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    {[
                      ["Authority", exam.authority],
                      ["Scope", formatScope(exam.scope)],
                      ["State", exam.state || "All India"],
                      ["Post", exam.post],
                      ["Language", formatLanguage(exam.language)],
                      ["Exam type", exam.examType],
                      ["Duration", formatDuration(duration)],
                      ["Specification status", spec?.status || "Not published"],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                        <dt className="text-slate-500">{label}</dt><dd className="text-right font-bold text-slate-800">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {spec?.quickFacts?.officialName && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-6 text-slate-600">{spec.quickFacts.officialName}</p>}
                </div>
                <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-5">
                  <h2 className="text-sm font-black">Key Highlights</h2>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {[
                      [Clock3, formatDuration(duration), "Duration"],
                      [Target, speed?.value ? `${speed.value} ${speed.unit || "WPM"}` : "See rules", "Speed requirement"],
                      [Trophy, spec?.quickFacts?.nature || "See specification", "Test nature"],
                      [ListChecks, spec?.status || "Not published", "Specification"],
                    ].map(([Icon, value, label]) => {
                      const ItemIcon = Icon as typeof Clock3;
                      return <div key={String(label)} className="rounded-xl border border-violet-100 bg-white p-3"><ItemIcon className="h-4 w-4 text-violet-600" /><p className="mt-2 text-sm font-black text-slate-900">{String(value)}</p><p className="mt-1 text-[10px] font-semibold text-slate-500">{String(label)}</p></div>;
                    })}
                  </div>
                  {spec?.errorCounting?.notes?.length ? <p className="mt-4 flex gap-2 rounded-lg bg-white p-3 text-xs leading-5 text-slate-600"><Info className="h-4 w-4 shrink-0 text-violet-600" />{spec.errorCounting.notes[0]}</p> : null}
                </div>
              </div>
            )}

            {tab === "rules" && (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 p-5">
                  <h2 className="text-sm font-black">Rules & Instructions</h2>
                  <ul className="mt-4 space-y-3">
                    {(spec?.instructions ?? []).map((instruction, index) => <li key={index} className="flex gap-3 text-sm leading-6 text-slate-600"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{instruction}</li>)}
                  </ul>
                  {!spec?.instructions?.length && <p className="mt-3 text-sm text-slate-500">No instructions have been published for this examination.</p>}
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <h2 className="text-sm font-black">Interface Rules</h2>
                  <div className="mt-4 divide-y divide-slate-100">
                    {(spec?.interfaceRules ?? []).map((rule, index) => <div key={index} className="grid gap-1 py-3 sm:grid-cols-[180px_130px_1fr]"><p className="text-xs font-bold text-slate-800">{rule.feature}</p><p className="text-xs font-extrabold text-violet-700">{rule.status}</p><p className="text-xs leading-5 text-slate-500">{rule.description}</p></div>)}
                  </div>
                </div>
              </div>
            )}

            {tab === "pattern" && (
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 p-5">
                  <h2 className="text-sm font-black">Speed Requirements</h2>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500"><tr><th className="p-3">Post</th><th className="p-3">Language</th><th className="p-3">Test</th><th className="p-3">Speed</th><th className="p-3">Duration</th></tr></thead>
                      <tbody>{(spec?.speedRequirements ?? []).map((row, index) => <tr key={index} className="border-t border-slate-100"><td className="p-3 font-bold">{row.post || exam.post}</td><td className="p-3 capitalize">{row.language || exam.language}</td><td className="p-3">{row.testType || "Typing"}</td><td className="p-3 font-bold">{row.speed?.value ? `${row.speed.value} ${row.speed.unit}` : "Not specified"}</td><td className="p-3">{formatDuration(row.durationSeconds ?? exam.durationSeconds)}</td></tr>)}</tbody>
                    </table>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-5">
                  <h2 className="text-sm font-black">Skill Tests & Marks</h2>
                  <div className="mt-4 space-y-3">
                    {(spec?.skillTests ?? []).map((test, index) => <div key={index} className="rounded-lg bg-slate-50 p-4"><p className="text-sm font-bold">{test.name}</p><p className="mt-1 text-xs text-slate-500">{test.type} · {formatDuration(test.durationSeconds)}</p><pre className="mt-3 overflow-x-auto whitespace-pre-wrap text-[11px] leading-5 text-slate-600">{JSON.stringify(test.requirements ?? {}, null, 2)}</pre></div>)}
                  </div>
                  {spec?.categoryLimits?.length ? <div className="mt-4"><h3 className="text-xs font-black">Category error limits</h3>{spec.categoryLimits.map((limit, index) => <p key={index} className="mt-2 text-xs text-slate-600">{limit.categories.join(", ")}: maximum {limit.maximumErrorPercentage}%</p>)}</div> : null}
                  {spec?.errorCounting?.notes?.map((note, index) => <p key={index} className="mt-3 text-xs leading-5 text-slate-500">{note}</p>)}
                </div>
              </div>
            )}

            {tab === "faqs" && (
              <div className="space-y-3">
                {(spec?.faq ?? []).map((item, index) => <details key={index} className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer text-sm font-bold">{item.question}</summary><p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p></details>)}
                {!spec?.faq?.length && <p className="text-sm text-slate-500">No FAQs have been published.</p>}
              </div>
            )}

            {tab === "sources" && (
              <div className="space-y-3">
                {(spec?.officialSources ?? []).map((source, index) => <a key={index} href={source.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:border-violet-300"><div><p className="text-sm font-bold">{source.title}</p><p className="mt-1 text-xs text-slate-500">{source.type || "Source"}</p></div><ExternalLink className="h-4 w-4 text-violet-600" /></a>)}
                {!spec?.officialSources?.length && <p className="text-sm text-slate-500">No official sources have been added.</p>}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
