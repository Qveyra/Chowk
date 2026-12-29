import { Body, Controller, Get, Param, Post, Req, Res } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { createReadStream } from "node:fs";
import { UPLOAD_ALLOWED_PERMISSIONS, UPLOAD_THROTTLE, WILDCARD_PERMISSION } from "@chowk/shared";
import type { AuthenticatedUser } from "../auth/auth.types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { Public } from "../auth/decorators/public.decorator";
import { AppException } from "../common/app-exception";
import { ApiEnvelopeResponse, ApiErrorResponses, ApiPublicRoute } from "../common/swagger";
import { UploadedImageResponseDto, UploadImageDto } from "./dto/upload.dto";
import { UploadsService } from "./uploads.service";

@ApiTags("uploads")
@Controller("uploads")
export class UploadsController {
  constructor(private readonly service: UploadsService) {}

  @Post("images")
  @ApiBearerAuth()
  @Throttle({ default: { limit: UPLOAD_THROTTLE.LIMIT, ttl: UPLOAD_THROTTLE.TTL_MS } })
  @ApiOperation({ summary: "Upload an image to local disk storage" })
  @ApiEnvelopeResponse(UploadedImageResponseDto, { status: 201 })
  @ApiErrorResponses(
    "AUTH_UNAUTHENTICATED",
    "AUTH_FORBIDDEN",
    "COMMON_VALIDATION_FAILED",
    "UPLOAD_INVALID_TYPE",
    "UPLOAD_TOO_LARGE",
  )
  uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadImageDto,
    @Req() req: Request,
  ) {
    const canUpload =
      user.effectivePermissions.includes(WILDCARD_PERMISSION) ||
      UPLOAD_ALLOWED_PERMISSIONS.some((perm) => user.effectivePermissions.includes(perm));
    if (!canUpload) {
      throw new AppException("AUTH_FORBIDDEN");
    }
    const host = req.get("host") ?? "localhost";
    const origin = `${req.protocol}://${host}`;
    return this.service.saveImage(dto, origin);
  }

  @Get(":folder/:filename")
  @Public()
  @ApiPublicRoute()
  @ApiOperation({ summary: "Serve an uploaded image file" })
  @ApiErrorResponses("UPLOAD_NOT_FOUND")
  serveImage(
    @Param("folder") folder: string,
    @Param("filename") filename: string,
    @Res() res: Response,
  ) {
    const { fullPath, mimeType } = this.service.resolveFilePath(folder, filename);
    res.setHeader("Content-Type", mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    createReadStream(fullPath).pipe(res);
  }
}
