import { Router } from "express";
import { z } from "zod";
import { db } from "../db";
import { HttpError } from "../middleware/errors";
import { requireAuth } from "../middleware/requireAuth";
import { publicUser } from "./users";

const between = (a: string, b: string) =>
  ({ OR: [{ requesterId: a, addresseeId: b }, { requesterId: b, addresseeId: a }] });

export const areFriends = async (a: string, b: string) =>
  !!(await db.friendship.findFirst({ where: { ...between(a, b), status: "ACCEPTED" } }));

export const friends = Router();
friends.use(requireAuth);

friends.get("/", async (req, res) => {
  const me = req.user!.id;
  const rows = await db.friendship.findMany({
    where: { OR: [{ requesterId: me }, { addresseeId: me }] },
    include: { requester: { select: publicUser }, addressee: { select: publicUser } },
  });
  res.json(rows.map(f => ({
    id: f.id,
    user: f.requesterId === me ? f.addressee : f.requester,
    state: f.status === "ACCEPTED" ? "friends" : f.requesterId === me ? "outgoing" : "incoming",
  })));
});

friends.post("/requests", async (req, res) => {
  const me = req.user!.id;
  const { userId } = z.object({ userId: z.string() }).parse(req.body);
  if (userId === me) throw new HttpError(400, "You cannot add yourself");
  if (!(await db.user.findUnique({ where: { id: userId } }))) throw new HttpError(404, "User not found");
  if (await db.friendship.findFirst({ where: between(me, userId) }))
    throw new HttpError(409, "A request or friendship already exists");
  res.status(201).json(await db.friendship.create({ data: { requesterId: me, addresseeId: userId } }));
});

friends.post("/:id/accept", async (req, res) => {
  const { count } = await db.friendship.updateMany({
    where: { id: String(req.params.id), addresseeId: req.user!.id, status: "PENDING" },
    data: { status: "ACCEPTED" },
  });
  if (!count) throw new HttpError(404, "Request not found");
  res.sendStatus(204);
});

// Decline, cancel and unfriend: either side may delete the row
friends.delete("/:id", async (req, res) => {
  const me = req.user!.id;
  const { count } = await db.friendship.deleteMany({
    where: { id: String(req.params.id), OR: [{ requesterId: me }, { addresseeId: me }] },
  });
  if (!count) throw new HttpError(404, "Not found");
  res.sendStatus(204);
});
