// Nothing here may query DirectMessage or GroupMessage.
import { Router } from "express";
import { db } from "../db";
import { HttpError } from "../middleware/errors";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { disconnectUser } from "../socket";
import { settleGroup } from "./groups";

export const admin = Router();
admin.use(requireAuth, requireRole("ADMIN"));

const userFields = { id: true, username: true, email: true, firstName: true, lastName: true, age: true, avatarUrl: true, role: true, createdAt: true } as const;

admin.get("/users", async (_req, res) => {
  res.json(await db.user.findMany({ select: userFields, orderBy: { createdAt: "desc" } }));
});

admin.delete("/users/:id", async (req, res) => {
  const id = String(req.params.id);
  if (id === req.user!.id) throw new HttpError(409, "You cannot delete your own account");
  if (!(await db.user.findUnique({ where: { id } }))) throw new HttpError(404, "User not found");
  await db.$transaction(async tx => {
    const memberships = await tx.groupMember.findMany({ where: { userId: id }, select: { groupId: true } });
    await tx.user.delete({ where: { id } });
    for (const m of memberships) await settleGroup(tx, m.groupId);
  });
  disconnectUser(id);
  res.sendStatus(204);
});

admin.get("/groups", async (_req, res) => {
  res.json(await db.group.findMany({
    select: { id: true, name: true, type: true, status: true, createdAt: true, _count: { select: { members: true, hangouts: true } } },
    orderBy: { createdAt: "desc" },
  }));
});

admin.get("/requests", async (_req, res) => {
  res.json(await db.adminRequest.findMany({
    where: { status: "PENDING" }, include: { user: { select: userFields } }, orderBy: { createdAt: "asc" },
  }));
});

admin.post("/requests/:id/:decision", async (req, res) => {
  const status = ({ approve: "APPROVED", reject: "REJECTED" } as const)[req.params.decision as "approve" | "reject"];
  if (!status) throw new HttpError(404, "Not found");
  const id = String(req.params.id);
  await db.$transaction(async tx => {
    const { count } = await tx.adminRequest.updateMany({
      where: { id, status: "PENDING" }, data: { status, reviewedById: req.user!.id, reviewedAt: new Date() },
    });
    if (!count) throw new HttpError(404, "Pending request not found");
    if (status === "APPROVED") {
      const { userId } = await tx.adminRequest.findUniqueOrThrow({ where: { id } });
      await tx.user.update({ where: { id: userId }, data: { role: "ADMIN" } });
    }
  });
  res.sendStatus(204);
});
