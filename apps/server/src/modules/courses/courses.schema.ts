import { z } from "zod";

export const courseInput = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(5000),
    capacity: z.coerce.number().int().positive().max(10_000),
    periodStart: z.iso.date(),
    periodEnd: z.iso.date(),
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
