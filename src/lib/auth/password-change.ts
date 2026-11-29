import { z } from "zod";
import { MIN_SIGNUP_STRENGTH, passwordStrength } from "./password-strength.ts";
import { MIN_PASSWORD_LENGTH, isPasswordTooLong, type AuthErrorCode } from "./validate.ts";

const password = z.string().min(1).max(200);

export const PasswordChange = z.object({ currentPassword: password, newPassword: password });

export const AccountDelete = z.object({ password, confirm: z.literal(true) });

export function newPasswordError(current: string, next: string): AuthErrorCode | "passwordSame" | null {
  if (next === "") return "passwordRequired";
  if (next.length < MIN_PASSWORD_LENGTH) return "passwordShort";
  if (isPasswordTooLong(next)) return "passwordLong";
  if (passwordStrength(next).level < MIN_SIGNUP_STRENGTH) return "passwordWeak";
  return next === current ? "passwordSame" : null;
}
