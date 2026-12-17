import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, Person } from "../api";
import { Avatar } from "../Avatar";

type Link = { id: string; user: Person; state: "friends" | "incoming" | "outgoing" };

const Row = ({ person, children }: { person: Person; children: ReactNode }) => (
  <li className="flex items-center gap-3 border-b border-ink/10 py-3">
    <Avatar person={person} />
    <span className="flex-1 min-w-0"><b className="block truncate">{person.firstName} {person.lastName}</b>@{person.username}</span>
    {children}
  </li>
);

export default function Friends() {
  const [links, setLinks] = useState<Link[]>([]);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Person[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Link[]>("/friends").then(setLinks).catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const act = async (path: string, method: string, body?: unknown) => {
    setError("");
    try { await api(path, method, body); } catch (e) { setError((e as Error).message); }
    load();
  };
  const search = (e: FormEvent) => {
    e.preventDefault();
    api<Person[]>(`/users/search?q=${encodeURIComponent(query)}`).then(setFound).catch(err => setError(err.message));
  };
  const section = (title: string, state: Link["state"], empty: string) => {
    const rows = links.filter(l => l.state === state);
    return (
      <section>
        <h2>{title}</h2>
        {!rows.length && <p className="text-ink/60">{empty}</p>}
        <ul>{rows.map(l => (
          <Row key={l.id} person={l.user}>
            {state === "friends" && <Link className="btn" to={`/messages/${l.user.id}`}>Message</Link>}
            {state === "incoming" && <button className="btn" onClick={() => act(`/friends/${l.id}/accept`, "POST")}>Accept</button>}
            <button className="btn-quiet" onClick={() => (state !== "friends" || confirm(`Remove @${l.user.username}?`)) && act(`/friends/${l.id}`, "DELETE")}>
              {state === "incoming" ? "Decline" : state === "outgoing" ? "Cancel" : "Remove"}
            </button>
          </Row>
        ))}</ul>
      </section>
    );
  };

  return (
    <>
      <h1>Friends</h1>
      <form onSubmit={search} className="flex gap-2">
        <input aria-label="Search by username" placeholder="Search by username" minLength={2} required value={query} onChange={e => setQuery(e.target.value)} />
        <button className="btn">Search</button>
      </form>
      {error && <p role="alert" className="text-brick mt-2">{error}</p>}
      {found && !found.length && <p className="mt-2">No one matches that username.</p>}
      <ul>{found?.map(p => (
        <Row key={p.id} person={p}>
          <button className="btn" disabled={links.some(l => l.user.id === p.id)} onClick={() => act("/friends/requests", "POST", { userId: p.id })}>
            {links.some(l => l.user.id === p.id) ? "Added" : "Add friend"}
          </button>
        </Row>
      ))}</ul>
      {section("Requests for you", "incoming", "No new requests.")}
      {section("Sent requests", "outgoing", "Nothing waiting.")}
      {section("Your friends", "friends", "Search for a username to add your first friend.")}
    </>
  );
}
