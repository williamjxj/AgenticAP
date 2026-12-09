"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetchJson } from "@/lib/api-client";

export interface TimeSeriesPoint {
  date: string;
  count: number;
}

export function useTimeSeries(aggregation: "daily" | "weekly" | "monthly" = "daily") {
  return useQuery({
    queryKey: ["analytics", "time-series", aggregation],
    queryFn: () =>
      apiFetchJson<TimeSeriesPoint[]>(`/invoices/analytics/time-series?aggregation=${aggregation}`),
    staleTime: 60_000,
  });
}
