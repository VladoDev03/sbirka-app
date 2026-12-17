import { FormEvent, useEffect, useState } from "react";
import { api, Me } from "../api";
import { useAuth } from "../auth";
import { Avatar } from "../Avatar";

export default function Profile() {
  const { user, setUser } = useAuth();
  const me = user!;
  const [url, setUrl] = useState(me.avatarUrl ?? "");
  const [note, setNote] = useState("");
  const [request, setRequest] = useState<{ status: string } | null>(null);
  const run = (p: Promise<unknown>) => p.catch(e => setNote(e.message));
  useEffect(() => { run(api<{ status: string } | null>("/admin-requests/mine").then(setRequest)); }, []);

  const save = (e: FormEvent) => {
    e.preventDefault();
    run(api<Me>("/users/me", "PATCH", { avatarUrl: url || null }).then(u => { setUser(u); setNote("Picture saved."); }));
  };

  return (
    <>
      <h1>Your profile</h1>
      <Avatar person={me} size="size-24" />
      <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        {([["Username", me.username], ["Name", `${me.firstName} ${me.lastName}`], ["Age", me.age], ["Email", me.email]] as const)
          .map(([k, v]) => <div key={k} className="contents"><dt className="text-ink/60">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <form onSubmit={save} className="space-y-2">
        <label className="block">Picture link<input type="url" value={url} onChange={e => setUrl(e.target.value)} /></label>
        <button className="btn">Save picture</button>
      </form>
      <p role="status" className="mt-2">{note}</p>
      {me.role === "FRIEND" && (request?.status === "PENDING"
        ? <p className="mt-6">Your admin request is waiting for review.</p>
        : <button className="btn-quiet mt-6" onClick={() => run(api<{ status: string }>("/admin-requests", "POST").then(setRequest))}>Ask to become an admin</button>)}
    </>
  );
}
