import { z } from "zod";

// Longer than any account can have, so it cannot match.
const tooLong = "Identifiant ou mot de passe incorrect.";

export const signInInput = z.object({
  login: z.string().trim().toLowerCase().min(1, "Saisissez votre identifiant.").max(100, tooLong),
  password: z.string().min(1, "Saisissez votre mot de passe.").max(200, tooLong),
});

export const passwordInput = z.object({
  // Not asked while the password is still the one-time code the user just signed in with.
  currentPassword: z.string().max(200, "Le mot de passe actuel est incorrect.").optional(),
  newPassword: z
    .string()
    .min(10, "Le nouveau mot de passe doit contenir au moins 10 caractères.")
    .max(200, "Le nouveau mot de passe ne doit pas dépasser 200 caractères."),
});
