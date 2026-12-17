import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { z, ZodError } from "zod";
import { db } from "../db";
import { env } from "../env";
import { HttpError } from "../middleware/errors";
import { userFromToken } from "../middleware/requireAuth";
import { areFriends } from "../routes/friends";

let io: Server | undefined;
const room = (userId: string) => `user:${userId}`;
export const disconnectUser = (userId: string) => io?.in(room(userId)).disconnectSockets(true);

const content = z.string().trim().min(1).max(2000);
const before = z.string().datetime().optional();
const sender = { select: { id: true, username: true, avatarUrl: true } };
const page = (cursor?: string) => ({
  where: cursor ? { createdAt: { lt: new Date(cursor) } } : {},
  orderBy: { createdAt: "desc" as const }, take: 50,
});

async function membership(groupId: string, userId: string) {
  const m = await db.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } }, include: { group: true },
  });
  if (!m) throw new HttpError(404, "Group not found");
  return m;
}

function register(socket: Socket, me: string) {
  let recent: number[] = [];
  const throttle = () => {
    recent = recent.filter(t => t > Date.now() - 10_000);
    if (recent.length >= 20) throw new HttpError(429, "Slow down");
    recent.push(Date.now());
  };
  // Every event answers through its acknowledgement: { data } or { error }
  const on = (event: string, handler: (payload: unknown) => Promise<unknown>) =>
    socket.on(event, async (payload: unknown, ack?: unknown) => {
      const reply = typeof ack === "function" ? ack : () => {};
      try {
        reply({ data: await handler(payload) });
      } catch (err) {
        const known = err instanceof HttpError || err instanceof ZodError;
        if (!known) console.error(err);
        reply({ error: err instanceof HttpError ? err.message : known ? "Invalid message" : "Server error" });
      }
    });

  on("dm:history", async p => {
    const { userId, before: cursor } = z.object({ userId: z.string(), before }).parse(p);
    const q = page(cursor);
    const rows = await db.directMessage.findMany({
      ...q,
      where: { ...q.where, OR: [{ senderId: me, recipientId: userId }, { senderId: userId, recipientId: me }] },
      include: { sender },
    });
    return rows.reverse();
  });

  on("dm:send", async p => {
    throttle();
    const data = z.object({ userId: z.string(), content }).parse(p);
    if (!(await areFriends(me, data.userId))) throw new HttpError(403, "You can only message friends");
    const message = await db.directMessage.create({
      data: { senderId: me, recipientId: data.userId, content: data.content }, include: { sender },
    });
    io!.to([room(me), room(data.userId)]).emit("dm:message", message);
    return message;
  });

  on("group:history", async p => {
    const { groupId, before: cursor } = z.object({ groupId: z.string(), before }).parse(p);
    await membership(groupId, me);
    const q = page(cursor);
    const rows = await db.groupMessage.findMany({ ...q, where: { ...q.where, groupId }, include: { sender } });
    return rows.reverse();
  });

  on("group:send", async p => {
    throttle();
    const data = z.object({ groupId: z.string(), content }).parse(p);
    const { group } = await membership(data.groupId, me);
    if (group.status !== "ACTIVE") throw new HttpError(409, "Group is archived");
    const message = await db.groupMessage.create({ data: { ...data, senderId: me }, include: { sender } });
    // Recipients are read at send time, so removed members stop receiving at once
    const members = await db.groupMember.findMany({ where: { groupId: data.groupId }, select: { userId: true } });
    io!.to(members.map(m => room(m.userId))).emit("group:message", message);
    return message;
  });
}

export function attachSockets(server: HttpServer) {
  io = new Server(server, { cors: { origin: env.CLIENT_URL }, maxHttpBufferSize: 20_000 });
  io.use(async (socket, next) => {
    try {
      socket.data.userId = (await userFromToken(String(socket.handshake.auth.token))).id;
      next();
    } catch {
      next(new Error("Sign in required"));
    }
  });
  io.on("connection", socket => {
    socket.join(room(socket.data.userId));
    register(socket, socket.data.userId);
  });
}
