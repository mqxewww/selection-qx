import { z } from "zod";
import { msg } from "~server/i18n";

// Longer than any account can have, so it cannot match.
const tooLong = msg.wrongCredentials;

export const signInInput = z.object({
  login: z.string().trim().toLowerCase().min(1, msg.loginRequired).max(100, tooLong),
  password: z.string().min(1, msg.passwordRequired).max(200, tooLong),
});

export const passwordInput = z.object({
  // Not asked while the password is still the one-time code the user just signed in with.
  currentPassword: z.string().max(200, msg.wrongCurrentPassword).optional(),
  newPassword: z.string().min(10, msg.newPasswordTooShort).max(200, msg.newPasswordTooLong),
});
