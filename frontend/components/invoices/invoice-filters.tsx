"use client";

import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { InvoiceListQueryInput } from "@/lib/invoices/query-params";

const STATUS_OPTIONS = [
  { value: "__all__", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "queued", label: "Queued" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Failed" },
];

const VALIDATION_OPTIONS = [
  { value: "__all__", label: "All validation" },
  { value: "all_passed", label: "All passed" },
  { value: "has_failed", label: "Has failed" },
  { value: "has_warning", label: "Has warning" },
];

export type InvoiceFiltersValue = Pick<
  InvoiceListQueryInput,
  | "status"
  | "search"
  | "vendor"
  | "min_amount"
  | "max_amount"
  | "validation_status"
  | "category"
  | "date_from"
  | "date_to"
  | "sort_by"
  | "sort_order"
>;

const DEFAULT_FILTERS: InvoiceFiltersValue = {
  status: undefined,
  search: undefined,
  vendor: undefined,
  min_amount: undefined,
  max_amount: undefined,
  validation_status: undefined,
  category: undefined,
  date_from: undefined,
  date_to: undefined,
  sort_by: "created_at",
  sort_order: "desc",
};

export type InvoiceFiltersProps = {
  value: InvoiceFiltersValue;
  onChange: (next: InvoiceFiltersValue) => void;
};

/**
 * Filter panel aligned with Streamlit sidebar (status, search, vendor, amounts, confidence, validation, dates).
 */
export function InvoiceFilters({ value, onChange }: InvoiceFiltersProps) {
  const uid = useId();
  const advancedFilterCount = [
    value.vendor,
    value.min_amount,
    value.max_amount,
    value.validation_status,
    value.date_from,
    value.date_to,
    value.sort_by && value.sort_by !== "created_at" ? value.sort_by : undefined,
    value.sort_order && value.sort_order !== "desc" ? value.sort_order : undefined,
  ].filter(Boolean).length;

  const set = (patch: Partial<InvoiceFiltersValue>) => {
    onChange({ ...value, ...patch });
  };

  const reset = () => {
    onChange({ ...DEFAULT_FILTERS });
  };

  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:w-48">
          <Label htmlFor={`${uid}-status`}>Status</Label>
          <Select
            value={value.status ?? "__all__"}
            onValueChange={(v) =>
              set({ status: v === "__all__" || v == null || v === "" ? undefined : v })
            }
          >
            <SelectTrigger id={`${uid}-status`}>
              <SelectValue>
                {STATUS_OPTIONS.find((o) => o.value === (value.status ?? "__all__"))?.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full space-y-1.5 sm:w-48">
          <Label htmlFor={`${uid}-category`}>Market / language</Label>
          <Select value={value.category ?? "__all__"} onValueChange={(v) => set({ category: v === "__all__" || v == null || v === "" ? undefined : v })}>
            <SelectTrigger id={`${uid}-category`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All categories</SelectItem>
              <SelectItem value="canada_en">Canada · English</SelectItem>
              <SelectItem value="china_zh">China · 中文</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-48 flex-1 space-y-1.5">
          <Label htmlFor={`${uid}-search`}>Search invoices</Label>
          <Input
            id={`${uid}-search`}
            placeholder="File name or vendor"
            value={value.search ?? ""}
            onChange={(e) => set({ search: e.target.value || undefined })}
          />
        </div>

        {advancedFilterCount > 0 || value.status || value.search ? (
          <Button type="button" variant="ghost" size="sm" onClick={reset}>
            Clear filters
          </Button>
        ) : null}
      </div>

      <details className="group mt-2 border-t border-border pt-2">
        <summary className="w-fit cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground">
          More filters{advancedFilterCount > 0 ? ` · ${advancedFilterCount} active` : ""}
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-vendor`}>Vendor</Label>
            <Input id={`${uid}-vendor`} placeholder="Contains" value={value.vendor ?? ""} onChange={(e) => set({ vendor: e.target.value || undefined })} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-min`}>Minimum amount</Label>
            <Input id={`${uid}-min`} type="number" min={0} step="0.01" placeholder="No minimum" value={value.min_amount ?? ""} onChange={(e) => set({ min_amount: e.target.value === "" ? undefined : parseFloat(e.target.value) })} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-max`}>Maximum amount</Label>
            <Input id={`${uid}-max`} type="number" min={0} step="0.01" placeholder="No maximum" value={value.max_amount ?? ""} onChange={(e) => set({ max_amount: e.target.value === "" ? undefined : parseFloat(e.target.value) })} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-val`}>Validation</Label>
            <Select value={value.validation_status ?? "__all__"} onValueChange={(v) => set({ validation_status: v === "__all__" || v == null || v === "" ? undefined : v })}>
              <SelectTrigger id={`${uid}-val`}>
                <SelectValue>
                  {VALIDATION_OPTIONS.find((o) => o.value === (value.validation_status ?? "__all__"))?.label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {VALIDATION_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-from`}>Created after</Label>
            <Input id={`${uid}-from`} type="date" value={value.date_from ?? ""} onChange={(e) => set({ date_from: e.target.value || undefined })} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-to`}>Created before</Label>
            <Input id={`${uid}-to`} type="date" value={value.date_to ?? ""} onChange={(e) => set({ date_to: e.target.value || undefined })} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-sort`}>Sort by</Label>
            <Select value={value.sort_by ?? "created_at"} onValueChange={(v) => set({ sort_by: v ?? undefined })}>
              <SelectTrigger id={`${uid}-sort`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="created_at">Created date</SelectItem>
                <SelectItem value="processed_at">Processed date</SelectItem>
                <SelectItem value="file_name">File name</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-order`}>Order</Label>
            <Select value={value.sort_order ?? "desc"} onValueChange={(v) => set({ sort_order: (v ?? "desc") as "asc" | "desc" })}>
              <SelectTrigger id={`${uid}-order`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Newest first</SelectItem>
                <SelectItem value="asc">Oldest first</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </details>
    </div>
  );
}
