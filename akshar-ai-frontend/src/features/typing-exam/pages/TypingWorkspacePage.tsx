import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock3, Gauge, Pause, Play, RotateCcw, Send } from "lucide-react";
import { Navbar } from "../../../components/layout/Navbar";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import { countWords } from "../utils/format";

export function TypingWorkspacePage() {
  const { examId = "", passageId = "" } = useParams();
  const navigate = useNavigate();
  const { data: exams } = useAsyncData(typingExamApi.getTypingExams, []);
  const { data: passages, loading, error } = useAsyncData(() => typingExamApi.getExamPassages(examId), [examId]);
  const exam = exams?.find((item) => item._id === examId);
  const passage = passages?.find((item) => item._id === passageId);

  const [typedText, setTypedText] = useState("");
  const [remaining, setRemaining] = useState(600);
  const [running, setRunning] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const duration = exam?.durationSeconds ?? 600;
  const elapsed = duration - remaining;
  const typedWords = countWords(typedText);
  const minutes = Math.max(elapsed / 60, 1 / 60);
  const wpm = elapsed > 0 ? Math.round(typedWords / minutes) : 0;
  const originalWords = useMemo(() => passage ? countWords(passage.text) : 0, [passage]);
  const progress = originalWords ? Math.min(100, Math.round((typedWords / originalWords) * 100)) : 0;
  const accuracy = useMemo(() => {
    if (!typedText.trim() || !passage) return 100;
    const expected = passage.text.trim().split(/\s+/u);
    const actual = typedText.trim().split(/\s+/u);
    const compared = Math.min(expected.length, actual.length);
    if (!compared) return 100;
    let matches = 0;
    for (let index = 0; index < compared; index += 1) {
      if (expected[index] === actual[index]) matches += 1;
    }
    return Math.round((matches / actual.length) * 1000) / 10;
  }, [typedText, passage]);

  useEffect(() => {
    setRemaining(duration);
  }, [duration]);

  useEffect(() => {
    if (!running || submitted || remaining <= 0) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running, submitted, remaining]);

  useEffect(() => {
    if (remaining === 0) setRunning(false);
  }, [remaining]);

  if (loading) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><LoadingState label="Preparing typing workspace..." /></main></>;
  if (error) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><ErrorState message={error} /></main></>;
  if (!passage) return <><Navbar /><main className="mx-auto max-w-7xl px-4 py-10"><ErrorState message="Passage not found for this examination." /></main></>;

  const timeLabel = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;

  const finish = () => {
    setRunning(false);
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div><p className="text-xs font-bold text-slate-500">{exam?.name || "Typing Examination"} · {passage.title}</p><h1 className="mt-1 text-2xl font-black">Typing Exam</h1></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric icon={<Clock3 />} value={timeLabel} label="Time left" alert={remaining <= 60} />
            <Metric icon={<Gauge />} value={`${wpm}`} label="WPM" />
            <Metric icon={<CheckCircle2 />} value={`${accuracy}%`} label="Accuracy*" />
            <Metric icon={<Send />} value={`${typedWords}`} label="Words typed" />
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-black">Original Passage</h2><span className="text-xs font-bold text-slate-500">{originalWords} words</span></div>
            <div className="max-h-[560px] overflow-y-auto whitespace-pre-wrap p-5 text-sm leading-8 text-slate-700">{passage.text}</div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-black">Your Typing Area</h2><span className="rounded-md bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700 capitalize">{passage.language}</span></div>
            <textarea
              autoFocus
              value={typedText}
              onChange={(event) => setTypedText(event.target.value)}
              disabled={!running || submitted}
              spellCheck={false}
              placeholder="Start typing the passage here..."
              className="min-h-[420px] w-full resize-none border-0 p-5 text-sm leading-8 text-slate-800 outline-none placeholder:text-slate-300 focus:ring-0 disabled:bg-slate-50"
            />
            <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Keep typing continuously. Avoid copying and pasting during practice.</div>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-black">Typing progress</p><p className="text-xs font-bold text-slate-500">{typedWords} / {originalWords} words</p></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${progress}%` }} /></div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-[11px] leading-5 text-slate-500">*Accuracy shown here is a live word-position estimate for practice UI, not the official exam evaluation formula.</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setRunning((value) => !value)} disabled={submitted || remaining === 0} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700 disabled:opacity-40">{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? "Pause" : "Resume"}</button>
              <button onClick={() => { setTypedText(""); setRemaining(duration); setRunning(true); setSubmitted(false); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700"><RotateCcw className="h-4 w-4" /> Restart</button>
              <button onClick={finish} disabled={submitted} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"><Send className="h-4 w-4" /> End Practice</button>
            </div>
          </div>
        </section>

        {submitted && (
          <section className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-5">
            <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 text-violet-700" /><div><h2 className="font-black text-violet-950">Practice session ended</h2><p className="mt-1 text-sm leading-6 text-violet-900">You typed {typedWords} words at approximately {wpm} WPM. This is a local practice summary only; no attempt has been submitted to the server.</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={() => navigate(`/typing-exams/${encodeURIComponent(examId)}/passages`)} className="rounded-lg bg-violet-700 px-4 py-2 text-xs font-bold text-white">Choose another passage</button><button onClick={() => { setTypedText(""); setRemaining(duration); setRunning(true); setSubmitted(false); }} className="rounded-lg border border-violet-300 bg-white px-4 py-2 text-xs font-bold text-violet-800">Try again</button></div></div></div>
          </section>
        )}
      </main>
    </div>
  );
}

function Metric({ icon, value, label, alert = false }: { icon: React.ReactNode; value: string; label: string; alert?: boolean }) {
  return <div className={`min-w-24 rounded-xl border px-3 py-2.5 ${alert ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"}`}><div className="flex items-center gap-1.5 text-violet-600">{icon}<span className={`text-sm font-black tabular-nums ${alert ? "text-rose-700" : "text-slate-900"}`}>{value}</span></div><p className="mt-1 text-[10px] font-bold text-slate-500">{label}</p></div>;
}
