"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Upload, X } from "lucide-react";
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
}

export function ImageUploadField({
  label,
  value,
  onChange,
  error,
  previewAlt = "Image preview",
  previewClassName = "aspect-[4/3] w-40",
  placeholder = "https://... or upload an image",
}: ImageUploadFieldProps) {
  const { authedFetch } = useAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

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

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Input
            label={label}
            type="url"
            value={value}
            placeholder={placeholder}
            onChange={(e) => {
              setUploadError(null);
              onChange(e.target.value);
            }}
            error={error ?? uploadError ?? undefined}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTR}
            className="sr-only"
            onChange={(e) => void handleFileChange(e)}
            disabled={uploading}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={uploading}
            className="min-h-11 px-4 text-sm md:min-h-10"
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            {uploading ? "Uploading…" : "Upload"}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 min-w-11 px-2.5 text-muted-foreground hover:text-destructive md:min-h-10 md:min-w-10"
              aria-label={`Remove ${label}`}
              onClick={() => {
                setUploadError(null);
                onChange("");
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">JPEG, PNG, WebP, or GIF up to {MAX_MB} MB.</p>
      {(() => {
        const previewSrc = websiteHref(value);
        return previewSrc ? (
          <div
            className={`overflow-hidden rounded-lg border border-border bg-muted ${previewClassName}`}
          >
            <img src={previewSrc} alt={previewAlt} className="h-full w-full object-cover" />
          </div>
        ) : null;
      })()}
    </div>
  );
}
