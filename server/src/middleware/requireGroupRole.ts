import { RequestHandler } from "express";
import { Group, GroupMember } from "@prisma/client";
import { db } from "../db";
import { HttpError } from "./errors";

declare global { namespace Express { interface Request { group?: Group; member?: GroupMember } } }

export const inGroup: RequestHandler = async (req, _res, next) => {
  const row = await db.groupMember.findUnique({
    where: { groupId_userId: { groupId: String(req.params.groupId), userId: req.user!.id } },
    include: { group: true },
  });
  if (!row) throw new HttpError(404, "Group not found"); // do not reveal other groups
  req.member = row;
  req.group = row.group;
  next();
};

export const activeGroup: RequestHandler = (req, _res, next) => {
  if (req.group!.status !== "ACTIVE") throw new HttpError(409, "Group is archived");
  next();
};
