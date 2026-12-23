import type { DietaryLabel, PaginatedResponse } from "@/types/restaurant";

export type ExtractionJobStatus =
  | "UPLOADED"
  | "QUEUED"
  | "PROCESSING"
  | "PARTIALLY_COMPLETED"
  | "NEEDS_REVIEW"
  | "COMPLETED"
  | "FAILED";

export interface ExtractionImageSummary {
  id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  page_order: number;
  source_type: string;
}

export interface ExtractedMenuVariant {
  name: string;
  price: string;
}

export interface ExtractedMenuItem {
  name: string;
  description: string | null;
  price: string | null;
  currency: string | null;
  dietary_label: DietaryLabel;
  variants: ExtractedMenuVariant[];
  page_number: number;
  needs_review: boolean;
  review_flags: string[];
}

export interface ExtractedMenuCategory {
  name: string;
  page_number: number;
  items: ExtractedMenuItem[];
}

export interface ExtractionWarning {
  code: string;
  message: string;
  page_number: number | null;
}

export interface ExtractedMenuDocument {
  menu_name: string | null;
  currency: string | null;
  categories: ExtractedMenuCategory[];
  warnings: ExtractionWarning[];
}

export interface ExtractionResult {
  id: string;
  model_id: string;
  prompt_version: string;
  validated_draft: ExtractedMenuDocument;
  warnings: ExtractionWarning[];
  batch_results: Array<Record<string, unknown>>;
  item_count: number;
  needs_review_count: number;
  created_at: string;
  updated_at: string;
}

export interface ExtractionJob {
  id: string;
  restaurant_id: string;
  created_by_user_id: string;
  approved_menu_id: string | null;
  status: ExtractionJobStatus;
  target_menu_name: string | null;
  page_count: number;
  batch_count: number;
  completed_batches: number;
  retry_count: number;
  model_id: string | null;
  prompt_version: string | null;
  token_usage: Record<string, number>;
  error_code: string | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  images: ExtractionImageSummary[];
  result: ExtractionResult | null;
}

export interface ExtractionCommitResponse {
  job_id: string;
  menu_id: string;
  menu_name: string;
  status: string;
  categories_created: number;
  items_created: number;
  variants_created: number;
}

export type ExtractionJobListResponse = PaginatedResponse<ExtractionJob>;
