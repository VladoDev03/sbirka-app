import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, Group, Person } from "../api";
import { HangoutFields, readHangout, when } from "../hangoutForm";

export default function Groups() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [friends, setFriends] = useState<Person[]>([]);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api<Group[]>("/groups").then(setGroups).catch(e => setError(e.message));
    api<{ state: string; user: Person }[]>("/friends").then(l => setFriends(l.filter(x => x.state === "friends").map(x => x.user))).catch(e => setError(e.message));
  }, []);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const memberIds = f.getAll("member").map(String);
    try {
      const g = await api<Group>("/groups", "POST", {
        name: f.get("name"), type: f.get("type"), noOrganizer: f.has("noOrganizer"),
        memberIds, coOrganizerIds: f.getAll("co").map(String).filter(id => memberIds.includes(id)),
        hangout: readHangout(f),
      });
      navigate(`/groups/${g.id}`);
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <>
      <div className="flex justify-between items-start">
        <h1>Hangouts</h1>
        <button className="btn" onClick={() => dialog.current?.showModal()}>New hangout</button>
      </div>
      {!groups.length && <p>No groups yet. Start your first hangout.</p>}
      {(["ACTIVE", "ARCHIVED"] as const).map(status => {
        const rows = groups.filter(g => g.status === status);
        return !!rows.length && (
          <section key={status}>
            <h2>{status === "ACTIVE" ? "Active" : "Archived"}</h2>
            {rows.map(g => (
              <Link key={g.id} to={`/groups/${g.id}`} className="block border-b border-ink/10 py-3">
                <b>{g.name}</b>
                <span className="block text-ink/60">{g.hangouts[0] ? `${g.hangouts[0].location}, ${when(g.hangouts[0].dateTime)}` : "Nothing planned"}</span>
              </Link>
            ))}
          </section>
        );
      })}
      <dialog ref={dialog} className="m-auto w-[min(28rem,95vw)] rounded-lg p-5 bg-paper text-ink backdrop:bg-ink/50">
        <form onSubmit={create} className="space-y-3">
          <h2 className="!mt-0">New hangout</h2>
          <label className="block">Group name<input name="name" required maxLength={80} /></label>
          <HangoutFields />
          <label className="block">Group type
            <select name="type" className="block w-full rounded-md border border-ink/25 bg-white p-2">
              <option value="PERSISTENT">Persistent: stays open for more hangouts</option>
              <option value="DISPOSABLE">Disposable: archived after this one</option>
            </select>
          </label>
          <label className="flex gap-2"><input type="checkbox" name="noOrganizer" className="!w-auto" />No single organizer (Co-organizers & Friends only)</label>
          <fieldset>
            <legend>Invite friends</legend>
            {!friends.length && <p className="text-ink/60">Add friends first to invite them.</p>}
            {friends.map(p => (
              <div key={p.id} className="flex gap-4 py-1">
                <label className="flex-1 flex gap-2"><input type="checkbox" name="member" value={p.id} className="!w-auto" />{p.firstName} {p.lastName}</label>
                <label className="flex gap-2"><input type="checkbox" name="co" value={p.id} className="!w-auto" />Co-organizer</label>
              </div>
            ))}
          </fieldset>
          {error && <p role="alert" className="text-brick">{error}</p>}
          <div className="flex gap-2">
            <button className="btn">Create hangout</button>
            <button type="button" className="btn-quiet" onClick={() => dialog.current?.close()}>Close</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
