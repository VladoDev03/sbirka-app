import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import * as can from "../domain/groupPermissions";
import { HttpError } from "../middleware/errors";
import { requireAuth } from "../middleware/requireAuth";
import { activeGroup, inGroup } from "../middleware/requireGroupRole";
import { areFriends } from "./friends";
import { hangoutInput } from "./hangouts";
import { publicUser } from "./users";

const allow = (ok: boolean) => { if (!ok) throw new HttpError(403, "Not allowed"); };
const key = (groupId: string, userId: string) => ({ groupId_userId: { groupId, userId } });

async function memberOf(groupId: string, userId: string) {
  const m = await db.groupMember.findUnique({ where: key(groupId, userId) });
  if (!m) throw new HttpError(404, "Member not found");
  return m;
}

/** Call after anyone leaves: drop empty groups and never leave a group unmanaged. */
export async function settleGroup(tx: Prisma.TransactionClient, groupId: string, stepping?: string) {
  const members = await tx.groupMember.findMany({ where: { groupId }, orderBy: [{ joinedAt: "asc" }, { userId: "asc" }] });
  if (!members.length) await tx.group.delete({ where: { id: groupId } });
  else if (!members.some(can.isManager))
    await tx.groupMember.update({ where: key(groupId, (members.find(m => m.userId !== stepping) ?? members[0]).userId), data: { role: "CO_ORGANIZER" } });
}

export const groups = Router();
groups.use(requireAuth);

groups.get("/", async (req, res) => {
  res.json(await db.group.findMany({
    where: { members: { some: { userId: req.user!.id } } },
    include: {
      _count: { select: { members: true } },
      hangouts: { where: { status: "UPCOMING" }, orderBy: { dateTime: "asc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  }));
});

groups.post("/", async (req, res) => {
  const me = req.user!.id;
  const body = z.object({
    name: z.string().trim().min(1).max(80),
    type: z.enum(["PERSISTENT", "DISPOSABLE"]),
    noOrganizer: z.boolean().default(false),
    memberIds: z.array(z.string()).max(50).default([]),
    coOrganizerIds: z.array(z.string()).default([]),
    hangout: hangoutInput,
  }).parse(req.body);
  const ids = [...new Set(body.memberIds)].filter(id => id !== me);
  if (body.coOrganizerIds.some(id => !ids.includes(id))) throw new HttpError(400, "Co-organizers must be members");
  if (!(await Promise.all(ids.map(id => areFriends(me, id)))).every(Boolean))
    throw new HttpError(403, "You can only add friends");

  res.status(201).json(await db.group.create({ data: {
    name: body.name, type: body.type, createdById: me,
    members: { create: [
      { userId: me, role: body.noOrganizer ? "CO_ORGANIZER" : "ORGANIZER" },
      ...ids.map(userId => ({ userId, role: body.coOrganizerIds.includes(userId) ? "CO_ORGANIZER" as const : "FRIEND" as const })),
    ] },
    hangouts: { create: { ...body.hangout, createdById: me } },
  } }));
});

groups.get("/:groupId", inGroup, async (req, res) => {
  res.json({
    ...req.group, myRole: req.member!.role,
    members: await db.groupMember.findMany({ where: { groupId: req.group!.id }, include: { user: { select: publicUser } } }),
    hangouts: await db.hangout.findMany({ where: { groupId: req.group!.id }, orderBy: { dateTime: "asc" } }),
  });
});

groups.post("/:groupId/hangouts", inGroup, activeGroup, async (req, res) => {
  if (req.group!.type !== "PERSISTENT") throw new HttpError(409, "A disposable group has a single hangout");
  res.status(201).json(await db.hangout.create({
    data: { ...hangoutInput.parse(req.body), groupId: req.group!.id, createdById: req.user!.id },
  }));
});

groups.post("/:groupId/members", inGroup, activeGroup, async (req, res) => {
  const { userId } = z.object({ userId: z.string() }).parse(req.body);
  allow(can.canAddMember(req.member!, await areFriends(req.user!.id, userId)));
  res.status(201).json(await db.groupMember.create({ data: { groupId: req.group!.id, userId } }));
});

groups.patch("/:groupId/members/:userId", inGroup, activeGroup, async (req, res) => {
  const { role } = z.object({ role: z.enum(["CO_ORGANIZER", "FRIEND"]) }).parse(req.body);
  const target = await memberOf(req.group!.id, String(req.params.userId));
  allow(role === "FRIEND" ? can.canDemote(req.member!, target) : can.canPromote(req.member!, target));
  await db.$transaction(async tx => {
    await tx.groupMember.update({ where: key(target.groupId, target.userId), data: { role } });
    await settleGroup(tx, target.groupId, target.userId);
  });
  res.sendStatus(204);
});

groups.delete("/:groupId/members/:userId", inGroup, activeGroup, async (req, res) => {
  const target = await memberOf(req.group!.id, String(req.params.userId));
  allow(can.canRemove(req.member!, target));
  await db.groupMember.delete({ where: key(target.groupId, target.userId) });
  res.sendStatus(204);
});

groups.post("/:groupId/leave", inGroup, async (req, res) => {
  const { action, newOrganizerId } = z.object({
    action: z.enum(["transfer", "no_organizer", "archive", "delete"]).optional(),
    newOrganizerId: z.string().optional(),
  }).parse(req.body ?? {});
  const me = req.member!;
  const organizer = !can.canLeaveDirectly(me);
  if (organizer && !action) throw new HttpError(409, "Choose: transfer, no_organizer, archive or delete");
  if (!organizer && action) throw new HttpError(403, "Only the organizer can do that");
  const heir = action === "transfer" ? await memberOf(me.groupId, newOrganizerId ?? "") : null;
  if (heir) allow(can.canTransferOrganizer(me, heir));

  await db.$transaction(async tx => {
    if (action === "delete") { await tx.group.delete({ where: { id: me.groupId } }); return; }
    await tx.groupMember.delete({ where: key(me.groupId, me.userId) }); // frees the organizer slot
    if (heir) await tx.groupMember.update({ where: key(heir.groupId, heir.userId), data: { role: "ORGANIZER" } });
    if (action === "archive") await tx.group.update({ where: { id: me.groupId }, data: { status: "ARCHIVED" } });
    await settleGroup(tx, me.groupId);
  }, { isolationLevel: "Serializable" });
  res.sendStatus(204);
});

groups.post("/:groupId/restore", inGroup, async (req, res) => {
  await db.group.update({ where: { id: req.group!.id }, data: { status: "ACTIVE" } });
  res.sendStatus(204);
});
