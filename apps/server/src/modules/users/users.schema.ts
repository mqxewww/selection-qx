import { z } from "zod";
import { roles } from "~server/db/schema";

const name = z.string().trim().min(1).max(100);

export const userInput = z.object({ firstName: name, lastName: name, role: z.enum(roles) });
export type UserInput = z.output<typeof userInput>;

export const userPatch = userInput.extend({ active: z.boolean() }).partial();
