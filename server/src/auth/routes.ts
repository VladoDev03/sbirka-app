import { randomBytes } from "crypto";
import bcrypt from "bcrypt";
import { Router, Response } from "express";
import rateLimit from "express-rate-limit";
import { OAuth2Client } from "google-auth-library";
import { User } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { HttpError } from "../middleware/errors";
import { publicSelf, requireAuth } from "../middleware/requireAuth";
import { sign, verify } from "./jwt";

export const avatarUrl = z.string().url().max(500).startsWith("https://");
const profile = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  age: z.number().int().min(13).max(120),
  avatarUrl: avatarUrl.optional(),
});
const email = z.string().trim().toLowerCase().email();
const password = z.string().min(8).max(72);

const session = (res: Response, user: User) =>
  res.json({ token: sign("access", { sub: user.id }, "7d"), user: publicSelf(user) });

export const auth = Router();
const limit = rateLimit({ windowMs: 15 * 60_000, limit: 30 });

auth.post("/register", limit, async (req, res) => {
  const { password: raw, ...data } = profile.extend({ email, password }).parse(req.body);
  session(res, await db.user.create({ data: { ...data, passwordHash: await bcrypt.hash(raw, 12) } }));
});

auth.post("/login", limit, async (req, res) => {
  const body = z.object({ email, password }).parse(req.body);
  const user = await db.user.findUnique({ where: { email: body.email } });
  if (!user?.passwordHash || !(await bcrypt.compare(body.password, user.passwordHash)))
    throw new HttpError(401, "Wrong email or password");
  session(res, user);
});

auth.get("/me", requireAuth, (req, res) => { res.json(publicSelf(req.user!)); });

function google() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CALLBACK_URL)
    throw new HttpError(503, "Google sign-in is not configured");
  return new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_CALLBACK_URL);
}

auth.get("/google", (req, res) => {
  const state = randomBytes(16).toString("hex");
  res.cookie("oauth_state", state, { httpOnly: true, sameSite: "lax", secure: req.secure, maxAge: 600_000 });
  res.redirect(google().generateAuthUrl({ scope: ["openid", "email", "profile"], state }));
});

auth.get("/google/callback", async (req, res) => {
  const state = /(?:^|; )oauth_state=([a-f0-9]+)/.exec(req.headers.cookie ?? "")?.[1];
  if (!state || state !== req.query.state) throw new HttpError(400, "Sign-in expired, try again");
  res.clearCookie("oauth_state");
  const client = google();
  const { tokens } = await client.getToken(String(req.query.code));
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token!, audience: env.GOOGLE_CLIENT_ID });
  const g = ticket.getPayload();
  if (!g?.email || !g.email_verified) throw new HttpError(400, "Google email is not verified");

  // Tokens go in the URL fragment so they are not sent to servers or logged.
  const back = (path: string) => res.redirect(`${env.CLIENT_URL}${path}`);
  const user = await db.user.findUnique({ where: { googleId: g.sub } });
  if (user) return back(`/auth#token=${sign("access", { sub: user.id }, "7d")}`);
  // No automatic linking: password sign-ups do not prove email ownership.
  if (await db.user.findUnique({ where: { email: g.email.toLowerCase() } })) return back("/auth?error=email_in_use");
  back(`/onboarding#token=${sign("onboarding", { googleId: g.sub, email: g.email.toLowerCase() }, "15m")}`);
});

auth.post("/google/complete", limit, async (req, res) => {
  const { onboardingToken, ...data } = profile.extend({ onboardingToken: z.string() }).parse(req.body);
  const { googleId, email } = verify("onboarding", onboardingToken);
  session(res, await db.user.create({ data: { ...data, googleId, email } }));
});
