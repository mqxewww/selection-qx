import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { msg } from "~server/i18n";
import { requireRole } from "~server/modules/auth/session";
import { kindsByRole, trashItemParam } from "~server/modules/trash/trash.schema";
import { deleteForever, listTrash, purgeTrash, restore } from "~server/modules/trash/trash.service";
import { validate } from "~server/validate";

const isAdmin = requireRole("admin");

export const trashRoute = new Hono<AppEnv>()
  .get("/", (c) => c.json(listTrash(c.var.db, kindsByRole[c.var.user.role])))
  .post("/:kind/:id/restore", validate("param", trashItemParam), (c) => {
    const { kind, id } = c.req.valid("param");
    if (!(kindsByRole[c.var.user.role] as readonly string[]).includes(kind)) {
      throw new HTTPException(403, { message: msg.forbiddenForRole });
    }
    restore(c.var.db, kind, id);
    return c.body(null, 204);
  })
  .delete("/", isAdmin, async (c) => {
    await purgeTrash(c.var.db, c.var.uploadsDir);
    return c.body(null, 204);
  })
  .delete("/:kind/:id", isAdmin, validate("param", trashItemParam), async (c) => {
    const { kind, id } = c.req.valid("param");
    await deleteForever(c.var.db, c.var.uploadsDir, kind, id);
    return c.body(null, 204);
  });
