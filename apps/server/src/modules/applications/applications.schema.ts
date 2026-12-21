import { z } from "zod";

const id = z.coerce.number().int().positive();

export const applicationParam = z.object({ courseId: id, applicationId: id });

export const CRITERIA_CHANGED =
  "Les critères de cette formation ont changé, veuillez recharger la page.";

/** The applicant number is generated; `marks` holds one selected mark per criterion, possibly none. */
export const applicationInput = z.object({
  lastName: z
    .string()
    .trim()
    .min(1, "Indiquez le nom du candidat.")
    .max(100, "Le nom ne doit pas dépasser 100 caractères."),
  firstName: z
    .string()
    .trim()
    .min(1, "Indiquez le prénom du candidat.")
    .max(100, "Le prénom ne doit pas dépasser 100 caractères."),
  comment: z.string().trim().max(5000, "Le commentaire ne doit pas dépasser 5 000 caractères."),
  marks: z
    .array(z.object({ criterionId: id, markId: id }))
    .max(500)
    .refine((marks) => new Set(marks.map((mark) => mark.criterionId)).size === marks.length, {
      message: CRITERIA_CHANGED,
    }),
});
export type ApplicationInput = z.infer<typeof applicationInput>;
