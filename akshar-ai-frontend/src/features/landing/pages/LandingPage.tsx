import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileCheck2,
  Languages,
  LockKeyhole,
  ShieldCheck,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { Link } from "react-router-dom";
import { ROUTES } from "../../../app/config/routes";
import { Navbar } from "../../../components/layout/Navbar";

// --------------------------------------------------
// Exam catalogue
// --------------------------------------------------

const exams = [
  {
    name: "SSC CHSL LDC / JSA",
    subtitle: "Staff Selection Commission",
    scope: "Central",
    tag: "English + Hindi",
    icon: "Aa",
  },
  {
    name: "RSSB LDC / Junior Assistant",
    subtitle: "Rajasthan Staff Selection Board",
    scope: "Rajasthan",
    tag: "English + Hindi",
    icon: "अ",
  },
  {
    name: "MPSC Group C Clerk-Typist",
    subtitle: "Maharashtra Public Service Commission",
    scope: "Maharashtra",
    tag: "English + Marathi",
    icon: "म",
  },
  {
    name: "Bombay High Court Junior Clerk",
    subtitle: "Bombay High Court",
    scope: "Maharashtra",
    tag: "English + Marathi",
    icon: "⚖",
  },
];

// --------------------------------------------------
// Features
// --------------------------------------------------

const features = [
  {
    icon: FileCheck2,
    title: "Exam-specific practice",
    text: "Choose the examination and language you are preparing for instead of using one generic typing test.",
  },
  {
    icon: Clock3,
    title: "Timed typing tests",
    text: "Practice under examination time limits and develop speed with accuracy.",
  },
  {
    icon: BarChart3,
    title: "Detailed result analysis",
    text: "Understand your typing speed, accuracy, mistakes and performance.",
  },
  {
    icon: Trophy,
    title: "Track your improvement",
    text: "Save your attempts and review your performance history after registration.",
  },
];

// --------------------------------------------------
// How it works
// --------------------------------------------------

const steps = [
  {
    number: "01",
    title: "Choose your exam",
    text: "Select your government examination and preferred typing language.",
  },
  {
    number: "02",
    title: "Select a passage",
    text: "Choose an available passage for your selected examination.",
  },
  {
    number: "03",
    title: "Start typing",
    text: "Complete the typing test within the specified time.",
  },
  {
    number: "04",
    title: "Review your result",
    text: "Understand your speed, accuracy and typing mistakes.",
  },
];

// --------------------------------------------------
// Frequently asked questions
// --------------------------------------------------

const faqs = [
  {
    question: "Can I use Akshar AI without registration?",
    answer:
      "Yes. You can browse examinations, view exam details and attempt passages enabled for guest access without creating an account.",
  },
  {
    question: "Can I take a free typing demo?",
    answer:
      "Yes. Start an available demo typing test as a guest and view your result after completing the test.",
  },
  {
    question: "Which examinations are supported?",
    answer:
      "The catalogue includes supported examinations such as SSC CHSL, RSSB LDC, MPSC Group C and Bombay High Court Junior Clerk.",
  },
  {
    question: "Which typing languages are available?",
    answer:
      "The examination catalogue includes English, Hindi and Marathi typing options, depending on the examination.",
  },
  {
    question: "Why should I create an account?",
    answer:
      "Registered users can access protected practice passages, save attempts and review their practice history.",
  },
];

