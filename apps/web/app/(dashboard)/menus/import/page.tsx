"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, ScanLine, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { ApiClientError } from "@/lib/api/client";
import { uploadMenuForExtraction } from "@/lib/extraction/api";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/bmp",
  "application/pdf",
]);
const ALLOWED_EXTS = /\.(jpe?g|png|webp|avif|gif|bmp|pdf)$/i;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface SelectedFileItem {
  id: string;
  file: File;
  previewUrl: string | null;
}

export default function MenuImportPage() {
  const router = useRouter();
  const { activeRestaurant } = useActiveRestaurant();
  const [selected, setSelected] = useState<SelectedFileItem[]>([]);
  const [targetMenuName, setTargetMenuName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const canEdit =
    activeRestaurant?.role === "OWNER" || activeRestaurant?.role === "MANAGER";

  const addFiles = useCallback((fileList: FileList | null) => {
    if (!fileList) return;
    setValidationError(null);
    const next: SelectedFileItem[] = [];

    for (const file of Array.from(fileList)) {
      if (!ALLOWED_TYPES.has(file.type) && !ALLOWED_EXTS.test(file.name)) {
        setValidationError(
          `Unsupported file "${file.name}". Allowed: JPEG, PNG, WebP, AVIF, PDF.`,
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setValidationError(
          `File "${file.name}" exceeds the 10 MB limit.`,
        );
        continue;
      }
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;
      next.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl,
      });
    }

    if (next.length > 0) {
      setSelected((prev) => [...prev, ...next]);
    }
  }, []);

  function removeFile(id: string) {
    setSelected((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  async function handleExtract() {
    if (!activeRestaurant || selected.length === 0) return;
    setValidationError(null);
    try {
      setIsUploading(true);
      const job = await uploadMenuForExtraction(
        activeRestaurant.id,
        selected.map((s) => s.file),
        targetMenuName,
      );
      router.push(`/menu-extractions/${job.id}`);
    } catch (err) {
      setValidationError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to upload menu files.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Select a restaurant first</CardTitle>
          <CardDescription>
            Create or choose an active restaurant before importing a menu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding">
            <Button>Onboard restaurant</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!canEdit) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Permission required</CardTitle>
          <CardDescription>
            Only restaurant OWNERs and MANAGERs can run AI menu extraction.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI Menu Import
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload menu photographs (JPEG, PNG, WebP) or a PDF menu for{" "}
            <span className="font-medium text-foreground">
              {activeRestaurant.name}
            </span>
            .
          </p>
        </div>
        <Link href="/menu-extractions">
          <Button variant="outline" size="sm">
            Extraction history
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Menu Details &amp; Files</CardTitle>
          <CardDescription>
            Pages are processed in the order shown below (max 10 MB per file).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="target_menu_name">
              Target Menu Name (optional)
            </Label>
            <Input
              id="target_menu_name"
              placeholder="e.g. Lunch Menu 2026 (or let AI detect from header)"
              value={targetMenuName}
              onChange={(e) => setTargetMenuName(e.target.value)}
            />
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            }`}
          >
            <Upload className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              Drag and drop menu images or PDF here
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, WebP, or PDF &middot; Up to 10 MB per file
            </p>
            <label className="mt-4 cursor-pointer">
              <span className="inline-flex h-9 items-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent">
                Browse files
              </span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.avif,.gif,.bmp,.pdf,image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,application/pdf"
                className="sr-only"
                onChange={(e) => addFiles(e.target.files)}
              />
            </label>
          </div>

          {validationError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {validationError}
            </div>
          )}

          {selected.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Selected files ({selected.length})
              </p>
              <div className="divide-y rounded-md border">
                {selected.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Badge variant="outline">#{idx + 1}</Badge>
                      {item.previewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="h-10 w-10 rounded object-cover border"
                        />
                      ) : item.file.type === "application/pdf" ? (
                        <FileText className="h-8 w-8 text-primary" />
                      ) : (
                        <ImageIcon className="h-8 w-8 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {item.file.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {(item.file.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove ${item.file.name}`}
                      onClick={() => removeFile(item.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              onClick={() => void handleExtract()}
              disabled={selected.length === 0 || isUploading}
            >
              <ScanLine className="h-4 w-4" />
              {isUploading ? "Uploading..." : "Extract Menu with AI"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
