import { z } from "zod";

const id = z.coerce.number().int().positive();

export const courseParam = z.object({ courseId: id });
export const criterionParam = z.object({ courseId: id, criterionId: id });

export const CRITERION_CHANGED = "Ce critère a changé entre-temps, veuillez recharger la page.";

const valueError = "La valeur d'une note doit être un nombre entier entre -9 et 9.";

/** Marks in display order; a mark without `id` is new, a current mark left out is deleted. */
export const criterionInput = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Indiquez un titre.")
    .max(200, "Le titre ne doit pas dépasser 200 caractères."),
  marks: z
    .array(
      z.object({
        id: id.optional(),
        label: z
          .string()
          .trim()
          .min(1, "Chaque note doit avoir un libellé.")
          .max(100, "Le libellé d'une note ne doit pas dépasser 100 caractères."),
        value: z
          .number({ error: valueError })
          .int(valueError)
          .min(-9, valueError)
          .max(9, valueError),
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
      { message: CRITERION_CHANGED },
    ),
});

/** Every current criterion of the course, in the new order. */
export const criteriaOrderInput = z.object({ ids: z.array(id).max(500) });
