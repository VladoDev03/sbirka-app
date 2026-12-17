import { join } from "path";
import express from "express";
import { auth } from "./auth/routes";
import { admin } from "./routes/admin";
import { adminRequests } from "./routes/adminRequests";
import { errorHandler } from "./middleware/errors";
import { friends } from "./routes/friends";
import { groups } from "./routes/groups";
import { hangouts } from "./routes/hangouts";
import { users } from "./routes/users";

export const app = express();
app.set("trust proxy", 1); // Render terminates TLS
app.use(express.json({ limit: "20kb" }));
app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
app.use("/api/auth", auth);
app.use("/api/admin", admin);
app.use("/api/admin-requests", adminRequests);
app.use("/api/users", users);
app.use("/api/friends", friends);
app.use("/api/groups", groups);
app.use("/api/hangouts", hangouts);
// In production the same service serves the built client
const client = join(__dirname, "../../client/dist");
app.use(express.static(client));
app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(join(client, "index.html")));
app.use(errorHandler);
