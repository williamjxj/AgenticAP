import type { QualityFormatRow } from "@/lib/types/quality";
import type { TimeSeriesPoint } from "@/lib/hooks/use-time-series";

const STATUS_COLORS: Record<string, string> = {
  completed: "#10b981",
  failed: "#ef4444",
  processing: "#f59e0b",
  pending: "#94a3b8",
  queued: "#3b82f6",
};

export function StatusDonut({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).filter(([, value]) => value > 0);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  let cursor = 0;
  const gradient = entries.map(([status, value]) => {
    const start = cursor;
    cursor += (value / Math.max(total, 1)) * 100;
    return `${STATUS_COLORS[status] ?? "#64748b"} ${start}% ${cursor}%`;
  }).join(", ");

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div
        aria-label={`${total} invoices by processing status`}
        className="relative size-36 shrink-0 rounded-full"
        role="img"
        style={{ background: total ? `conic-gradient(${gradient})` : "var(--color-muted)" }}
      >
        <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-card">
          <span className="text-2xl font-semibold tabular-nums">{total}</span>
          <span className="text-[11px] text-muted-foreground">documents</span>
        </div>
      </div>
      <ul className="min-w-36 flex-1 space-y-2">
        {entries.length ? entries.map(([status, value]) => (
          <li key={status} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-2 capitalize text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: STATUS_COLORS[status] ?? "#64748b" }} />
              {status.replaceAll("_", " ")}
            </span>
            <span className="font-medium tabular-nums">{value}</span>
          </li>
        )) : <li className="text-sm text-muted-foreground">No status data yet.</li>}
      </ul>
    </div>
  );
}

export function InvoiceVolumeChart({ data }: { data: TimeSeriesPoint[] }) {
  const points = data.slice(-14);
  const max = Math.max(1, ...points.map((point) => point.count));
  const chartHeight = 150;
  const barGap = 10;
  const barWidth = Math.max(12, Math.min(30, (620 - barGap * Math.max(0, points.length - 1)) / Math.max(1, points.length)));
  const chartWidth = Math.max(620, points.length * (barWidth + barGap));
  const left = (chartWidth - points.length * (barWidth + barGap) + barGap) / 2;

  if (!points.length) {
    return <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">No volume data yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <svg aria-label="Invoices created over time" className="h-52 min-w-full" role="img" viewBox={`0 0 ${chartWidth} 210`}>
        {[0, 0.5, 1].map((fraction) => {
          const y = 18 + chartHeight * fraction;
          const label = Math.round(max * (1 - fraction));
          return <g key={fraction}>
            <line x1="38" x2={chartWidth - 8} y1={y} y2={y} stroke="currentColor" strokeOpacity="0.12" />
            <text x="28" y={y + 4} textAnchor="end" className="fill-muted-foreground" fontSize="10">{label}</text>
          </g>;
        })}
        {points.map((point, index) => {
          const x = left + index * (barWidth + barGap);
          const height = Math.max(3, (point.count / max) * chartHeight);
          const date = new Date(`${point.date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
          return <g key={point.date}>
            <rect x={x} y={18 + chartHeight - height} width={barWidth} height={height} rx="5" fill="#6366f1">
              <title>{`${point.date}: ${point.count} documents`}</title>
            </rect>
            <text x={x + barWidth / 2} y="190" textAnchor="middle" className="fill-muted-foreground" fontSize="10">{date}</text>
          </g>;
        })}
      </svg>
      <p className="mt-1 text-xs text-muted-foreground">Documents added per day · most recent 14 days with activity</p>
    </div>
  );
}

export function FormatCompletenessChart({ data }: { data: QualityFormatRow[] }) {
  if (!data.length) return <p className="text-sm text-muted-foreground">No format metrics yet.</p>;
  return (
    <div className="space-y-4">
      {data.map((row) => {
        const percent = Math.max(0, Math.min(100, row.critical_fields_complete_pct * 100));
        return <div key={row.file_type}>
          <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
            <span className="font-medium uppercase">{row.file_type}</span>
            <span className="tabular-nums text-muted-foreground">{percent.toFixed(0)}% · {row.total} docs</span>
          </div>
          <div aria-label={`${row.file_type}: ${percent.toFixed(0)} percent critical fields complete`} className="h-2.5 overflow-hidden rounded-full bg-muted" role="img">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>;
      })}
    </div>
  );
}

export function MissingFieldsChart({
  total,
  fields,
}: {
  total: number;
  fields: { label: string; count: number }[];
}) {
  return (
    <div className="space-y-4">
      {fields.map(({ label, count }) => {
        const percent = total ? Math.min(100, (count / total) * 100) : 0;
        return <div key={label}>
          <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
            <span>{label}</span>
            <span className="tabular-nums text-muted-foreground">{count} missing</span>
          </div>
          <div aria-label={`${count} of ${total} invoices missing ${label.toLowerCase()}`} className="h-2 overflow-hidden rounded-full bg-muted" role="img">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${percent}%` }} />
          </div>
        </div>;
      })}
      <p className="pt-1 text-xs text-muted-foreground">Counts are document completeness signals, not field accuracy.</p>
    </div>
  );
}
