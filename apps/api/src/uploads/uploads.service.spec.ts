import { ConfigService } from "@nestjs/config";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { UPLOAD_LIMITS } from "@chowk/shared";
import { AppException } from "../common/app-exception";
import { detectImageMime, UploadsService } from "./uploads.service";

// Minimal 1x1 PNG
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const TINY_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const TINY_GIF = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary");
const TINY_WEBP = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x10, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP"),
  Buffer.from("VP8 "),
]);

describe("UploadsService", () => {
  let dir: string;
  let service: UploadsService;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "chowk-uploads-test-"));
    const config = {
      get: (key: string) => {
        if (key === "UPLOAD_DIR") return dir;
        if (key === "PUBLIC_API_URL") return "http://localhost:3001";
        return undefined;
      },
    } as unknown as ConfigService;
    service = new UploadsService(config);
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("detects valid image magic bytes", () => {
    expect(detectImageMime(TINY_PNG)).toBe("image/png");
    expect(detectImageMime(TINY_JPEG)).toBe("image/jpeg");
    expect(detectImageMime(TINY_GIF)).toBe("image/gif");
    expect(detectImageMime(TINY_WEBP)).toBe("image/webp");
    expect(detectImageMime(Buffer.from("<svg></svg>"))).toBeNull();
    expect(detectImageMime(Buffer.from("not an image"))).toBeNull();
  });

  it("saves a data-URL PNG and resolves it back from disk", async () => {
    const result = await service.saveImage(
      { data: `data:image/png;base64,${TINY_PNG.toString("base64")}` },
      "http://fallback:3001",
    );
    expect(result.mimeType).toBe("image/png");
    expect(result.size).toBe(TINY_PNG.length);
    expect(result.url).toBe(`http://localhost:3001/api/v1/uploads/${result.filename}`);

    const [folder = "", file = ""] = result.filename.split("/");
    const resolved = service.resolveFilePath(folder, file);
    expect(resolved.mimeType).toBe("image/png");
    expect(readFileSync(resolved.fullPath).equals(TINY_PNG)).toBe(true);
  });

  it("rejects non-image payloads even if declared as image", async () => {
    const svgBase64 = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>").toString(
      "base64",
    );
    await expect(
      service.saveImage({ data: svgBase64, mimeType: "image/png" }, "http://localhost:3001"),
    ).rejects.toMatchObject({ errorCode: "UPLOAD_INVALID_TYPE" });
  });

  it("rejects oversized images", async () => {
    const big = Buffer.alloc(UPLOAD_LIMITS.MAX_IMAGE_BYTES + 10);
    TINY_PNG.copy(big);
    await expect(
      service.saveImage({ data: big.toString("base64") }, "http://localhost:3001"),
    ).rejects.toBeInstanceOf(AppException);
    await expect(
      service.saveImage({ data: big.toString("base64") }, "http://localhost:3001"),
    ).rejects.toMatchObject({ errorCode: "UPLOAD_TOO_LARGE" });
  });

  it("blocks path traversal on resolveFilePath", () => {
    expect(() => service.resolveFilePath("..", "etc/passwd")).toThrow(AppException);
    expect(() => service.resolveFilePath("2026-12", "../secret.png")).toThrow(AppException);
    expect(() =>
      service.resolveFilePath("2026-12", "00000000-0000-0000-0000-000000000000.svg"),
    ).toThrow(AppException);
  });
});
