import { FormEvent, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, GroupDetail, Person, Role } from "../api";
import { useAuth } from "../auth";
import { Avatar } from "../Avatar";
import { HangoutFields, readHangout, when } from "../hangoutForm";
import { Chat } from "../Chat";

const roleName: Record<Role, string> = { ORGANIZER: "Organizer", CO_ORGANIZER: "Co-organizer", FRIEND: "Friend" };

export default function Group() {
  const { id } = useParams();
  const me = useAuth().user!.id;
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [friends, setFriends] = useState<Person[]>([]);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState("");

  const load = useCallback(() => api<GroupDetail>(`/groups/${id}`).then(setGroup).catch(e => setError(e.message)), [id]);
  useEffect(() => {
    load();
    api<{ state: string; user: Person }[]>("/friends").then(l => setFriends(l.filter(x => x.state === "friends").map(x => x.user))).catch(() => { });
  }, [load]);
  if (!group) return <p>{error || "Loading…"}</p>;

  const act = async (path: string, method: string, body?: unknown) => {
    setError("");
    try { await api(path, method, body); await load(); return true; }
    catch (e) { setError((e as Error).message); return false; }
  };
  const base = `/groups/${group.id}`;
  const active = group.status === "ACTIVE";
  const organizer = group.myRole === "ORGANIZER";
  const manager = group.myRole !== "FRIEND";
  const invitable = friends.filter(f => !group.members.some(m => m.userId === f.id));

  async function leave(body: object) {
    try { await api(`${base}/leave`, "POST", body); navigate("/groups"); }
    catch (e) { setError((e as Error).message); }
  }
  async function addHangout(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await act(`${base}/hangouts`, "POST", readHangout(new FormData(form)))) form.reset();
  }

  return (
    <>
      <h1>{group.name}</h1>
      <p>{group.type === "PERSISTENT" ? "Persistent group" : "Disposable group"}{!active && ", archived"}</p>
      {!active && <button className="btn mt-2" onClick={() => act(`${base}/restore`, "POST")}>Restore group</button>}
      {error && <p role="alert" className="text-brick mt-2">{error}</p>}

      <h2>Hangout history</h2>
      <ul className="space-y-2">{group.hangouts.map(h => (
        <li key={h.id} className="flex rounded-lg bg-white overflow-hidden">
          <div className={`w-16 grid place-content-center font-display text-3xl text-center ${h.status === "UPCOMING" ? "bg-marigold" : "bg-ink/10"}`}>{h.dateTime ? new Date(h.dateTime).getDate() : "?"}</div>
          <div className="p-3 flex-1">
            <b className={h.status === "CANCELLED" ? "line-through" : ""}>{h.location}</b>
            <p>{when(h.dateTime)}, {h.status.toLowerCase()}</p>
            {h.description && <p className="text-ink/60">{h.description}</p>}
            {active && manager && h.status === "UPCOMING" && (
              <form className="flex flex-wrap gap-2 my-2" onSubmit={e => {
                e.preventDefault();
                const v = new FormData(e.currentTarget).get("dateTime");
                act(`/hangouts/${h.id}`, "PATCH", { dateTime: new Date(String(v)).toISOString() });
              }}>
                <input type="datetime-local" name="dateTime" required aria-label="Date and time" className="!w-auto" />
                <button className="btn-quiet">{h.dateTime ? "Change date" : "Set date"}</button>
              </form>
            )}
            {active && h.status === "UPCOMING" && (manager || h.createdById === me) && (
              <p className="flex gap-3 underline">
                <button onClick={() => act(`/hangouts/${h.id}`, "PATCH", { status: "COMPLETED" })}>Mark completed</button>
                <button onClick={() => confirm("Cancel this hangout?") && act(`/hangouts/${h.id}`, "PATCH", { status: "CANCELLED" })}>Cancel hangout</button>
              </p>
            )}
          </div>
        </li>
      ))}</ul>
      {active && group.type === "PERSISTENT" && (
        <details className="mt-3">
          <summary className="cursor-pointer">Plan another hangout</summary>
          <form onSubmit={addHangout} className="space-y-2 mt-2"><HangoutFields /><button className="btn">Add hangout</button></form>
        </details>
      )}

      <h2>Group chat</h2>
      <Chat key={group.id} kind="group" id={group.id} readOnly={active ? undefined : "Restore the group to send messages."} />

      <h2>Members</h2>
      <ul>{group.members.map(m => {
        const self = m.userId === me;
        const path = `${base}/members/${m.userId}`;
        return (
          <li key={m.userId} className="flex flex-wrap items-center gap-2 border-b border-ink/10 py-2">
            <Avatar person={m.user} />
            <span className="flex-1"><b>{m.user.firstName} {m.user.lastName}</b><span className="block text-ink/60">{roleName[m.role]}</span></span>
            {active && manager && m.role === "FRIEND" && <button className="btn-quiet" onClick={() => act(path, "PATCH", { role: "CO_ORGANIZER" })}>Make co-organizer</button>}
            {active && m.role === "CO_ORGANIZER" && (organizer || self) && <button className="btn-quiet" onClick={() => act(path, "PATCH", { role: "FRIEND" })}>{self ? "Step down" : "Make friend"}</button>}
            {active && !self && (organizer || (manager && m.role === "FRIEND")) && <button className="btn-quiet" onClick={() => confirm(`Remove ${m.user.firstName}?`) && act(path, "DELETE")}>Remove</button>}
          </li>
        );
      })}</ul>
      {active && manager && !!invitable.length && (
        <select aria-label="Add a friend" value="" onChange={e => act(`${base}/members`, "POST", { userId: e.target.value })} className="mt-3 rounded-md border border-ink/25 bg-white p-2">
          <option value="" disabled>Add a friend…</option>
          {invitable.map(f => <option key={f.id} value={f.id}>{f.firstName} {f.lastName}</option>)}
        </select>
      )}

      <h2>Leave group</h2>
      {organizer ? (
        <div className="flex flex-wrap gap-2">
          <select aria-label="How to leave" value={leaving} onChange={e => setLeaving(e.target.value)} className="rounded-md border border-ink/25 bg-white p-2">
            <option value="">Choose what happens…</option>
            {group.members.filter(m => m.userId !== me).map(m => <option key={m.userId} value={m.userId}>Make {m.user.firstName} organizer</option>)}
            <option value="no_organizer">Continue with no organizer</option>
            <option value="archive">Archive the group</option>
            <option value="delete">Delete the group and its history</option>
          </select>
          <button className="btn-quiet" disabled={!leaving} onClick={() => confirm("Are you sure?") && leave(["no_organizer", "archive", "delete"].includes(leaving) ? { action: leaving } : { action: "transfer", newOrganizerId: leaving })}>Confirm</button>
        </div>
      ) : <button className="btn-quiet" onClick={() => confirm("Leave this group?") && leave({})}>Leave group</button>}
    </>
  );
}
