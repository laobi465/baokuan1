import { IsString, MaxLength, MinLength } from 'class-validator'

export class AdminLoginDto {
  @IsString()
  @MinLength(1)
  account: string

  @IsString()
  @MinLength(1)
  password: string
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  newPassword: string
}
