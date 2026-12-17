import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { getSocket, request } from "./socket";

type Message = { id: string; content: string; createdAt: string; senderId: string | null; recipientId?: string; groupId?: string; sender: { username: string } | null };

const merge = (a: Message[], b: Message[]) =>
  [...new Map([...a, ...b].map(m => [m.id, m])).values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt));

/** Mount with key={id} so each conversation starts empty. */
export function Chat({ kind, id, readOnly }: { kind: "dm" | "group"; id: string; readOnly?: string }) {
  const me = useAuth().user!.id;
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [older, setOlder] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const target = kind === "dm" ? { userId: id } : { groupId: id };

  const load = useCallback(async (before?: string) => {
    try {
      const rows = await request<Message[]>(`${kind}:history`, { ...(kind === "dm" ? { userId: id } : { groupId: id }), before });
      setMessages(old => merge(old, rows));
      setOlder(rows.length === 50);
      setError("");
    } catch (e) { setError((e as Error).message); }
  }, [kind, id]);

  useEffect(() => {
    const socket = getSocket();
    const onMessage = (m: Message) => {
      const mine = kind === "group" ? m.groupId === id
        : (m.senderId === id && m.recipientId === me) || (m.senderId === me && m.recipientId === id);
      if (mine) setMessages(old => merge(old, [m]));
    };
    const onConnect = () => { load(); }; // also refills anything missed while offline
    socket.on(`${kind}:message`, onMessage).on("connect", onConnect);
    load();
    return () => { socket.off(`${kind}:message`, onMessage).off("connect", onConnect); };
  }, [kind, id, me, load]);

  const newest = messages[messages.length - 1]?.id;
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [newest]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    try { await request(`${kind}:send`, { ...target, content: text }); setText(""); setError(""); }
    catch (err) { setError((err as Error).message); }
  }

  return (
    <div>
      <ul className="h-80 overflow-y-auto rounded-lg bg-white p-3 space-y-2">
        {older && <li><button className="underline" onClick={() => load(messages[0].createdAt)}>Load earlier messages</button></li>}
        {!messages.length && <li className="text-ink/60">No messages yet.</li>}
        {messages.map(m => (
          <li key={m.id} className={m.senderId === me ? "text-right" : ""}>
            <span className={`inline-block max-w-[85%] rounded-2xl px-3 py-2 text-left break-words ${m.senderId === me ? "bg-marigold" : "bg-paper"}`}>{m.content}</span>
            <span className="block text-xs text-ink/60">{m.sender?.username ?? "Deleted user"}, {new Date(m.createdAt).toLocaleString()}</span>
          </li>
        ))}
        <li ref={end} />
      </ul>
      {error && <p role="alert" className="text-brick">{error}</p>}
      {readOnly ? <p className="mt-2 text-ink/60">{readOnly}</p> : (
        <form onSubmit={send} className="flex gap-2 mt-2">
          <input aria-label="Message" placeholder="Write a message" maxLength={2000} value={text} onChange={e => setText(e.target.value)} />
          <button className="btn">Send</button>
        </form>
      )}
    </div>
  );
}
