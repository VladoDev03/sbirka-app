import { useEffect, useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import { api, Person } from "../api";
import { Chat } from "../Chat";

export default function Messages() {
  const { userId } = useParams();
  const [friends, setFriends] = useState<Person[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ state: string; user: Person }[]>("/friends")
      .then(l => setFriends(l.filter(x => x.state === "friends").map(x => x.user))).catch(e => setError(e.message));
  }, []);

  return (
    <>
      <h1>Messages</h1>
      {error && <p role="alert" className="text-brick">{error}</p>}
      {friends && !friends.length && <p>Add a friend to start a conversation.</p>}
      <nav className="flex flex-wrap gap-2 mb-4">
        {friends?.map(f => <NavLink key={f.id} to={`/messages/${f.id}`} className="btn-quiet aria-[current=page]:bg-marigold">{f.firstName} {f.lastName}</NavLink>)}
      </nav>
      {userId && friends && (
        <Chat key={userId} kind="dm" id={userId} readOnly={friends.some(f => f.id === userId) ? undefined : "You can only message friends."} />
      )}
    </>
  );
}
