"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetchJson } from "@/lib/api-client";
import type { QualityMetricsResponse } from "@/lib/types/quality";

export function useQualityMetrics() {
  return useQuery({
    queryKey: ["quality", "metrics"],
    queryFn: () => apiFetchJson<QualityMetricsResponse>("/quality/metrics"),
    staleTime: 60_000,
  });
}
