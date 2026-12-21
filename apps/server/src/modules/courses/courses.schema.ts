import { z } from "zod";
import { msg } from "~server/i18n";

export const courseInput = z
  .object({
    title: z.string().trim().min(1, msg.titleRequired).max(200, msg.titleTooLong),
    description: z
      .string()
      .trim()
      .min(1, msg.descriptionRequired)
      .max(5000, msg.descriptionTooLong),
    capacity: z.coerce
      .number({ error: msg.capacityInvalid })
      .int(msg.capacityInvalid)
      .positive(msg.capacityInvalid)
      .max(10_000, msg.capacityInvalid),
    periodStart: z.iso.date(msg.periodStartInvalid),
    periodEnd: z.iso.date(msg.periodEndInvalid),
    // The format is checked from the file's bytes when it is saved.
    image: z
      .file()
      .max(5 * 1024 * 1024, msg.imageTooLarge)
      .optional(),
  })
  .refine((course) => course.periodStart <= course.periodEnd, {
    message: msg.periodEndBeforeStart,
    path: ["periodEnd"],
  });

export const courseListQuery = z.object({
  page: z.coerce.number().int().positive().default(1),
  archived: z.stringbool().default(false),
});
