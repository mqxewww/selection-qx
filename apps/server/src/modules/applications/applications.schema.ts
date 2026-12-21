import { z } from "zod";
import { msg } from "~server/i18n";

const id = z.coerce.number().int().positive();

export const applicationParam = z.object({ courseId: id, applicationId: id });

/** The applicant number is generated; `marks` holds one selected mark per criterion, possibly none. */
export const applicationInput = z.object({
  lastName: z.string().trim().min(1, msg.applicantLastNameRequired).max(100, msg.lastNameTooLong),
  firstName: z
    .string()
    .trim()
    .min(1, msg.applicantFirstNameRequired)
    .max(100, msg.firstNameTooLong),
  comment: z.string().trim().max(5000, msg.commentTooLong),
  marks: z
    .array(z.object({ criterionId: id, markId: id }))
    .max(500)
    .refine((marks) => new Set(marks.map((mark) => mark.criterionId)).size === marks.length, {
      message: msg.courseCriteriaChanged,
    }),
});
export type ApplicationInput = z.infer<typeof applicationInput>;
