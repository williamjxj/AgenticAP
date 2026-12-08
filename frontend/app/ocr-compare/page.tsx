"use client";

import { useState } from "react";
import { LoaderCircle, ScanText } from "lucide-react";
import { apiFetchJson } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";

type Provider = { provider_id: string; name: string; is_enabled: boolean; is_default: boolean; status: string; supported_formats: string[] };
type ApiResponse<T> = { status: string; data: T };
type OcrResult = { result_id: string; input_id: string; provider_id: string; extracted_text: string; extracted_fields: Record<string, unknown>; status: string; error_message?: string | null; duration_ms: number; created_at: string };
type OcrComparison = { comparison_id: string; summary?: string | null; provider_a_result?: OcrResult | null; provider_b_result?: OcrResult | null };

export default function OcrComparePage() {
  const [inputId, setInputId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [providerB, setProviderB] = useState("");
  const [mode, setMode] = useState<"run" | "compare">("run");
  const [result, setResult] = useState<OcrResult | null>(null);
  const [comparison, setComparison] = useState<OcrComparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providers = useQuery({ queryKey: ["ocr", "providers"], queryFn: () => apiFetchJson<ApiResponse<Provider[]>>("/ocr/providers") });
  const available = (providers.data?.data ?? []).filter((item) => item.is_enabled && item.status.toLowerCase() === "available");

  async function run() {
    if (!inputId.trim() || !providerId || (mode === "compare" && !providerB)) return;
    setBusy(true); setError(null); setResult(null); setComparison(null);
    try {
      if (mode === "run") {
        const response = await apiFetchJson<ApiResponse<OcrResult>>("/ocr/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input_id: inputId.trim(), provider_id: providerId }) });
        setResult(response.data);
      } else {
        const response = await apiFetchJson<ApiResponse<OcrComparison>>("/ocr/compare", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input_id: inputId.trim(), provider_a_id: providerId, provider_b_id: providerB }) });
        setComparison(response.data);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "OCR request failed."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <div><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Document extraction</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">OCR tools</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Run OCR against a file stored under the project’s <code className="rounded bg-muted px-1">data/</code> directory and inspect the result.</p></div>
    <Card className="shadow-none"><CardHeader><CardTitle className="flex items-center gap-2"><ScanText className="size-4" />Run OCR</CardTitle><p className="text-xs text-muted-foreground">Enter a path relative to data/, for example <code>samples/invoice.png</code>.</p></CardHeader><CardContent className="space-y-4">
      <div className="flex w-fit rounded-lg border p-1"><button onClick={() => setMode("run")} className={`rounded-md px-3 py-1.5 text-sm ${mode === "run" ? "bg-muted font-medium" : "text-muted-foreground"}`}>Single provider</button><button onClick={() => setMode("compare")} disabled={available.length < 2} title={available.length < 2 ? "Configure a second available OCR provider to compare." : undefined} className={`rounded-md px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${mode === "compare" ? "bg-muted font-medium" : "text-muted-foreground"}`}>Compare providers</button></div>
      <div className="grid gap-4 md:grid-cols-2"><label className="space-y-1.5 text-sm font-medium">Input file path<Input value={inputId} onChange={(event) => setInputId(event.target.value)} placeholder="samples/invoice.png" /></label><label className="space-y-1.5 text-sm font-medium">OCR provider<select value={providerId} onChange={(event) => setProviderId(event.target.value)} className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Select a provider</option>{available.map((provider) => <option key={provider.provider_id} value={provider.provider_id}>{provider.name}{provider.is_default ? " · default" : ""}</option>)}</select></label>
      {mode === "compare" ? <label className="space-y-1.5 text-sm font-medium">Second provider<select value={providerB} onChange={(event) => setProviderB(event.target.value)} className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">Select another provider</option>{available.filter((provider) => provider.provider_id !== providerId).map((provider) => <option key={provider.provider_id} value={provider.provider_id}>{provider.name}</option>)}</select></label> : null}</div>
      {providers.isPending ? <p className="text-xs text-muted-foreground">Loading available providers…</p> : null}{providers.isError ? <p className="text-xs text-destructive">Could not load OCR providers. Refresh the page or check the API.</p> : null}
      {mode === "compare" && available.length < 2 ? <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">Only {available.length} OCR provider is currently available. Configure a second provider in the API before comparing outputs.</p> : null}
      {!providers.isPending && available.length === 0 ? <p className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">No enabled OCR provider is currently available. Check the API OCR configuration.</p> : null}
      <Button onClick={() => void run()} disabled={busy || !inputId.trim() || !providerId || (mode === "compare" && (!providerB || available.length < 2))}>{busy ? <><LoaderCircle className="mr-2 size-4 animate-spin" />Processing…</> : mode === "run" ? "Run OCR" : "Compare OCR"}</Button>
      {error ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p> : null}
    </CardContent></Card>
    {result ? <ResultCard title={`${result.provider_id} result`} result={result} /> : null}
    {comparison ? <div className="space-y-3"><Card className="shadow-none"><CardHeader><CardTitle>Comparison summary</CardTitle></CardHeader><CardContent className="text-sm">{comparison.summary || "No summary was returned."}</CardContent></Card><div className="grid gap-4 lg:grid-cols-2">{comparison.provider_a_result ? <ResultCard title={comparison.provider_a_result.provider_id} result={comparison.provider_a_result} /> : null}{comparison.provider_b_result ? <ResultCard title={comparison.provider_b_result.provider_id} result={comparison.provider_b_result} /> : null}</div></div> : null}
  </div>;
}

function ResultCard({ title, result }: { title: string; result: OcrResult }) {
  return <Card className="shadow-none"><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>{title}</CardTitle><span className="rounded-full bg-muted px-2 py-1 text-xs">{result.status} · {result.duration_ms} ms</span></div><p className="text-xs text-muted-foreground">{result.input_id}</p></CardHeader><CardContent className="grid gap-4 lg:grid-cols-2"><div><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extracted fields</h3><pre className="max-h-80 overflow-auto rounded-lg bg-muted/50 p-3 text-xs leading-5">{JSON.stringify(result.extracted_fields, null, 2)}</pre>{result.error_message ? <p className="mt-2 text-sm text-destructive">{result.error_message}</p> : null}</div><div><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recognized text</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs leading-5">{result.extracted_text || "No text extracted."}</pre></div></CardContent></Card>;
}
