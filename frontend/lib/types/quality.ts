export interface QualityFormatRow {
  file_type: string;
  total: number;
  critical_fields_complete_pct: number;
  avg_vendor_confidence: number;
  avg_invoice_number_confidence: number;
  avg_total_amount_confidence: number;
}

export interface QualityMetricsData {
  summary: {
    total_invoices: number;
    field_accuracy: number | null;
    field_accuracy_status: string;
    critical_fields_complete_count: number;
    critical_fields_complete_rate: number;
    review_candidate_count: number;
    review_candidate_rate: number;
    confidence_note: string;
  };
  by_format: QualityFormatRow[];
  missing_fields: {
    vendor_name_missing: number;
    invoice_number_missing: number;
    total_amount_missing: number;
  };
  low_confidence_invoices: {
    count: number;
    percentage: number;
  };
}

export interface QualityMetricsResponse {
  status: string;
  data: QualityMetricsData;
}
