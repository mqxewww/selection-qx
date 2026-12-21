import type { ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import { validator } from "hono/validator";
import { z } from "zod";
import { msg } from "~server/i18n";

// Schemas give a message key to every rule a user can break from a form; anything else comes from a
// client that is out of date or misused, so it gets this one message. Zod's own messages, and so its
// locales, are never shown.
z.config({ customError: () => msg.invalidRequest });

/**
 * Validates one part of the request; refuses it with the first Zod issue, in the `ApiError` shape,
 * translated by `onError`.
 */
export function validate<T extends keyof ValidationTargets, S extends z.ZodType>(
  target: T,
  schema: S,
) {
  return validator(target, (value): z.output<S> => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    throw new HTTPException(400, {
      message: result.error.issues[0]?.message ?? msg.invalidRequest,
    });
  });
}

export const idParam = z.object({ id: z.coerce.number().int().positive() });
