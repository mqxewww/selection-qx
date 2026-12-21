import type { ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import { z } from "zod";

export const INVALID_REQUEST =
  "La demande n'est pas valide, veuillez recharger la page et réessayer.";

// Schemas give a message to every rule a user can break from a form; anything else comes from a
// client that is out of date or misused, so it gets this one message.
z.config({ customError: () => INVALID_REQUEST });

/** Validates one part of the request; refuses it with the first Zod issue, in the `ApiError` shape. */
export function validate<T extends keyof ValidationTargets, S extends z.ZodType>(
  target: T,
  schema: S,
) {
  return validator(target, (value): z.output<S> => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    throw new HTTPException(400, { message: result.error.issues[0]?.message ?? INVALID_REQUEST });
  });
}

export const idParam = z.object({ id: z.coerce.number().int().positive() });