// --------------------------------------------------
// Landing Page
// --------------------------------------------------

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}

      <Navbar />

      <main>
        {/* ========================================
            HERO SECTION
        ======================================== */}

        <section className="relative overflow-hidden bg-[#f7faff]">
          <div className="absolute -left-40 top-20 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" />
          <div className="absolute -right-40 top-10 h-96 w-96 rounded-full bg-blue-100/50 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:pb-24 lg:pt-20">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-3 py-1.5 text-xs font-black text-blue-700 shadow-sm">
                <Zap className="h-3.5 w-3.5" />
                Built for Indian Government Typing Exams
              </span>

              <h1 className="mt-6 max-w-3xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Practice Smarter.
                <br />
                Type Faster.
                <br />
                <span className="text-blue-600">Clear With Confidence.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
                Prepare for government typing examinations with exam-specific
                passages, timed typing tests, performance analysis and
                structured practice.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                {/* Guest demo */}

                <Link
                  to="/practice"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-black text-white shadow-lg shadow-blue-600/20 transition hover:-translate-y-0.5 hover:bg-blue-700"
                >
                  Try Free Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  to="/exams"
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-black text-slate-700 transition hover:border-blue-200 hover:text-blue-600"
                >
                  Explore Exams
                </Link>
              </div>

              <div className="mt-9 grid max-w-xl grid-cols-3 gap-5 border-t border-slate-200 pt-6">
                <MiniStat value="10 min" label="Exam-style tests" />
                <MiniStat value="3" label="Typing languages" />
                <MiniStat value="Live" label="Performance feedback" />
              </div>

              <p className="mt-5 text-xs text-slate-500">
                <CheckCircle2 className="mr-1 inline h-4 w-4 text-blue-600" />
                Try an available demo without creating an account.
              </p>
            </div>

            {/* Hero illustration */}

            <div className="relative mx-auto w-full max-w-xl">
              <img
                src="/images/typing-hero.svg"
                alt="Akshar AI typing practice dashboard"
                className="w-full drop-shadow-2xl"
              />

              <div className="absolute -bottom-4 -left-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:-left-7">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>

                  <div>
                    <p className="text-xs font-black text-slate-900">
                      Performance
                    </p>
                    <p className="text-sm font-bold text-emerald-600">
                      Instant result analysis
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================
            TRUST FEATURES
        ======================================== */}

        <section className="border-y border-slate-100 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-5 py-8 sm:grid-cols-4 sm:px-6 lg:px-8">
            <TrustStat
              icon={<Target />}
              value="Exam focused"
              label="Preparation organized by examination"
            />

            <TrustStat
              icon={<Clock3 />}
              value="Timed tests"
              label="Practice with controlled durations"
            />

            <TrustStat
              icon={<BarChart3 />}
              value="Clear analytics"
              label="Speed, accuracy and errors"
            />

            <TrustStat
              icon={<ShieldCheck />}
              value="Guest demo"
              label="Try before creating an account"
            />
          </div>
        </section>

        {/* ========================================
            EXAM CATALOGUE
        ======================================== */}

        <section id="exams" className="bg-[#f6f9ff] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Popular examinations"
              title="Choose Your Government Typing Exam"
              text="Find your examination, select your language and start preparing with relevant typing passages."
            />

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {exams.map((exam) => (
                <div
                  key={exam.name}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-lg font-black text-blue-700">
                      {exam.icon}
                    </span>

                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-600">
                      {exam.scope}
                    </span>
                  </div>

                  <h3 className="mt-5 text-base font-black text-slate-950">
                    {exam.name}
                  </h3>

                  <p className="mt-2 min-h-8 text-xs font-semibold text-slate-500">
                    {exam.subtitle}
                  </p>

                  <div className="mt-4 flex items-center gap-2 text-xs font-bold text-slate-500">
                    <Languages className="h-4 w-4 text-blue-600" />
                    {exam.tag}
                  </div>

                  <Link
                    to="/exams"
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-xs font-black text-white transition hover:bg-blue-700"
                  >
                    View Exam Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))}
            </div>

            <div className="mt-9 text-center">
              <Link
                to="/exams"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                View All Examinations
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* ========================================
            FREE DEMO SECTION
        ======================================== */}

        <section className="bg-white py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">
                Start without registration
              </p>

              <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                Try a Free Typing Demo Before You Sign Up.
              </h2>

              <p className="mt-5 text-sm leading-8 text-slate-600 sm:text-base">
                Experience the typing test interface, attempt an available
                sample passage and view your performance immediately.
              </p>

              <div className="mt-7 space-y-4">
                {[
                  "Browse supported examinations",
                  "View exam rules and instructions",
                  "Attempt a guest-enabled demo passage",
                  "View your demo result immediately",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 text-sm font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-600" />
                    {item}
                  </div>
                ))}
              </div>

              <Link
                to="/practice"
                className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-black text-white transition hover:bg-blue-700"
              >
                Start Free Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Guest access card */}

            <div className="rounded-3xl border border-slate-200 bg-[#f7faff] p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg font-black text-slate-950">
                    Guest Access
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Explore before registration
                  </p>
                </div>

                <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                  <KeyboardIcon />
                </div>
              </div>

              <div className="mt-7 space-y-3">
                <DemoFeature
                  title="Browse exams"
                  description="Explore available typing examinations"
                  available
                />

                <DemoFeature
                  title="Free demo passage"
                  description="Attempt a guest-enabled passage"
                  available
                />

                <DemoFeature
                  title="View demo result"
                  description="See your performance after submission"
                  available
                />

                <DemoFeature
                  title="Protected passages"
                  description="Create an account to unlock access"
                  available={false}
                />

                <DemoFeature
                  title="Saved progress"
                  description="Register to save your attempts"
                  available={false}
                />
              </div>

              <div className="mt-6 rounded-xl border border-blue-100 bg-white p-4">
                <div className="flex items-start gap-3">
                  <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />

                  <div>
                    <p className="text-sm font-black text-slate-900">
                      Unlock your full practice experience
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Create a free account to access protected passages and
                      maintain your practice history.
                    </p>

                    <Link
                      to={ROUTES.register}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-black text-blue-600 hover:text-blue-700"
                    >
                      Create Free Account
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================
            FEATURES
        ======================================== */}

        <section id="features" className="bg-[#f6f9ff] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Why Akshar AI"
              title="Everything You Need for Typing Preparation"
              text="A focused practice platform designed around Indian government typing examinations."
            />

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => {
                const Icon = feature.icon;

                return (
                  <Feature
                    key={feature.title}
                    icon={<Icon />}
                    title={feature.title}
                    text={feature.text}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* ========================================
            HOW IT WORKS
        ======================================== */}

        <section id="how-it-works" className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Simple workflow"
              title="How Akshar AI Works"
              text="Start practicing and understand your performance in four simple steps."
            />

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step) => (
                <Step
                  key={step.number}
                  number={step.number}
                  title={step.title}
                  text={step.text}
                />
              ))}
            </div>
          </div>
        </section>

        {/* ========================================
            GUEST VS REGISTERED
        ======================================== */}

        <section className="bg-[#f6f9ff] py-20 sm:py-24">
          <div className="mx-auto max-w-5xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="Choose your experience"
              title="Start as a Guest. Unlock More With an Account."
              text="Explore the platform first. Register when you want access to more practice opportunities and saved progress."
            />

            <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="grid grid-cols-3 bg-slate-50 p-4 text-xs font-black text-slate-700 sm:text-sm">
                <span>Feature</span>
                <span className="text-center">Guest</span>
                <span className="text-center">Registered</span>
              </div>

              {[
                ["Browse examinations", true, true],
                ["View exam details", true, true],
                ["Guest demo test", true, true],
                ["Protected passages", false, true],
                ["Save results", false, true],
                ["Track progress", false, true],
              ].map(([label, guest, registered]) => (
                <div
                  key={String(label)}
                  className="grid grid-cols-3 items-center border-t border-slate-100 p-4 text-xs sm:text-sm"
                >
                  <span className="font-semibold text-slate-700">{label}</span>

                  <span className="flex justify-center">
                    {guest ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <LockKeyhole className="h-5 w-5 text-slate-300" />
                    )}
                  </span>

                  <span className="flex justify-center">
                    {registered ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <LockKeyhole className="h-5 w-5 text-slate-300" />
                    )}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center">
              <Link
                to={ROUTES.register}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-black text-white transition hover:bg-blue-700"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* ========================================
            FAQ
        ======================================== */}

        <section id="faq" className="bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-5 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">
                Help and information
              </p>

              <h2 className="mt-3 text-3xl font-black text-slate-950">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-3">
              {faqs.map((faq, index) => {
                const isOpen = openFaq === index;

                return (
                  <div
                    key={faq.question}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left"
                    >
                      <span className="text-sm font-black text-slate-900">
                        {faq.question}
                      </span>

                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-500 transition ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-100 px-5 pb-5 pt-4 text-sm leading-7 text-slate-600">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ========================================
            FINAL CTA
        ======================================== */}

        <section className="bg-slate-950 py-20 text-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div>
              <p className="text-sm font-black text-blue-400">
                Your preparation starts here
              </p>

              <h2 className="mt-2 max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">
                Build the Typing Speed You Need for Your Examination.
              </h2>

              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-400">
                Practice consistently, understand your mistakes and make every
                typing attempt more meaningful.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                to="/practice"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-black text-white transition hover:bg-blue-700"
              >
                Try Free Demo
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to={ROUTES.register}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-600 px-6 text-sm font-black text-white transition hover:bg-slate-800"
              >
                Sign Up
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ==========================================
          FOOTER
      ========================================== */}

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link
                to={ROUTES.home}
                className="text-xl font-black tracking-tight text-slate-950"
              >
                Akshar<span className="text-blue-600"> AI</span>
              </Link>

              <p className="mt-4 max-w-xs text-sm leading-7 text-slate-500">
                A dedicated platform for Indian government typing examination
                preparation and performance analysis.
              </p>
            </div>

            <FooterColumn
              title="Platform"
              links={[
                ["Typing Exams", "/exams"],
                ["Practice", "/practice"],
                ["Learn", "/learn"],
              ]}
            />

            <FooterColumn
              title="Company"
              links={[
                ["About Us", "/about"],
                ["Contact Us", "/contact"],
              ]}
            />

            <FooterColumn
              title="Legal"
              links={[
                ["Privacy Policy", "/privacy-policy"],
                ["Terms & Conditions", "/terms"],
                ["Disclaimer", "/disclaimer"],
              ]}
            />
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs font-semibold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Akshar AI. All rights reserved.</p>

            <div className="flex gap-5">
              <Link to={ROUTES.login} className="hover:text-blue-600">
                Log in
              </Link>

              <Link to={ROUTES.register} className="hover:text-blue-600">
                Create account
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// --------------------------------------------------
// Reusable components
// --------------------------------------------------

function SectionHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">
        {eyebrow}
      </p>

      <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
        {title}
      </h2>

      {text && (
        <p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">
          {text}
        </p>
      )}
    </div>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-sm font-black text-slate-950">{value}</p>

      <p className="mt-1 text-[10px] font-bold text-slate-500">{label}</p>
    </div>
  );
}

