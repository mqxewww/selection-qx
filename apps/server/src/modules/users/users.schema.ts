import { z } from "zod";
import { roles } from "~server/db/schema";

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Indiquez un ${label}.`)
    .max(100, `Le ${label} ne doit pas dépasser 100 caractères.`);

export const userInput = z.object({
  firstName: name("prénom"),
  lastName: name("nom"),
  role: z.enum(roles),
});
export type UserInput = z.output<typeof userInput>;

export const userPatch = userInput.extend({ active: z.boolean() }).partial();
