import { RequestHandler } from "express";
import { UserRole } from "@prisma/client";
import { HttpError } from "./errors";

export const requireRole = (role: UserRole): RequestHandler => (req, _res, next) => {
  if (req.user!.role !== role) throw new HttpError(403, "Not allowed");
  next();
};
