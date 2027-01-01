"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ImagePlus, Link2, RefreshCw, Trash2 } from "lucide-react";
import { ALLOWED_IMAGE_MIME_TYPES, UPLOAD_LIMITS, type UploadedImageDto } from "@chowk/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import { ApiClientError } from "@/lib/api-client";
import { websiteHref } from "@/lib/shop-helpers";

const ACCEPT_ATTR = ALLOWED_IMAGE_MIME_TYPES.join(",");
const MAX_MB = Math.round(UPLOAD_LIMITS.MAX_IMAGE_BYTES / (1024 * 1024));

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read file"));
      }
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  error?: string;
  previewAlt?: string;
  previewClassName?: string;
  placeholder?: string;
  compact?: boolean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  error,
  previewAlt = "Image preview",
  previewClassName = "aspect-[4/3] w-40",
  placeholder = "https://... or upload an image",
  compact = false,
}: ImageUploadFieldProps) {
  const { authedFetch } = useAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function processFile(file: File) {
    setUploadError(null);
    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])
    ) {
      setUploadError("Only JPEG, PNG, WebP, and GIF images are allowed.");
      return;
    }
    if (file.size > UPLOAD_LIMITS.MAX_IMAGE_BYTES) {
      setUploadError(`Image must be ${MAX_MB} MB or smaller.`);
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await authedFetch<UploadedImageDto>("uploads/images", {
        method: "POST",
        body: JSON.stringify({
          data: dataUrl,
          mimeType: file.type,
          filename: file.name,
        }),
      });
      onChange(res.data.url);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setUploadError(err.message);
      } else {
        setUploadError("Upload failed. Please try again.");
      }
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void processFile(file);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (uploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  const previewSrc = websiteHref(value);
  const displayError = error ?? uploadError ?? undefined;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{showUrlInput ? "Hide URL" : "Use URL instead"}</span>
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="sr-only"
        onChange={handleFileChange}
        disabled={uploading}
      />

      {previewSrc ? (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-3">
          <div
            className={`overflow-hidden rounded-xl border border-border bg-muted ${previewClassName}`}
          >
            <img src={previewSrc} alt={previewAlt} className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="min-h-11 rounded-xl px-4 py-2 text-sm"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{uploading ? "Uploading..." : "Replace"}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={uploading}
              onClick={() => {
                setUploadError(null);
                onChange("");
              }}
              className="min-h-11 rounded-xl px-3 py-2 text-sm text-destructive hover:bg-muted"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Remove</span>
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-center transition-colors duration-150 motion-reduce:transition-none ${
            compact ? "p-3" : "p-5"
          } ${dragging ? "border-primary bg-accent-surface/40" : "border-border bg-muted/30"}`}
        >
          <ImagePlus className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              {uploading ? "Uploading image..." : "Drag and drop an image here"}
            </p>
            <p className="text-xs text-muted-foreground">
              JPEG, PNG, WebP, or GIF up to {MAX_MB} MB
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="min-h-11 rounded-xl px-4 py-2 text-sm"
          >
            Choose file
          </Button>
        </div>
      )}

      {showUrlInput ? (
        <Input
          type="url"
          value={value}
          placeholder={placeholder}
          aria-label={`${label} URL`}
          onChange={(e) => {
            setUploadError(null);
            onChange(e.target.value);
          }}
          error={displayError}
        />
      ) : displayError ? (
        <p className="text-xs font-medium text-destructive">{displayError}</p>
      ) : null}
    </div>
  );
}
