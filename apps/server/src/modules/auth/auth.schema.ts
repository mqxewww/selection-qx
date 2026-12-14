import { z } from "zod";

export const signInInput = z.object({
  login: z.string().trim().toLowerCase().min(1).max(100),
  password: z.string().min(1).max(200),
});

export const passwordInput = z.object({
  // Not asked while the password is still the one-time code the user just signed in with.
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(10).max(200),
});
