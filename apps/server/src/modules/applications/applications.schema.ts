import { z } from "zod";

const id = z.coerce.number().int().positive();

export const applicationParam = z.object({ courseId: id, applicationId: id });

/** The applicant number is generated; `marks` holds one selected mark per criterion, possibly none. */
export const applicationInput = z.object({
  lastName: z.string().trim().min(1).max(100),
  firstName: z.string().trim().min(1).max(100),
  comment: z.string().trim().max(5000),
  marks: z
    .array(z.object({ criterionId: id, markId: id }))
    .max(500)
    .refine((marks) => new Set(marks.map((mark) => mark.criterionId)).size === marks.length, {
      message: "Un critère ne peut recevoir qu'une note.",
    }),
});
export type ApplicationInput = z.infer<typeof applicationInput>;
