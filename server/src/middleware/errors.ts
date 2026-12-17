import { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { JsonWebTokenError, TokenExpiredError } from "jsonwebtoken";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = err.status ?? 500;
  let message: string = err.message;
  if (err instanceof ZodError) { status = 400; message = err.issues.map(i => `${i.path.join(".")} ${i.message}`).join("; "); }
  else if (err instanceof JsonWebTokenError || err instanceof TokenExpiredError) { status = 401; message = "Invalid or expired token"; }
  else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") { status = 409; message = "Already exists"; }
  else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") { status = 409; message = "Please try again"; }
  if (status >= 500) { console.error(err); message = "Server error"; }
  res.status(status).json({ error: message });
};
