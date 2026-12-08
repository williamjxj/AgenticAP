"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { UploadDropzone } from "@/components/uploads/upload-dropzone";
import { UploadStatusRow } from "@/components/uploads/upload-status-row";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useUploadFiles } from "@/lib/hooks/use-upload-files";
import { ApiError } from "@/lib/api-client";
import type { UploadResponse } from "@/lib/types/upload";

/**
 * Upload page: multipart ingest to `POST /api/v1/uploads` with optional status polling for queued items.
 */
export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [subfolder, setSubfolder] = useState("uploads");
  const [category, setCategory] = useState("");
  const [group, setGroup] = useState("");
  const [forceReprocess, setForceReprocess] = useState(false);
  const [lastResult, setLastResult] = useState<UploadResponse | null>(null);

  const upload = useUploadFiles();

  const queuedTrackers = useMemo(() => {
    if (!lastResult?.data?.uploads) return [];
    return lastResult.data.uploads
      .filter((u) => u.status === "queued" && u.invoice_id)
      .map((u) => ({ id: u.invoice_id as string, label: u.file_name }));
  }, [lastResult]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) {
      toast.error("Choose at least one non-empty file.");
      return;
    }
    if (!category) {
      toast.error("Choose a market and language profile for this batch.");
      return;
    }
    try {
      const res = await upload.mutateAsync({
        files,
        subfolder,
        category: category || undefined,
        group: group || undefined,
        forceReprocess,
      });
      setLastResult(res);
      const { failed, skipped, successful } = res.data;
      toast.success(`Batch received: ${successful} queued, ${failed} failed, ${skipped} skipped.`);
      if (successful > 0) {
        setFiles([]);
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Upload failed";
      toast.error(message);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add sample invoices</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload a customer-approved batch to see extracted fields and review checks in the invoice queue.
        </p>
      </div>

      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="grid gap-2">
          <Label htmlFor="market-profile">Invoice market / language</Label>
          <Select value={category} onValueChange={(value) => value && setCategory(value)}>
            <SelectTrigger id="market-profile"><SelectValue placeholder="Choose a profile" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="canada_en">Canada · English</SelectItem>
              <SelectItem value="china_zh">China · 中文</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Choose one profile for the batch. It labels and filters the invoices; currency and tax still come only from document evidence.</p>
        </div>
        <UploadDropzone files={files} onFilesChange={setFiles} disabled={upload.isPending} />

        <details className="rounded-lg border border-border bg-card px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">Advanced options</summary>
          <Card className="mt-3 border-0 shadow-none">
            <CardHeader className="px-0 pt-1">
              <CardTitle className="text-sm">Batch details</CardTitle>
              <CardDescription>Optional labels and duplicate handling. Defaults work for most pilot batches.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 px-0 pb-0">
            <div className="grid gap-2">
              <Label htmlFor="upload-subfolder">Save under folder</Label>
              <Input
                id="upload-subfolder"
                value={subfolder}
                onChange={(e) => setSubfolder(e.target.value)}
                disabled={upload.isPending}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="upload-group">Batch name</Label>
              <Input
                id="upload-group"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                disabled={upload.isPending}
                placeholder="optional"
                autoComplete="off"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={forceReprocess}
                onChange={(e) => setForceReprocess(e.target.checked)}
                disabled={upload.isPending}
                className="size-4 rounded border border-input"
              />
              Force reprocess (ignore duplicate hash)
            </label>
            </CardContent>
          </Card>
        </details>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={upload.isPending || files.length === 0 || !category}>
            {upload.isPending ? "Uploading…" : "Upload sample batch"}
          </Button>
          <Link href="/invoices" className={cn(buttonVariants({ variant: "outline" }))}>
            View invoice queue
          </Link>
        </div>
      </form>

      {lastResult ? (
        <Card>
          <CardHeader>
            <CardTitle>Batch status</CardTitle>
            <CardDescription>
              {lastResult.data.successful} successful, {lastResult.data.failed} failed, {lastResult.data.skipped}{" "}
              skipped (total {lastResult.data.total})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="list-inside list-disc space-y-1 text-sm">
              {lastResult.data.uploads.map((u, i) => (
                <li key={`${i}-${u.file_name}-${u.status}`}>
                  <span className="font-medium">{u.file_name}</span> — {u.status}
                  {u.error_message ? (
                    <span className="block pl-4 text-xs text-destructive">{u.error_message}</span>
                  ) : null}
                </li>
              ))}
            </ul>
            {queuedTrackers.length > 0 ? (
              <div className="rounded-md border border-border bg-muted/30 p-4">
                <p className="mb-2 text-sm font-medium">Processing status</p>
                <ul className="space-y-2">
                  {queuedTrackers.map((t) => (
                    <UploadStatusRow key={t.id} invoiceId={t.id} fileLabel={t.label} />
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
