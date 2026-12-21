import { z } from "zod";
import { msg } from "~server/i18n";

const id = z.coerce.number().int().positive();

export const courseParam = z.object({ courseId: id });
export const criterionParam = z.object({ courseId: id, criterionId: id });

/** Marks in display order; a mark without `id` is new, a current mark left out is deleted. */
export const criterionInput = z.object({
  title: z.string().trim().min(1, msg.titleRequired).max(200, msg.titleTooLong),
  marks: z
    .array(
      z.object({
        id: id.optional(),
        label: z.string().trim().min(1, msg.markLabelRequired).max(100, msg.markLabelTooLong),
        value: z
          .number({ error: msg.markValueInvalid })
          .int(msg.markValueInvalid)
          .min(-9, msg.markValueInvalid)
          .max(9, msg.markValueInvalid),
      }),
    )
    .min(2, msg.tooFewMarks)
    .max(10, msg.tooManyMarks)
    .refine((marks) => new Set(marks.map((mark) => mark.value)).size === marks.length, {
      message: msg.duplicateMarkValue,
    })
    .refine(
      (marks) => {
        const ids = marks.flatMap((mark) => (mark.id ? [mark.id] : []));
        return new Set(ids).size === ids.length;
      },
      { message: msg.criterionChanged },
    ),
});

/** Every current criterion of the course, in the new order. */
export const criteriaOrderInput = z.object({ ids: z.array(id).max(500) });
