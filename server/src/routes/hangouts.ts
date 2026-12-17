import { Router } from "express";
import { z } from "zod";
import { db } from "../db";
import { isManager } from "../domain/groupPermissions";
import { HttpError } from "../middleware/errors";
import { requireAuth } from "../middleware/requireAuth";

export const futureDate = z.string().datetime({ offset: true }).pipe(z.coerce.date())
  .refine(d => d > new Date(), "must be in the future");

export const hangoutInput = z.object({
  location: z.string().trim().min(1).max(200),
  dateTime: futureDate.optional(),
  description: z.string().trim().max(1000).optional(),
});

export const hangouts = Router();
hangouts.use(requireAuth);

hangouts.patch("/:id", async (req, res) => {
  const { status, dateTime } = z.object({
    status: z.enum(["COMPLETED", "CANCELLED"]).optional(),
    dateTime: futureDate.optional(),
  }).refine(b => b.status || b.dateTime, "Nothing to change").parse(req.body);
  const h = await db.hangout.findUnique({
    where: { id: String(req.params.id) },
    include: { group: { include: { members: { where: { userId: req.user!.id } } } } },
  });
  const me = h?.group.members[0];
  if (!h || !me) throw new HttpError(404, "Hangout not found");
  if (dateTime && !isManager(me)) throw new HttpError(403, "Only organizers and co-organizers can set the date");
  if (status && !isManager(me) && h.createdById !== me.userId) throw new HttpError(403, "Not allowed");
  if (h.group.status !== "ACTIVE" || h.status !== "UPCOMING") throw new HttpError(409, "Hangout can no longer change");

  await db.$transaction(async tx => {
    await tx.hangout.update({ where: { id: h.id }, data: { status, dateTime } });
    if (status === "COMPLETED" && h.group.type === "DISPOSABLE")
      await tx.group.update({ where: { id: h.groupId }, data: { status: "ARCHIVED" } });
  });
  res.sendStatus(204);
});

/** A disposable hangout counts as having taken place 12 hours after it starts. */
export async function sweepPastHangouts() {
  const due = await db.hangout.findMany({
    where: { status: "UPCOMING", dateTime: { lt: new Date(Date.now() - 12 * 3600_000) }, group: { type: "DISPOSABLE" } },
    select: { id: true, groupId: true },
  });
  if (!due.length) return;
  await db.$transaction([
    db.hangout.updateMany({ where: { id: { in: due.map(h => h.id) } }, data: { status: "COMPLETED" } }),
    db.group.updateMany({ where: { id: { in: due.map(h => h.groupId) } }, data: { status: "ARCHIVED" } }),
  ]);
}
