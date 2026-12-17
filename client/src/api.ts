export type Person = { id: string; username: string; firstName: string; lastName: string; avatarUrl: string | null };
export type Me = Person & { email: string; age: number; role: "FRIEND" | "ADMIN" };

export const token = {
  get: () => localStorage.getItem("token"),
  set: (t: string) => localStorage.setItem("token", t),
  clear: () => localStorage.removeItem("token"),
};

export async function api<T = void>(path: string, method = "GET", body?: unknown): Promise<T> {
  const t = token.get();
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(t && { Authorization: `Bearer ${t}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed. Try again.");
  return data;
}

export type Role = "ORGANIZER" | "CO_ORGANIZER" | "FRIEND";
export type Hangout = { id: string; location: string; dateTime: string | null; description: string | null; status: "UPCOMING" | "COMPLETED" | "CANCELLED"; createdById: string | null };
export type Group = { id: string; name: string; type: "PERSISTENT" | "DISPOSABLE"; status: "ACTIVE" | "ARCHIVED"; hangouts: Hangout[] };
export type GroupDetail = Group & { myRole: Role; members: { userId: string; role: Role; user: Person }[] };