function TrustStat({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        {icon}
      </span>

      <div>
        <p className="text-xs font-black text-slate-900">{value}</p>

        <p className="mt-1 text-[10px] leading-4 text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        {icon}
      </span>

      <h3 className="mt-4 text-sm font-black text-slate-950">{title}</h3>

      <p className="mt-2 text-xs leading-6 text-slate-500">{text}</p>
    </div>
  );
}

function Step({
  number,
  title,
  text,
}: {
  number: string;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <span className="text-3xl font-black text-blue-100">{number}</span>

      <h3 className="mt-4 text-lg font-black text-slate-950">{title}</h3>

      <p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
    </div>
  );
}

function DemoFeature({
  title,
  description,
  available,
}: {
  title: string;
  description: string;
  available: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <p className="text-sm font-black text-slate-900">{title}</p>

        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>

      {available ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      ) : (
        <LockKeyhole className="h-5 w-5 shrink-0 text-slate-400" />
      )}
    </div>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <h3 className="text-sm font-black text-slate-900">{title}</h3>

      <div className="mt-4 space-y-3">
        {links.map(([label, to]) => (
          <Link
            key={to}
            to={to}
            className="block text-sm text-slate-500 transition hover:text-blue-600"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function KeyboardIcon() {
  return <BookOpen className="h-6 w-6" />;
}
