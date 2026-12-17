// SpeedProgressionChart.tsx
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import type { ChartOptions } from "chart.js";
import { Line } from "react-chartjs-2";
import type { SpeedProgressionPoint } from "../types/typingResults.types";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
);

interface SpeedProgressionChartProps {
  points: SpeedProgressionPoint[];
  heightClass?: string;
}

export function SpeedProgressionChart({
  points,
  heightClass = "h-52",
}: SpeedProgressionChartProps) {
  if (points.length === 0) {
    return (
      <div
        className={`${heightClass} flex items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400`}
      >
        Complete a skill test to see your speed progression.
      </div>
    );
  }

  const data = {
    labels: points.map((point) =>
      new Date(point.date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
      }),
    ),
    datasets: [
      {
        label: "Net WPM",
        data: points.map((point) => point.netWpm),
        borderColor: "#4F46E5",
        backgroundColor: "rgba(79, 70, 229, 0.10)",
        borderWidth: 2.5,
        fill: true,
        tension: 0.35,
        pointRadius: 4,
        pointBackgroundColor: "#4F46E5",
        pointBorderColor: "#FFFFFF",
        pointBorderWidth: 1.5,
      },
      {
        label: "Gross WPM",
        data: points.map((point) => point.grossWpm),
        borderColor: "#94A3B8",
        borderDash: [4, 4],
        borderWidth: 1.8,
        tension: 0.35,
        pointRadius: 2.5,
        pointBackgroundColor: "#94A3B8",
      },
      {
        label: "Required",
        data: points.map((point) => point.required),
        borderColor: "#10B981",
        borderDash: [6, 4],
        borderWidth: 1.5,
        pointRadius: 0,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        position: "bottom",
        labels: { boxWidth: 10, usePointStyle: true, color: "#475569" },
      },
      tooltip: {
        backgroundColor: "#0F172A",
        padding: 10,
        cornerRadius: 10,
        callbacks: {
          title: (items) => {
            const point = points[items[0].dataIndex];
            return `${point.exam ?? "Exam"} (${point.date})`;
          },
          afterBody: (items) => {
            const point = points[items[0].dataIndex];
            return [
              `Layout: ${point.layout ?? "—"} • ${point.language.toUpperCase()}`,
              `Status: ${point.verificationStatus}`,
            ];
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: false,
        grid: { color: "#F1F5F9" },
        ticks: { color: "#64748B" },
      },
      x: { grid: { display: false }, ticks: { color: "#64748B" } },
    },
  };

  return (
    <div className={`relative w-full ${heightClass}`}>
      <Line data={data} options={options} />
    </div>
  );
}
