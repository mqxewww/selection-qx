import type { ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import { z } from "zod";

z.config(z.locales.fr());

/** Validates one part of the request; refuses it with the first Zod issue, in the `ApiError` shape. */
export function validate<T extends keyof ValidationTargets, S extends z.ZodType>(
  target: T,
  schema: S,
) {
  return validator(target, (value): z.output<S> => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    const issue = result.error.issues[0];
    const field = issue?.path.length ? ` (${issue.path.join(".")})` : "";
    throw new HTTPException(400, { message: `Données invalides${field} : ${issue?.message}` });
  });
}

export const idParam = z.object({ id: z.coerce.number().int().positive() });
