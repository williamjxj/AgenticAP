"use client";

import { AlertCircle, CheckCircle2, Clock3, Target } from "lucide-react";

import { FormatCompletenessChart, MissingFieldsChart } from "@/components/analytics/metric-charts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQualityMetrics } from "@/lib/hooks/use-quality-metrics";

export default function QualityPage() {
  const { data, isPending, isError, error, refetch } = useQualityMetrics();
  const metrics = data?.data;
  const summary = metrics?.summary;

  if (isError) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Pilot results</h1>
        <p className="text-sm text-destructive">Could not load live metrics: {error.message}</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pilot measurement</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Pilot results</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Use a customer-approved sample batch to report extraction quality, reviewer effort, and hands-on time saved. Live data below describes processing completeness only.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric title="Documents processed" value={isPending ? "…" : String(summary?.total_invoices ?? 0)} note="Current workspace records" icon={Target} />
        <Metric title="Critical fields complete" value={summary ? `${(summary.critical_fields_complete_rate * 100).toFixed(1)}%` : "—"} note={`${summary?.critical_fields_complete_count ?? 0} invoices have key fields`} icon={CheckCircle2} />
        <Metric title="Review candidates" value={summary ? `${summary.review_candidate_count} (${(summary.review_candidate_rate * 100).toFixed(1)}%)` : "—"} note="System flags; not observed manual review rate" icon={AlertCircle} />
        <Metric title="Hands-on time saved" value="Not measured" note="Requires timed baseline and pilot review" icon={Clock3} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Core field completeness by format</CardTitle>
            <p className="text-xs text-muted-foreground">Share of documents with vendor, invoice number, and total amount present.</p>
          </CardHeader>
          <CardContent>
            {isPending ? <p className="text-sm text-muted-foreground">Loading metrics…</p> : null}
            {!isPending && metrics?.by_format.length ? <FormatCompletenessChart data={metrics.by_format} /> : null}
            {!isPending && !metrics?.by_format.length ? <p className="text-sm text-muted-foreground">No format metrics yet.</p> : null}
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Missing core fields</CardTitle>
            <p className="text-xs text-muted-foreground">Documents missing each value</p>
          </CardHeader>
          <CardContent>
            {isPending || !summary || !metrics ? <p className="text-sm text-muted-foreground">Loading metrics…</p> : (
              <MissingFieldsChart
                total={summary.total_invoices}
                fields={[
                  { label: "Vendor", count: metrics.missing_fields.vendor_name_missing },
                  { label: "Invoice number", count: metrics.missing_fields.invoice_number_missing },
                  { label: "Total amount", count: metrics.missing_fields.total_amount_missing },
                ]}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader><CardTitle>What the pilot will report</CardTitle></CardHeader>
          <CardContent>
            <ol className="space-y-3 text-sm">
              <li><b>1. Field accuracy</b><p className="text-muted-foreground">Compare extracted fields to reviewer-confirmed labels.</p></li>
              <li><b>2. Manual review rate</b><p className="text-muted-foreground">Record which documents needed correction or investigation.</p></li>
              <li><b>3. Time saved</b><p className="text-muted-foreground">Time the same task before and during the pilot.</p></li>
            </ol>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardHeader><CardTitle>How to read these signals</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Completeness shows whether a value was captured; it does not prove that the value is correct.</p>
            <p>Confidence scores are not calibrated accuracy. A reviewer-confirmed reference set is needed before accuracy can be reported.</p>
            <p>Review-candidate rate is a system flag, not the observed share of documents a person reviewed.</p>
          </CardContent>
        </Card>
      </div>

      <p className="rounded-lg border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
        {summary?.confidence_note ?? "Accuracy is not reported until a reviewer-confirmed reference set is available."} This workspace has no time baseline, so savings are not estimated.
      </p>
    </div>
  );
}

function Metric({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: typeof Target }) {
  return (
    <Card className="shadow-none">
      <CardContent className="flex items-start justify-between gap-3 pt-4">
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="mt-2 text-xl font-semibold">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
        <Icon className="mt-1 size-4 text-muted-foreground" />
      </CardContent>
    </Card>
  );
}
