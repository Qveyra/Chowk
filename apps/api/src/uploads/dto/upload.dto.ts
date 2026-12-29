import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";
import { ALLOWED_IMAGE_MIME_TYPES, type AllowedImageMimeType } from "@chowk/shared";

export class UploadImageDto {
  @ApiProperty({
    description: "Base64-encoded image bytes or a data URL (data:image/...;base64,...)",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8 * 1024 * 1024)
  data!: string;

  @ApiPropertyOptional({ enum: ALLOWED_IMAGE_MIME_TYPES })
  @IsOptional()
  @IsIn(ALLOWED_IMAGE_MIME_TYPES)
  mimeType?: AllowedImageMimeType;

  @ApiPropertyOptional({ description: "Original file name (informational only)" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  filename?: string;
}

export class UploadedImageResponseDto {
  @ApiProperty() url!: string;
  @ApiProperty() filename!: string;
  @ApiProperty({ enum: ALLOWED_IMAGE_MIME_TYPES }) mimeType!: AllowedImageMimeType;
  @ApiProperty() size!: number;
}
