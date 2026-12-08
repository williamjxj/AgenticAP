"use client";

import { AlertCircle, CheckCircle2, Clock3, Target } from "lucide-react";
import { useQualityMetrics } from "@/lib/hooks/use-quality-metrics";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function QualityPage() {
  const { data, isPending, isError, error, refetch } = useQualityMetrics();
  const metrics = data?.data;
  const summary = metrics?.summary;
  const formatName = (value: string) => value?.toUpperCase() || "Unknown";

  if (isError) return <div className="space-y-3"><h1 className="text-2xl font-semibold">Pilot results</h1><p className="text-sm text-destructive">Could not load live metrics: {error.message}</p><Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button></div>;

  return (
    <div className="space-y-6">
      <div><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pilot measurement</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Pilot results</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Use a customer-approved sample batch to report extraction quality, reviewer effort, and hands-on time saved. Live data below describes processing completeness only.</p></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric title="Documents processed" value={isPending ? "…" : String(summary?.total_invoices ?? 0)} note="Current workspace records" icon={Target} />
        <Metric title="Critical fields complete" value={summary ? `${(summary.critical_fields_complete_rate * 100).toFixed(1)}%` : "—"} note={`${summary?.critical_fields_complete_count ?? 0} invoices have required fields`} icon={CheckCircle2} />
        <Metric title="Review candidates" value={summary ? `${summary.review_candidate_count} (${(summary.review_candidate_rate * 100).toFixed(1)}%)` : "—"} note="System flags; not observed manual review rate" icon={AlertCircle} />
        <Metric title="Hands-on time saved" value="Not measured" note="Requires timed baseline and pilot review" icon={Clock3} />
      </div>
      <Card className="shadow-none"><CardHeader><CardTitle>Extraction quality by file type</CardTitle><p className="text-xs text-muted-foreground">Completeness and confidence help prioritize checks; neither is verified accuracy.</p></CardHeader><CardContent>
        {isPending ? <p className="text-sm text-muted-foreground">Loading metrics…</p> : metrics?.by_format.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="pb-3 font-medium">Format</th><th className="pb-3 font-medium">Documents</th><th className="pb-3 font-medium">Critical fields complete</th><th className="pb-3 font-medium">Vendor confidence</th><th className="pb-3 font-medium">Total confidence</th></tr></thead><tbody>{metrics.by_format.map((row) => <tr key={row.file_type} className="border-b last:border-0"><td className="py-3 font-medium">{formatName(row.file_type)}</td><td className="py-3 tabular-nums">{row.total}</td><td className="py-3 tabular-nums">{(row.critical_fields_complete_pct * 100).toFixed(1)}%</td><td className="py-3 tabular-nums">{row.avg_vendor_confidence.toFixed(2)}</td><td className="py-3 tabular-nums">{row.avg_total_amount_confidence.toFixed(2)}</td></tr>)}</tbody></table></div> : <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No processed documents yet. Upload a real sample batch to populate these metrics.</p>}
      </CardContent></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-none"><CardHeader><CardTitle>Missing critical fields</CardTitle></CardHeader><CardContent className="grid grid-cols-3 gap-3">{[["Vendor", metrics?.missing_fields.vendor_name_missing], ["Invoice number", metrics?.missing_fields.invoice_number_missing], ["Total amount", metrics?.missing_fields.total_amount_missing]].map(([label, count]) => <div key={String(label)} className="rounded-lg bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-semibold">{isPending ? "…" : count ?? 0}</p></div>)}</CardContent></Card>
        <Card className="shadow-none"><CardHeader><CardTitle>What the pilot will report</CardTitle></CardHeader><CardContent><ol className="space-y-3 text-sm"><li><b>1. Field accuracy</b><p className="text-muted-foreground">Compare extracted fields to reviewer-confirmed labels.</p></li><li><b>2. Manual review rate</b><p className="text-muted-foreground">Record which documents needed correction or investigation.</p></li><li><b>3. Time saved</b><p className="text-muted-foreground">Time the same task before and during the pilot.</p></li></ol></CardContent></Card>
      </div>
      <p className="rounded-lg border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">{summary?.confidence_note ?? "Accuracy is not reported until a reviewer-confirmed reference set is available."} Review-candidate rate is a system flag, not a measured manual review rate. This workspace has no time baseline, so savings are not estimated.</p>
    </div>
  );
}

function Metric({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: typeof Target }) {
  return <Card className="shadow-none"><CardContent className="flex items-start justify-between gap-3 pt-4"><div><p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 text-xl font-semibold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div><Icon className="mt-1 size-4 text-muted-foreground" /></CardContent></Card>;
}
