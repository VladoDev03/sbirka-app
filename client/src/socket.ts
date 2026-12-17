import { io, Socket } from "socket.io-client";
import { token } from "./api";

let socket: Socket | null = null;
export const getSocket = () => (socket ??= io({ auth: cb => cb({ token: token.get() }) }));
export const closeSocket = () => { socket?.disconnect(); socket = null; };

export async function request<T>(event: string, payload: object): Promise<T> {
  const res = await getSocket().timeout(8000).emitWithAck(event, payload).catch(() => ({ error: "No connection. Try again." }));
  if (res.error) throw new Error(res.error);
  return res.data;
}
