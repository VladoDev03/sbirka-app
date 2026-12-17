import { createServer } from "http";
import { app } from "./app";
import { attachSockets } from "./socket";
import { env } from "./env";
import { sweepPastHangouts } from "./routes/hangouts";

const sweep = () => sweepPastHangouts().catch(console.error);
sweep();
setInterval(sweep, 5 * 60_000);
const server = createServer(app);
attachSockets(server);
server.listen(env.PORT, () => console.log(`Sbirka API on :${env.PORT}`));
