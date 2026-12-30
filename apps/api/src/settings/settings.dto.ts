import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsOptional, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import type { PlatformSettings, PublicPlatformSettings } from "@chowk/shared";

class ToggleDto {
  @ApiProperty() @IsBoolean() enabled!: boolean;
}

class PhoneSettingsPatchDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  verificationRequired?: boolean;
}

class PhoneSettingsDto {
  @ApiProperty() enabled!: boolean;
  @ApiProperty() verificationRequired!: boolean;
}

export class PatchPlatformSettingsDto {
  @ApiProperty({ required: false, type: ToggleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ToggleDto)
  selfRegistration?: ToggleDto;

  @ApiProperty({ required: false, type: PhoneSettingsPatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PhoneSettingsPatchDto)
  phone?: PhoneSettingsPatchDto;

  @ApiProperty({ required: false, type: ToggleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ToggleDto)
  sms?: ToggleDto;

  @ApiProperty({ required: false, type: ToggleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ToggleDto)
  ads?: ToggleDto;
}

export class PlatformSettingsResponseDto implements PlatformSettings {
  @ApiProperty({ type: ToggleDto }) selfRegistration!: ToggleDto;
  @ApiProperty({ type: PhoneSettingsDto }) phone!: PhoneSettingsDto;
  @ApiProperty({ type: ToggleDto }) sms!: ToggleDto;
  @ApiProperty({ type: ToggleDto }) ads!: ToggleDto;
}

export class PublicSettingsResponseDto implements PublicPlatformSettings {
  @ApiProperty() selfRegistrationEnabled!: boolean;
  @ApiProperty() phoneEnabled!: boolean;
  @ApiProperty() smsEnabled!: boolean;
  @ApiProperty() phoneVerificationRequired!: boolean;
  @ApiProperty() adsEnabled!: boolean;
}
