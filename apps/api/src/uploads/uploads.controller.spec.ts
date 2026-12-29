import type { Request, Response } from "express";
import { Writable } from "node:stream";
import { AppException } from "../common/app-exception";
import { UploadsController } from "./uploads.controller";
import type { UploadsService } from "./uploads.service";

describe("UploadsController", () => {
  const saveImage = jest.fn();
  const resolveFilePath = jest.fn();
  const controller = new UploadsController({
    saveImage,
    resolveFilePath,
  } as unknown as UploadsService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("allows superadmin (*) and shop edit actors to upload images", async () => {
    const req = { protocol: "https", get: () => "qveyra.com" } as unknown as Request;
    const dto = { data: "base64" };
    saveImage.mockResolvedValue({
      url: "https://qveyra.com/api/v1/uploads/2026-12/test.png",
      filename: "2026-12/test.png",
      mimeType: "image/png",
      size: 12,
    });

    await controller.uploadImage({ effectivePermissions: ["*"] } as never, dto as never, req);
    expect(saveImage).toHaveBeenCalledWith(dto, "https://qveyra.com");

    await controller.uploadImage(
      { effectivePermissions: ["catalog:update"] } as never,
      dto as never,
      req,
    );
    expect(saveImage).toHaveBeenCalledTimes(2);
  });

  it("falls back to localhost host header when missing", async () => {
    const req = { protocol: "http", get: () => undefined } as unknown as Request;
    saveImage.mockResolvedValue({ url: "http://localhost/api/v1/uploads/x" });
    await controller.uploadImage(
      { effectivePermissions: ["shop-profile:update"] } as never,
      { data: "abc" } as never,
      req,
    );
    expect(saveImage).toHaveBeenCalledWith({ data: "abc" }, "http://localhost");
  });

  it("rejects users without upload-capable permissions", () => {
    const req = { protocol: "http", get: () => "localhost:3001" } as unknown as Request;
    expect(() =>
      controller.uploadImage(
        { effectivePermissions: ["catalog:read"] } as never,
        { data: "abc" } as never,
        req,
      ),
    ).toThrow(AppException);
    expect(saveImage).not.toHaveBeenCalled();
  });

  it("sets security/cache headers when serving an uploaded file", async () => {
    const setHeader = jest.fn();
    const res = new Writable({
      write(_chunk, _enc, cb) {
        cb();
      },
    }) as unknown as Response;
    (res as unknown as { setHeader: typeof setHeader }).setHeader = setHeader;
    resolveFilePath.mockReturnValue({
      fullPath: "/dev/null",
      mimeType: "image/png",
    });

    await new Promise<void>((resolve, reject) => {
      res.on("finish", resolve);
      res.on("error", reject);
      controller.serveImage("2026-12", "00000000-0000-0000-0000-000000000000.png", res);
    });
    expect(setHeader).toHaveBeenCalledWith("Content-Type", "image/png");
    expect(setHeader).toHaveBeenCalledWith("X-Content-Type-Options", "nosniff");
    expect(setHeader).toHaveBeenCalledWith("Cross-Origin-Resource-Policy", "cross-origin");
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "public, max-age=31536000, immutable");
  });
});
