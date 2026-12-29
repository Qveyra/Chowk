export const UPLOAD_LIMITS = {
  MAX_IMAGE_BYTES: 5 * 1024 * 1024,
  JSON_BODY_LIMIT: "8mb",
  DEFAULT_DIR: "uploads",
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const IMAGE_MIME_EXTENSIONS: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const EXTENSION_TO_MIME: Record<string, AllowedImageMimeType> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export const UPLOAD_FOLDER_REGEX = /^\d{4}-\d{2}$/;
export const UPLOAD_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;

export const UPLOAD_THROTTLE = { LIMIT: 30, TTL_MS: 60_000 } as const;

export const UPLOAD_ALLOWED_PERMISSIONS = [
  "shop-profile:update",
  "shops:update",
  "catalog:create",
  "catalog:update",
  "ads:create",
  "ads:update",
] as const;
