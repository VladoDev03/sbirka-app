import { Router } from "express";
import { z } from "zod";
import { avatarUrl } from "../auth/routes";
import { db } from "../db";
import { publicSelf, requireAuth } from "../middleware/requireAuth";

export const publicUser = { id: true, username: true, firstName: true, lastName: true, avatarUrl: true } as const;

export const users = Router();
users.use(requireAuth);

// strict(): any field other than avatarUrl is rejected
users.patch("/me", async (req, res) => {
  const data = z.object({ avatarUrl: avatarUrl.nullable() }).strict().parse(req.body);
  res.json(publicSelf(await db.user.update({ where: { id: req.user!.id }, data })));
});

users.get("/search", async (req, res) => {
  const q = z.string().trim().toLowerCase().min(2).max(20).parse(req.query.q);
  res.json(await db.user.findMany({
    where: { username: { contains: q }, id: { not: req.user!.id } },
    select: publicUser, orderBy: { username: "asc" }, take: 20,
  }));
});
