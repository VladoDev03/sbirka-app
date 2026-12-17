import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";

export const adminRequests = Router();
adminRequests.use(requireAuth);

adminRequests.get("/mine", async (req, res) => {
  res.json(await db.adminRequest.findFirst({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" } }));
});

// A second pending request hits the partial unique index and returns 409
adminRequests.post("/", requireRole("FRIEND"), async (req, res) => {
  res.status(201).json(await db.adminRequest.create({ data: { userId: req.user!.id } }));
});
