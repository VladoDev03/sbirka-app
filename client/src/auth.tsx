import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { api, Me, token } from "./api";
import { closeSocket } from "./socket";

type Session = { token: string; user: Me };
type Auth = { user: Me | null; setUser: (u: Me) => void; signIn: (s: Session) => void; signOut: () => void };
const Context = createContext<Auth>(null!);
export const useAuth = () => useContext(Context);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Google sign-in returns the token in the URL fragment
    const fromGoogle = location.pathname === "/auth" && new URLSearchParams(location.hash.slice(1)).get("token");
    if (fromGoogle) { token.set(fromGoogle); history.replaceState(null, "", "/"); }
    if (!token.get()) return setLoading(false);
    api<Me>("/auth/me").then(setUser).catch(token.clear).finally(() => setLoading(false));
  }, []);

  const signIn = (s: Session) => { token.set(s.token); setUser(s.user); };
  const signOut = () => { closeSocket(); token.clear(); setUser(null); };
  if (loading) return <p className="p-8">Loading…</p>;
  return <Context.Provider value={{ user, setUser, signIn, signOut }}>{children}</Context.Provider>;
}
