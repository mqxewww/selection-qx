import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "~server/app";
import { sessions, users } from "~server/db/schema";
import { requireRole } from "~server/modules/auth/session";
import { userInput, userPatch } from "~server/modules/users/users.schema";
import { createUser, generateCode, publicUserColumns } from "~server/modules/users/users.service";
import { idParam, validate } from "~server/validate";

const notFound = () => new HTTPException(404, { message: "Compte introuvable." });

export const usersRoute = new Hono<AppEnv>()
  .use(requireRole("admin"))
  .get("/", (c) =>
    c.json(
      c.var.db
        .select(publicUserColumns)
        .from(users)
        .orderBy(asc(users.lastName), asc(users.firstName))
        .all(),
    ),
  )
  .post("/", validate("json", userInput), async (c) =>
    c.json(await createUser(c.var.db, c.req.valid("json")), 201),
  )
  .patch("/:id", validate("param", idParam), validate("json", userPatch), (c) => {
    const { id } = c.req.valid("param");
    const patch = c.req.valid("json");
    const { db, user: me } = c.var;

    // The acting admin stays an active admin, so there is always at least one.
    if (id === me.id && (patch.active === false || (patch.role && patch.role !== "admin"))) {
      throw new HTTPException(400, {
        message: "Vous ne pouvez pas désactiver votre propre compte ni changer son rôle.",
      });
    }
    if (Object.keys(patch).length === 0)
      throw new HTTPException(400, { message: "Rien à modifier." });

    const user = db
      .update(users)
      .set(patch)
      .where(eq(users.id, id))
      .returning(publicUserColumns)
      .get();
    if (!user) throw notFound();
    if (!user.active) db.delete(sessions).where(eq(sessions.userId, id)).run();
    return c.json(user);
  })
  .post("/:id/reset", validate("param", idParam), async (c) => {
    const { id } = c.req.valid("param");
    if (id === c.var.user.id) {
      throw new HTTPException(400, {
        message: "Changez votre mot de passe depuis « Mon mot de passe ».",
      });
    }

    const code = generateCode();
    const user = c.var.db
      .update(users)
      .set({ passwordHash: await Bun.password.hash(code), mustChangePassword: true })
      .where(eq(users.id, id))
      .returning(publicUserColumns)
      .get();
    if (!user) throw notFound();
    c.var.db.delete(sessions).where(eq(sessions.userId, id)).run();
    return c.json({ user, code });
  });
