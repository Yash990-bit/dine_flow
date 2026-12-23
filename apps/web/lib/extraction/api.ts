import { ApiClientError, apiFetch } from "@/lib/api/client";
import type {
  ExtractedMenuDocument,
  ExtractionCommitResponse,
  ExtractionJob,
  ExtractionJobListResponse,
} from "@/types/extraction";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export function getExtractionFileUrl(
  restaurantId: string,
  jobId: string,
  fileId: string,
): string {
  return `${API_BASE_URL}/restaurants/${restaurantId}/menu-extractions/${jobId}/files/${fileId}`;
}

export async function uploadMenuForExtraction(
  restaurantId: string,
  files: File[],
  targetMenuName?: string,
): Promise<ExtractionJob> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }
  if (targetMenuName?.trim()) {
    formData.append("target_menu_name", targetMenuName.trim());
  }

  const response = await fetch(
    `${API_BASE_URL}/restaurants/${restaurantId}/menu-extractions`,
    {
      method: "POST",
      credentials: "include",
      body: formData,
    },
  );

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!response.ok) {
    const err = (parsed.error ?? {}) as { code?: string; message?: string; details?: unknown };
    throw new ApiClientError(
      response.status,
      err.code ?? "UPLOAD_FAILED",
      err.message ?? "Failed to upload menu files.",
      err.details,
    );
  }
  return parsed as unknown as ExtractionJob;
}

export async function listExtractionJobs(
  restaurantId: string,
  page = 1,
  pageSize = 20,
  signal?: AbortSignal,
): Promise<ExtractionJobListResponse> {
  return apiFetch<ExtractionJobListResponse>(
    `/restaurants/${restaurantId}/menu-extractions?page=${page}&page_size=${pageSize}`,
    { method: "GET", signal },
  );
}

export async function getExtractionJob(
  restaurantId: string,
  jobId: string,
  signal?: AbortSignal,
): Promise<ExtractionJob> {
  return apiFetch<ExtractionJob>(
    `/restaurants/${restaurantId}/menu-extractions/${jobId}`,
    { method: "GET", signal },
  );
}

export async function retryExtractionJob(
  restaurantId: string,
  jobId: string,
): Promise<ExtractionJob> {
  return apiFetch<ExtractionJob>(
    `/restaurants/${restaurantId}/menu-extractions/${jobId}/retry`,
    { method: "POST" },
  );
}

export async function updateExtractionReview(
  restaurantId: string,
  jobId: string,
  draft: ExtractedMenuDocument,
): Promise<ExtractionJob> {
  return apiFetch<ExtractionJob>(
    `/restaurants/${restaurantId}/menu-extractions/${jobId}/review`,
    { method: "PATCH", body: { draft } },
  );
}

export async function commitExtractionToDraftMenu(
  restaurantId: string,
  jobId: string,
  menuName?: string,
): Promise<ExtractionCommitResponse> {
  return apiFetch<ExtractionCommitResponse>(
    `/restaurants/${restaurantId}/menu-extractions/${jobId}/commit`,
    {
      method: "POST",
      body: { menu_name: menuName?.trim() || null },
    },
  );
}
