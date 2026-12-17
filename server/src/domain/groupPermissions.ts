import type { GroupRole } from "@prisma/client";

export type Member = { userId: string; role: GroupRole };

export const isManager = (a: Member) => a.role !== "FRIEND";

/** Caller must also check that the target is not already a member. */
export const canAddMember = (actor: Member, isAcceptedFriend: boolean) =>
  isManager(actor) && isAcceptedFriend;

export const canPromote = (actor: Member, target: Member) =>
  isManager(actor) && target.role === "FRIEND";

export const canDemote = (actor: Member, target: Member) =>
  target.role === "CO_ORGANIZER" &&
  (actor.role === "ORGANIZER" || actor.userId === target.userId);

export function canRemove(actor: Member, target: Member) {
  if (actor.userId === target.userId) return false; // use "leave"
  if (actor.role === "ORGANIZER") return target.role !== "ORGANIZER";
  return actor.role === "CO_ORGANIZER" && target.role === "FRIEND";
}

export const canLeaveDirectly = (actor: Member) => actor.role !== "ORGANIZER";

export const canTransferOrganizer = (actor: Member, target: Member) =>
  actor.role === "ORGANIZER" && actor.userId !== target.userId;
