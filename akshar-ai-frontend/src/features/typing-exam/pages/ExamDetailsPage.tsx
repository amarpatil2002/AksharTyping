import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Info,
  ListChecks,
  Target,
  Trophy,
} from "lucide-react";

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

  const {
    data: specification,
    loading,
    error,
  } = useAsyncData(() => typingExamApi.getExamSpecification(examId), [examId]);

  const exam = specification?.exam ?? null;

  if (loading) {
    return (
      <>
        <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <LoadingState label="Loading exam details..." />
        </main>
      </>
    );
  }

  if (error) {
    return (
      <>
        <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <ErrorState message={error} />
        </main>
      </>
    );
  }

  if (!exam) {
    return (
      <>
        <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <ErrorState message="Exam not found in the active catalogue." />
        </main>
      </>
    );
  }

  const spec = specification as ExamSpecification | null;
  const speed = spec?.speedRequirements?.[0]?.speed;
  const duration =
    spec?.speedRequirements?.[0]?.durationSeconds ?? exam.durationSeconds;

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "rules", label: "Rules & Instructions" },
    { id: "pattern", label: "Pattern & Marks" },
    { id: "faqs", label: "FAQs" },
    { id: "sources", label: "Official Sources" },
  ];

  const highlights = [
    {
      icon: Clock3,
      value: formatDuration(duration),
      label: "Duration",
    },
    {
      icon: Target,
      value: speed?.value
        ? `${speed.value} ${speed.unit || "WPM"}`
        : "See rules",
      label: "Speed requirement",
    },
    {
      icon: Trophy,
      value: spec?.quickFacts?.nature || "See specification",
      label: "Test nature",
    },
    {
      icon: ListChecks,
      value: spec?.status || "Not published",
      label: "Specification",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">

      <main className="mx-auto max-w-7xl px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
          <button
            type="button"
            onClick={() => navigate("/typing-exams")}
            className="transition hover:text-blue-700"
          >
            Typing Exams
          </button>

          <span className="text-slate-300">/</span>

          <span className="text-slate-800">Exam Details</span>
        </div>

        {/* Exam Header */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-sm font-black text-blue-700">
                {exam.authority.slice(0, 3).toUpperCase()}
              </div>

              <div className="min-w-0">
                <h1 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl">
                  {exam.name}
                </h1>

                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  {exam.authority} · {exam.post}
                </p>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    formatScope(exam.scope),
                    exam.state,
                    formatLanguage(exam.language),
                    "Word Typing",
                  ]
                    .filter(Boolean)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700"
                      >
                        {tag}
                      </span>
                    ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  `/typing-exams/${encodeURIComponent(exam._id)}/passages`,
                )
              }
              className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              <BookOpen className="h-4 w-4" />
              Select Passage
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs */}
          <nav className="mt-4 flex gap-5 overflow-x-auto border-b border-slate-200">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`whitespace-nowrap border-b-2 px-1 pb-2.5 text-xs font-bold transition ${
                  tab === item.id
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Tab Content */}
          <div className="pt-4">
            {/* Overview */}
            {tab === "overview" && (
              <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
                <div className="rounded-lg border border-slate-200 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Exam Overview
                  </h2>

                  <dl className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2">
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
                      <div
                        key={label}
                        className="flex justify-between gap-3 border-b border-slate-100 pb-2"
                      >
                        <dt className="text-slate-500">{label}</dt>
                        <dd className="text-right font-bold text-slate-800">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {spec?.quickFacts?.officialName && (
                    <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                      {spec.quickFacts.officialName}
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Key Highlights
                  </h2>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {highlights.map((item) => {
                      const Icon = item.icon;

                      return (
                        <div
                          key={item.label}
                          className="rounded-lg border border-blue-100 bg-white p-3"
                        >
                          <Icon className="h-4 w-4 text-blue-600" />

                          <p className="mt-2 text-sm font-black text-slate-900">
                            {item.value}
                          </p>

                          <p className="mt-0.5 text-[10px] font-semibold text-slate-500">
                            {item.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {spec?.errorCounting?.notes?.length ? (
                    <p className="mt-3 flex gap-2 rounded-lg bg-white p-3 text-xs leading-5 text-slate-600">
                      <Info className="h-4 w-4 shrink-0 text-blue-600" />
                      {spec.errorCounting.notes[0]}
                    </p>
                  ) : null}
                </div>
              </div>
            )}

            {/* Rules */}
            {tab === "rules" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Rules & Instructions
                  </h2>

                  <ul className="mt-3 space-y-2.5">
                    {(spec?.instructions ?? []).map((instruction, index) => (
                      <li
                        key={index}
                        className="flex gap-2.5 text-xs leading-5 text-slate-600"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        {instruction}
                      </li>
                    ))}
                  </ul>

                  {!spec?.instructions?.length && (
                    <p className="mt-3 text-xs text-slate-500">
                      No instructions have been published for this examination.
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Interface Rules
                  </h2>

                  <div className="mt-3 divide-y divide-slate-100">
                    {(spec?.interfaceRules ?? []).map((rule, index) => (
                      <div
                        key={index}
                        className="grid gap-1 py-3 sm:grid-cols-[180px_130px_1fr]"
                      >
                        <p className="text-xs font-bold text-slate-800">
                          {rule.feature}
                        </p>

                        <p className="text-xs font-extrabold text-blue-700">
                          {rule.status}
                        </p>

                        <p className="text-xs leading-5 text-slate-500">
                          {rule.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Pattern and Marks */}
            {tab === "pattern" && (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Speed Requirements
                  </h2>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="p-3">Post</th>
                          <th className="p-3">Language</th>
                          <th className="p-3">Test</th>
                          <th className="p-3">Speed</th>
                          <th className="p-3">Duration</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(spec?.speedRequirements ?? []).map((row, index) => (
                          <tr key={index} className="border-t border-slate-100">
                            <td className="p-3 font-bold">
                              {row.post || exam.post}
                            </td>

                            <td className="p-3 capitalize">
                              {row.language || exam.language}
                            </td>

                            <td className="p-3">{row.testType || "Typing"}</td>

                            <td className="p-3 font-bold text-blue-700">
                              {row.speed?.value
                                ? `${row.speed.value} ${row.speed.unit}`
                                : "Not specified"}
                            </td>

                            <td className="p-3">
                              {formatDuration(
                                row.durationSeconds ?? exam.durationSeconds,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 p-4">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Skill Tests & Marks
                  </h2>

                  <div className="mt-3 space-y-2">
                    {(spec?.skillTests ?? []).map((test, index) => (
                      <div key={index} className="rounded-lg bg-slate-50 p-3">
                        <p className="text-sm font-bold text-slate-900">
                          {test.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {test.type} · {formatDuration(test.durationSeconds)}
                        </p>

                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] leading-5 text-slate-600">
                          {JSON.stringify(test.requirements ?? {}, null, 2)}
                        </pre>
                      </div>
                    ))}
                  </div>

                  {spec?.categoryLimits?.length ? (
                    <div className="mt-4">
                      <h3 className="text-xs font-extrabold text-slate-900">
                        Category error limits
                      </h3>

                      {spec.categoryLimits.map((limit, index) => (
                        <p key={index} className="mt-2 text-xs text-slate-600">
                          {limit.categories.join(", ")}: maximum{" "}
                          {limit.maximumErrorPercentage}%
                        </p>
                      ))}
                    </div>
                  ) : null}

                  {spec?.errorCounting?.notes?.map((note, index) => (
                    <p
                      key={index}
                      className="mt-3 text-xs leading-5 text-slate-500"
                    >
                      {note}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* FAQs */}
            {tab === "faqs" && (
              <div className="space-y-2">
                {(spec?.faq ?? []).map((item, index) => (
                  <details
                    key={index}
                    className="rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <summary className="cursor-pointer text-xs font-bold text-slate-800">
                      {item.question}
                    </summary>

                    <p className="mt-3 text-xs leading-6 text-slate-600">
                      {item.answer}
                    </p>
                  </details>
                ))}

                {!spec?.faq?.length && (
                  <p className="text-xs text-slate-500">
                    No FAQs have been published.
                  </p>
                )}
              </div>
            )}

            {/* Official Sources */}
            {tab === "sources" && (
              <div className="space-y-2">
                {(spec?.officialSources ?? []).map((source, index) => (
                  <a
                    key={index}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        {source.title}
                      </p>

                      <p className="mt-1 text-[10px] text-slate-500">
                        {source.type || "Source"}
                      </p>
                    </div>

                    <ExternalLink className="h-4 w-4 shrink-0 text-blue-600" />
                  </a>
                ))}

                {!spec?.officialSources?.length && (
                  <p className="text-xs text-slate-500">
                    No official sources have been added.
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
