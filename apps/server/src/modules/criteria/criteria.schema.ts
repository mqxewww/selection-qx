import { z } from "zod";

const id = z.coerce.number().int().positive();

export const courseParam = z.object({ courseId: id });
export const criterionParam = z.object({ courseId: id, criterionId: id });

/** Marks in display order; a mark without `id` is new, a current mark left out is deleted. */
export const criterionInput = z.object({
  title: z.string().trim().min(1).max(200),
  marks: z
    .array(
      z.object({
        id: id.optional(),
        label: z.string().trim().min(1).max(100),
        value: z.number().int().min(-9).max(9),
      }),
    )
    .min(2, "Un critère doit avoir au moins deux notes.")
    .max(10, "Un critère ne peut pas avoir plus de dix notes.")
    .refine((marks) => new Set(marks.map((mark) => mark.value)).size === marks.length, {
      message: "Deux notes d'un même critère ne peuvent pas avoir la même valeur.",
    })
    .refine(
      (marks) => {
        const ids = marks.flatMap((mark) => (mark.id ? [mark.id] : []));
        return new Set(ids).size === ids.length;
      },
      { message: "Une note est en double." },
    ),
});

/** Every current criterion of the course, in the new order. */
export const criteriaOrderInput = z.object({ ids: z.array(id).max(500) });
