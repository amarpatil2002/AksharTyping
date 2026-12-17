import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Crown,
  GraduationCap,
  Minus,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";

// ==================================================
// EDIT YOUR PRICES HERE
// The amounts below are PLACEHOLDERS – replace them with your real pricing.
// ==================================================

type Billing = "monthly" | "yearly";

const plans = [
  {
    id: "guest",
    name: "Guest",
    tagline: "Try before you sign up",
    icon: Zap,
    price: { monthly: 0, yearly: 0 },
    cta: "Start as guest",
    to: ROUTES.typingExams,
    highlight: false,
    points: [
      "Browse all examinations",
      "View exam specifications",
      "Guest-enabled demo passages",
      "Basic speed & accuracy result",
    ],
  },
  {
    id: "free",
    name: "Free Account",
    tagline: "Save your progress",
    icon: Users,
    price: { monthly: 0, yearly: 0 },
    cta: "Register free",
    to: ROUTES.register,
    highlight: false,
    points: [
      "Everything in Guest",
      "Save attempt history",
      "Review saved progress",
      "Access protected practice passages",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For serious aspirants",
    icon: Crown,
    price: { monthly: 199, yearly: 1499 },
    cta: "Go Pro",
    to: ROUTES.register,
    highlight: true,
    points: [
      "Everything in Free Account",
      "All passages for every exam",
      "Detailed mistake analysis",
      "Progress charts & trends",
      "Priority support",
    ],
  },
] as const;

const comparison: {
  feature: string;
  guest: boolean;
  free: boolean;
  pro: boolean;
}[] = [
  { feature: "Browse examinations", guest: true, free: true, pro: true },
  { feature: "View exam specifications", guest: true, free: true, pro: true },
  { feature: "Demo passages", guest: true, free: true, pro: true },
  {
    feature: "Protected practice passages",
    guest: false,
    free: true,
    pro: true,
  },
  { feature: "Attempt history", guest: false, free: true, pro: true },
  {
    feature: "All passages for every exam",
    guest: false,
    free: false,
    pro: true,
  },
  {
    feature: "Detailed mistake analysis",
    guest: false,
    free: false,
    pro: true,
  },
  { feature: "Progress charts", guest: false, free: false, pro: true },
  { feature: "Priority support", guest: false, free: false, pro: true },
];

const faqs = [
  {
    q: "Do I need to pay to try Akshar AI?",
    a: "No. You can browse exams and take guest-enabled demo passages without an account, and creating a free account costs nothing.",
  },
  {
    q: "Can I switch between monthly and yearly billing?",
    a: "Yes. You can change your billing period at any time from your account settings.",
  },
  {
    q: "Are the results official scores?",
    a: "No. Results are practice estimates based on each exam's configured rules and are not official scores.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Paid plans can be cancelled at any time and remain active until the end of the billing period.",
  },
];

function formatPrice(amount: number) {
  return amount === 0 ? "₹0" : `₹${amount.toLocaleString("en-IN")}`;
}

export function PricingPage() {
  const [billing, setBilling] = useState<Billing>("yearly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const yearlySaving = Math.round(
    (1 - plans[2].price.yearly / (plans[2].price.monthly * 12)) * 100,
  );

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[#071b3d] text-white">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_80%,rgba(37,99,235,0.35),transparent_45%),radial-gradient(ellipse_at_85%_30%,rgba(14,116,204,0.25),transparent_40%)]" />
        <div className="mx-auto max-w-4xl px-5 pb-20 pt-14 text-center sm:px-6 sm:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-300/25 bg-white/10 px-3.5 py-2 text-xs font-extrabold tracking-wide text-indigo-100">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            SIMPLE, TRANSPARENT PRICING
          </span>
          <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">
            Pick the plan that fits your{" "}
            <span className="bg-gradient-to-r from-sky-300 to-cyan-200 bg-clip-text text-transparent">
              preparation
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-indigo-100/80 sm:text-base">
            Start free as a guest. Upgrade only when you want every passage and
            deeper analysis.
          </p>

          {/* Billing toggle */}
          <div className="mt-8 inline-flex items-center rounded-full border border-white/15 bg-white/10 p-1">
            {(["monthly", "yearly"] as Billing[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBilling(b)}
                aria-pressed={billing === b}
                className={`rounded-full px-5 py-2 text-xs font-extrabold capitalize transition ${
                  billing === b
                    ? "bg-white text-indigo-700 shadow"
                    : "text-indigo-100 hover:text-white"
                }`}
              >
                {b}
                {b === "yearly" && (
                  <span className="ml-2 rounded-full bg-emerald-100 px-1.5 py-0.5 text-xs font-black text-emerald-700">
                    Save {yearlySaving}%
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Plans */}
      <section className="relative z-10 -mt-10 px-5 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
          {plans.map((plan) => {
            const Icon = plan.icon;
            const amount = plan.price[billing];

            return (
              <article
                key={plan.id}
                className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl ${
                  plan.highlight
                    ? "border-indigo-500 shadow-lg shadow-indigo-600/10 ring-2 ring-indigo-500/20"
                    : "border-slate-200"
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-indigo-600 px-3 py-1 text-xs font-black uppercase tracking-wider text-white">
                    Most popular
                  </span>
                )}

                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      plan.highlight
                        ? "bg-indigo-600 text-white"
                        : "bg-indigo-50 text-indigo-600"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-black text-slate-950">
                      {plan.name}
                    </h2>
                    <p className="text-xs text-slate-500">{plan.tagline}</p>
                  </div>
                </div>

                <p className="mt-6 flex items-end gap-1">
                  <span className="text-4xl font-black tracking-tight text-slate-950">
                    {formatPrice(amount)}
                  </span>
                  {amount > 0 && (
                    <span className="pb-1 text-xs font-semibold text-slate-500">
                      / {billing === "monthly" ? "month" : "year"}
                    </span>
                  )}
                </p>
                {amount > 0 && billing === "yearly" && (
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    ≈ ₹{Math.round(amount / 12)} per month
                  </p>
                )}

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.points.map((p) => (
                    <li
                      key={p}
                      className="flex items-start gap-2.5 text-xs font-semibold text-slate-700"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      {p}
                    </li>
                  ))}
                </ul>

                <Link
                  to={plan.to}
                  className={`group mt-7 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition ${
                    plan.highlight
                      ? "bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/25 hover:shadow-lg"
                      : "border border-slate-300 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  }`}
                >
                  {plan.cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Comparison */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-6 lg:px-8">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-600">
            COMPARE PLANS
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            What's included
          </h2>

          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-[1.6fr_1fr_1fr_1fr] bg-indigo-50 px-4 py-3 text-xs font-extrabold text-slate-700">
              <span>Feature</span>
              <span className="text-center">Guest</span>
              <span className="text-center">Free</span>
              <span className="text-center text-indigo-700">Pro</span>
            </div>
            {comparison.map((row) => (
              <div
                key={row.feature}
                className="grid grid-cols-[1.6fr_1fr_1fr_1fr] items-center border-t border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-indigo-50/40"
              >
                <span>{row.feature}</span>
                {[row.guest, row.free, row.pro].map((v, i) => (
                  <span key={i} className="flex justify-center">
                    {v ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Minus className="h-4 w-4 text-slate-300" />
                    )}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="bg-white py-14">
        <div className="mx-auto grid max-w-5xl gap-4 px-5 sm:grid-cols-3 sm:px-6 lg:px-8">
          {[
            {
              icon: ShieldCheck,
              t: "Exam-focused",
              d: "Rules and passages follow each exam's published pattern.",
            },
            {
              icon: GraduationCap,
              t: "Built for aspirants",
              d: "Designed for SSC, MPSC, RSSB and other government typing tests.",
            },
            {
              icon: Zap,
              t: "Start instantly",
              d: "No card needed to try demos or create a free account.",
            },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-2xl border border-slate-200 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-black text-slate-950">{t}</h3>
              <p className="mt-1 text-xs leading-6 text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <h2 className="text-center text-2xl font-black tracking-tight text-slate-950">
            Pricing questions
          </h2>
          <div className="mt-6 space-y-2">
            {faqs.map((f, i) => {
              const open = openFaq === i;
              return (
                <div
                  key={f.q}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-indigo-50/50"
                  >
                    <span className="text-xs font-bold text-slate-800">
                      {f.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-indigo-600 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open && (
                    <p className="border-t border-slate-100 px-4 py-3 text-xs leading-6 text-slate-600">
                      {f.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
