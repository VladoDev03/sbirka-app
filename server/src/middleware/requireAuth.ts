import { RequestHandler } from "express";
import { User } from "@prisma/client";
import { verify } from "../auth/jwt";
import { db } from "../db";
import { HttpError } from "./errors";

declare global { namespace Express { interface Request { user?: User } } }

export async function userFromToken(token: string) {
  const { sub } = verify("access", token);
  const user = await db.user.findUnique({ where: { id: String(sub) } });
  if (!user) throw new HttpError(401, "Account no longer exists");
  return user;
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) throw new HttpError(401, "Sign in required");
  req.user = await userFromToken(token);
  next();
};

export const publicSelf = ({ passwordHash, googleId, ...user }: User) => user;
