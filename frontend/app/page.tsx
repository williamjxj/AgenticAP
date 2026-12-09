"use client";

import Link from "next/link";
import { ArrowRight, Bot, ChartNoAxesCombined, FileSearch, Files, ScanText, Upload } from "lucide-react";

import { InvoiceVolumeChart, StatusDonut } from "@/components/analytics/metric-charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { InvoiceTable } from "@/components/invoices/invoice-table";
import { useInvoices } from "@/lib/hooks/use-invoices";
import { useStatusDistribution } from "@/lib/hooks/use-status-distribution";
import { useQualityMetrics } from "@/lib/hooks/use-quality-metrics";
import { useTimeSeries } from "@/lib/hooks/use-time-series";
import { cn } from "@/lib/utils";

const shortcuts = [
  { href: "/upload", title: "Add documents", detail: "Upload a sample batch", icon: Upload },
  { href: "/invoices", title: "Review queue", detail: "Filter and inspect invoices", icon: Files },
  { href: "/chatbot", title: "Ask invoices", detail: "Query processed records", icon: Bot },
  { href: "/ocr-compare", title: "OCR tools", detail: "Run extraction on a file", icon: ScanText },
  { href: "/quality", title: "Pilot metrics", detail: "Completeness and review signals", icon: ChartNoAxesCombined },
];

export default function HomePage() {
  const invoices = useInvoices({ page: 1, page_size: 6, sort_by: "created_at", sort_order: "desc" });
  const distribution = useStatusDistribution();
  const timeSeries = useTimeSeries();
  const quality = useQualityMetrics();
  const total = quality.data?.data.summary.total_invoices ?? invoices.data?.pagination.total_items ?? 0;
  const reviewCandidates = quality.data?.data.summary.review_candidate_count;
  const completeRate = quality.data?.data.summary.critical_fields_complete_rate;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">AP review workspace</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Invoice overview</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Process a real sample batch, check extracted fields, and organize exceptions for human review.</p>
        </div>
        <Link href="/upload" className={cn(buttonVariants({ size: "sm" }))}><Upload className="mr-2 size-4" />Add documents</Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Invoices in workspace" value={quality.isPending ? "…" : total.toLocaleString()} note="Processed and uploaded records" icon={Files} />
        <SummaryCard label="Review candidates" value={reviewCandidates == null ? "—" : reviewCandidates.toLocaleString()} note="Flagged by extraction checks" icon={FileSearch} />
        <SummaryCard label="Critical fields complete" value={completeRate == null ? "—" : `${Math.round(completeRate * 100)}%`} note="Completeness is not field accuracy" icon={ScanText} />
        <SummaryCard label="Verified accuracy" value="Not measured" note="Requires reviewer-confirmed labels" icon={ArrowRight} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="shadow-none">
          <CardHeader><CardTitle>Invoice volume</CardTitle><p className="text-xs text-muted-foreground">Daily documents added to the workspace</p></CardHeader>
          <CardContent>
            {timeSeries.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Loading volume…</p> : null}
            {timeSeries.isError ? <p className="py-10 text-center text-sm text-destructive">Could not load invoice volume.</p> : null}
            {!timeSeries.isPending && !timeSeries.isError ? <InvoiceVolumeChart data={timeSeries.data ?? []} /> : null}
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader><CardTitle>Processing status</CardTitle><p className="text-xs text-muted-foreground">Live count by workflow state</p></CardHeader>
          <CardContent className="space-y-4">
            {distribution.isError ? <p className="text-sm text-destructive">Could not load status counts.</p> : null}
            {distribution.isPending ? <p className="py-10 text-center text-sm text-muted-foreground">Loading status…</p> : null}
            {!distribution.isPending && !distribution.isError ? <StatusDonut data={distribution.data ?? {}} /> : null}
            <Link href="/quality" className="inline-flex items-center text-sm text-primary hover:underline">Open pilot results <ArrowRight className="ml-1 size-3.5" /></Link>
          </CardContent>
        </Card>

        <Card className="shadow-none xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div><CardTitle>Recent invoices</CardTitle><p className="mt-1 text-xs text-muted-foreground">Latest records added to this workspace</p></div>
            <Link href="/invoices" className="text-sm text-primary hover:underline">View queue <ArrowRight className="ml-1 inline size-3.5" /></Link>
          </CardHeader>
          <CardContent>
            {invoices.isError ? <p className="rounded-md bg-destructive/5 p-3 text-sm text-destructive">Could not load invoices: {invoices.error.message}</p> : null}
            {invoices.isPending ? <div className="py-10 text-center text-sm text-muted-foreground">Loading recent invoices…</div> : null}
            {!invoices.isPending && invoices.data?.data.length ? <InvoiceTable data={invoices.data.data} page={1} totalPages={1} onPageChange={() => undefined} isLoading={false} /> : null}
            {!invoices.isPending && !invoices.isError && !invoices.data?.data.length ? <div className="rounded-lg border border-dashed p-8 text-center"><p className="font-medium">No invoices yet</p><p className="mt-1 text-sm text-muted-foreground">Upload a sample batch to see extraction and review status here.</p><Link href="/upload" className={cn(buttonVariants({ size: "sm", variant: "outline" }), "mt-4")}>Upload sample invoices</Link></div> : null}
          </CardContent>
        </Card>

      </div>

      <section>
        <h2 className="mb-3 text-base font-semibold">Workspace tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {shortcuts.map(({ href, title, detail, icon: Icon }) => <Link key={href} href={href} className="group rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/30"><Icon className="size-4 text-muted-foreground" /><div className="mt-3 flex items-center justify-between"><span className="text-sm font-medium">{title}</span><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></div><p className="mt-1 text-xs text-muted-foreground">{detail}</p></Link>)}
        </div>
      </section>
    </div>
  );
}

function SummaryCard({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof Files }) {
  return <Card className="shadow-none"><CardContent className="flex items-start justify-between gap-3 pt-4"><div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div><span className="rounded-lg bg-muted p-2"><Icon className="size-4 text-muted-foreground" /></span></CardContent></Card>;
}
