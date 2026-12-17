import { ArrowDown, ArrowUp, Minus, type LucideIcon } from "lucide-react";

export const muted = "text-[rgb(var(--lb-muted))]";

export const num = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function DeltaArrow({
  value,
  suffix = "",
  invert = false,
}: {
  value: number | null | undefined;
  suffix?: string;
  invert?: boolean; // true when a lower number is better
}) {
  // First attempt: nothing to compare with.
  if (value == null) return null;
  const good = invert ? value < 0 : value > 0;
  const color =
    value === 0 ? "text-slate-400" : good ? "text-emerald-600" : "text-rose-600";
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${color}`}>
      <Icon className="h-2.5 w-2.5" />
      {value > 0 ? "+" : ""}
      {num(value)}
      {suffix}
    </span>
  );
}

export function MetricBox({
  label, value, sub, delta, suffix, invert, icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  suffix?: string;
  invert?: boolean;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-soft))] p-3.5">
      <div className={`flex items-center justify-between text-[11px] font-medium ${muted}`}>
        {label}
        <Icon className="h-3.5 w-3.5 opacity-70" />
      </div>
      <div className="mt-1 text-lg font-extrabold tabular-nums">{value}</div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <span className={`text-[10px] ${muted}`}>{sub}</span>
        <DeltaArrow value={delta} suffix={suffix} invert={invert} />
      </div>
    </div>
  );
}
