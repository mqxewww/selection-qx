import { z } from "zod";

const capacityError = "La capacité doit être un nombre entier de places, entre 1 et 10 000.";

export const courseInput = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Indiquez un titre.")
      .max(200, "Le titre ne doit pas dépasser 200 caractères."),
    description: z
      .string()
      .trim()
      .min(1, "Indiquez une description.")
      .max(5000, "La description ne doit pas dépasser 5 000 caractères."),
    capacity: z.coerce
      .number({ error: capacityError })
      .int(capacityError)
      .positive(capacityError)
      .max(10_000, capacityError),
    periodStart: z.iso.date("Indiquez une date de début valide."),
    periodEnd: z.iso.date("Indiquez une date de fin valide."),
    // The format is checked from the file's bytes when it is saved.
    image: z
      .file()
      .max(5 * 1024 * 1024, "L'image ne doit pas dépasser 5 Mo.")
      .optional(),
  })
  .refine((course) => course.periodStart <= course.periodEnd, {
    message: "La date de fin ne peut pas précéder la date de début.",
    path: ["periodEnd"],
  });

export const courseListQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  archived: z.stringbool().default(false),
});
