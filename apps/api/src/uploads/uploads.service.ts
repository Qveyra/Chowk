import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import {
  EXTENSION_TO_MIME,
  IMAGE_MIME_EXTENSIONS,
  UPLOAD_FILENAME_REGEX,
  UPLOAD_FOLDER_REGEX,
  UPLOAD_LIMITS,
  type AllowedImageMimeType,
  type UploadedImageDto,
} from "@chowk/shared";
import { AppException } from "../common/app-exception";
import type { UploadImageDto } from "./dto/upload.dto";

const DATA_URL_REGEX = /^data:([^;,]+);base64,(.+)$/s;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

export function detectImageMime(buffer: Buffer): AllowedImageMimeType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") {
      return "image/gif";
    }
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

@Injectable()
export class UploadsService {
  private readonly uploadDir: string;
  private readonly publicApiUrl: string | undefined;

  constructor(private readonly configService: ConfigService) {
    const configured = this.configService.get<string>("UPLOAD_DIR") ?? UPLOAD_LIMITS.DEFAULT_DIR;
    this.uploadDir = resolve(process.cwd(), configured);
    const pub = this.configService.get<string>("PUBLIC_API_URL");
    this.publicApiUrl = pub ? pub.replace(/\/$/, "") : undefined;
  }

  getUploadDir(): string {
    return this.uploadDir;
  }

  async saveImage(dto: UploadImageDto, requestOrigin: string): Promise<UploadedImageDto> {
    let rawBase64 = dto.data.trim();
    const match = DATA_URL_REGEX.exec(rawBase64);
    if (match?.[2]) {
      rawBase64 = match[2].replace(/\s+/g, "");
    } else {
      rawBase64 = rawBase64.replace(/\s+/g, "");
    }

    if (!rawBase64 || rawBase64.length % 4 !== 0 || !BASE64_REGEX.test(rawBase64)) {
      throw new AppException("UPLOAD_INVALID_TYPE");
    }

    const estimatedBytes = Math.floor((rawBase64.length * 3) / 4);
    if (estimatedBytes > UPLOAD_LIMITS.MAX_IMAGE_BYTES + 3) {
      throw new AppException("UPLOAD_TOO_LARGE");
    }

    const buffer = Buffer.from(rawBase64, "base64");
    if (buffer.length === 0) {
      throw new AppException("UPLOAD_INVALID_TYPE");
    }
    if (buffer.length > UPLOAD_LIMITS.MAX_IMAGE_BYTES) {
      throw new AppException("UPLOAD_TOO_LARGE");
    }

    const detectedMime = detectImageMime(buffer);
    if (!detectedMime) {
      throw new AppException("UPLOAD_INVALID_TYPE");
    }

    const now = new Date();
    const folder = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const ext = IMAGE_MIME_EXTENSIONS[detectedMime];
    const filename = `${randomUUID()}.${ext}`;
    const dirPath = resolve(this.uploadDir, folder);
    const fullPath = resolve(dirPath, filename);

    if (!fullPath.startsWith(`${this.uploadDir}${sep}`)) {
      throw new AppException("COMMON_BAD_REQUEST");
    }

    await mkdir(dirPath, { recursive: true });
    await writeFile(fullPath, buffer);

    const base = this.publicApiUrl ?? requestOrigin.replace(/\/$/, "");
    return {
      url: `${base}/api/v1/uploads/${folder}/${filename}`,
      filename: `${folder}/${filename}`,
      mimeType: detectedMime,
      size: buffer.length,
    };
  }

  resolveFilePath(
    folder: string,
    filename: string,
  ): { fullPath: string; mimeType: AllowedImageMimeType } {
    if (!UPLOAD_FOLDER_REGEX.test(folder) || !UPLOAD_FILENAME_REGEX.test(filename)) {
      throw new AppException("UPLOAD_NOT_FOUND");
    }
    const fullPath = resolve(this.uploadDir, folder, filename);
    if (!fullPath.startsWith(`${this.uploadDir}${sep}`) || !existsSync(fullPath)) {
      throw new AppException("UPLOAD_NOT_FOUND");
    }
    const ext = filename.slice(filename.lastIndexOf(".") + 1);
    const mimeType = EXTENSION_TO_MIME[ext];
    if (!mimeType) {
      throw new AppException("UPLOAD_NOT_FOUND");
    }
    return { fullPath, mimeType };
  }
}
