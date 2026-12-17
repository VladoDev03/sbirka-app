import { useCallback, useEffect, useState } from "react";
import { api, Me } from "../api";
import { useAuth } from "../auth";

type Request = { id: string; user: Me };
type AdminGroup = { id: string; name: string; type: string; status: string; _count: { members: number; hangouts: number } };

export default function Admin() {
  const me = useAuth().user!.id;
  const [requests, setRequests] = useState<Request[]>([]);
  const [users, setUsers] = useState<Me[]>([]);
  const [groups, setGroups] = useState<AdminGroup[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => Promise.all([
    api<Request[]>("/admin/requests").then(setRequests),
    api<Me[]>("/admin/users").then(setUsers),
    api<AdminGroup[]>("/admin/groups").then(setGroups),
  ]).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const act = async (path: string, method: string) => {
    setError("");
    try { await api(path, method); } catch (e) { setError((e as Error).message); }
    load();
  };
  const row = "flex flex-wrap items-center gap-2 border-b border-ink/10 py-2";

  return (
    <>
      <h1>Admin</h1>
      {error && <p role="alert" className="text-brick">{error}</p>}
      <h2>Admin requests</h2>
      {!requests.length && <p className="text-ink/60">No requests to review.</p>}
      <ul>{requests.map(r => (
        <li key={r.id} className={row}>
          <span className="flex-1">{r.user.firstName} {r.user.lastName} (@{r.user.username})</span>
          <button className="btn" onClick={() => act(`/admin/requests/${r.id}/approve`, "POST")}>Approve</button>
          <button className="btn-quiet" onClick={() => act(`/admin/requests/${r.id}/reject`, "POST")}>Reject</button>
        </li>
      ))}</ul>
      <h2>Users</h2>
      <ul>{users.map(u => (
        <li key={u.id} className={row}>
          <span className="flex-1 min-w-0 break-words"><b>@{u.username}</b>, {u.role === "ADMIN" ? "admin" : "friend"}<span className="block text-ink/60">{u.firstName} {u.lastName}, {u.age}, {u.email}</span></span>
          {u.id !== me && <button className="btn-quiet" onClick={() => confirm(`Delete @${u.username}? This cannot be undone.`) && act(`/admin/users/${u.id}`, "DELETE")}>Delete</button>}
        </li>
      ))}</ul>
      <h2>Groups</h2>
      <ul>{groups.map(g => (
        <li key={g.id} className={row}>
          <span className="flex-1"><b>{g.name}</b><span className="block text-ink/60">{g.type.toLowerCase()}, {g.status.toLowerCase()}, members: {g._count.members}, hangouts: {g._count.hangouts}</span></span>
        </li>
      ))}</ul>
    </>
  );
}
