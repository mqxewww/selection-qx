import { z } from "zod";
import { roles } from "~server/db/schema";
import { type MessageKey, msg } from "~server/i18n";

const name = (required: MessageKey, tooLong: MessageKey) =>
  z.string().trim().min(1, required).max(100, tooLong);

export const userInput = z.object({
  firstName: name(msg.firstNameRequired, msg.firstNameTooLong),
  lastName: name(msg.lastNameRequired, msg.lastNameTooLong),
  role: z.enum(roles),
});
export type UserInput = z.output<typeof userInput>;

export const userPatch = userInput.extend({ active: z.boolean() }).partial();
