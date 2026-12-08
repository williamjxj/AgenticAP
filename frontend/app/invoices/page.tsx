"use client";

import { useMemo, useState } from "react";

import { InvoiceFilters, type InvoiceFiltersValue } from "@/components/invoices/invoice-filters";
import { InvoiceListMetrics } from "@/components/invoices/invoice-list-metrics";
import { InvoiceTable } from "@/components/invoices/invoice-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { buildApiUrl } from "@/lib/api-client";
import { useInvoices } from "@/lib/hooks/use-invoices";
import { useStatusDistribution } from "@/lib/hooks/use-status-distribution";
import { invoiceExportCsvQueryString } from "@/lib/invoices/query-params";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

/**
 * Invoice list with filters, metrics, TanStack table, and CSV export query parity.
 */
export default function InvoicesPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<InvoiceFiltersValue>({
    sort_by: "created_at",
    sort_order: "desc",
  });

  const listParams = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ...filters,
    }),
    [page, filters],
  );

  const { data, isPending, isError, error, refetch, isFetching } = useInvoices(listParams);
  const {
    data: statusDist,
    isPending: distLoading,
    isError: distError,
  } = useStatusDistribution();

  const applyFilters = (next: InvoiceFiltersValue) => {
    setFilters(next);
    setPage(1);
  };

  const csvSuffix = invoiceExportCsvQueryString(filters);
  const csvHref = buildApiUrl(`/invoices/export/csv${csvSuffix}`);

  const pagination = data?.pagination;
  const totalPages = pagination?.total_pages ?? 1;
  const rows = data?.data ?? [];

  if (isError) {
    return (
      <div className="space-y-2 rounded-lg border border-destructive/50 bg-destructive/5 p-4">
        <p className="text-sm font-medium text-destructive">Could not load invoices</p>
        <p className="text-xs text-muted-foreground">{error.message}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoice queue</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Extract key fields, check the totals, and focus your team on documents that need a closer look.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/upload" className={cn(buttonVariants({ variant: "default", size: "sm" }))}>
            Add documents
          </a>
          <a href={csvHref} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Export list
          </a>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void refetch()}
            disabled={isPending}
          >
            Refresh
          </Button>
        </div>
      </div>

      <InvoiceFilters value={filters} onChange={applyFilters} />

      {distError ? (
        <p className="text-xs text-muted-foreground">Could not load global status summary.</p>
      ) : (
        <InvoiceListMetrics
          pagination={pagination}
          statusDistribution={statusDist}
          isLoading={isPending || distLoading}
        />
      )}

      {rows.length === 0 && !isPending && !isFetching ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <h2 className="text-base font-semibold">No invoices in this view</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Add a sample batch to review extracted fields and see where manual checks are needed.
          </p>
          <a
            href="/upload"
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "mt-4")}
          >
            Add sample invoices
          </a>
        </div>
      ) : (
        <InvoiceTable
          data={rows}
          page={page}
          totalPages={Math.max(1, totalPages)}
          onPageChange={setPage}
          isLoading={isPending || isFetching}
        />
      )}
    </div>
  );
}
