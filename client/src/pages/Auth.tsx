import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, Me } from "../api";
import { useAuth } from "../auth";

const labels: Record<string, string> = { email: "Email", password: "Password", username: "Username", firstName: "First name", lastName: "Last name", age: "Age", avatarUrl: "Picture link (optional, https)" };
const profile = ["username", "firstName", "lastName", "age", "avatarUrl"];

export default function Auth({ onboarding = false }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState(search.includes("email_in_use") ? "That email already has an account. Sign in with your password." : "");
  const [onboardingToken] = useState(() => new URLSearchParams(hash.slice(1)).get("token"));
  const fields = onboarding ? profile : register ? ["email", "password", ...profile] : ["email", "password"];

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget));
    if (data.age) data.age = Number(data.age);
    if (!data.avatarUrl) delete data.avatarUrl;
    try {
      const path = onboarding ? "/auth/google/complete" : register ? "/auth/register" : "/auth/login";
      signIn(await api<{ token: string; user: Me }>(path, "POST", onboarding ? { ...data, onboardingToken } : data));
      navigate("/");
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <main className="min-h-screen md:grid md:grid-cols-2">
      <header className="bg-marigold p-8 flex flex-col justify-end">
        <p className="font-display text-8xl md:text-[11rem] leading-none">Сбирка</p>
        <p className="text-xl">Pick a place, pick a time, bring your friends.</p>
      </header>
      <form onSubmit={submit} className="w-full max-w-sm mx-auto self-center p-6 space-y-3">
        <h1>{onboarding ? "Finish your profile" : register ? "Create account" : "Sign in"}</h1>
        {fields.map(f => (
          <label key={f} className="block">{labels[f]}
            <input name={f} required={f !== "avatarUrl"}
              type={f === "password" || f === "email" ? f : f === "age" ? "number" : f === "avatarUrl" ? "url" : "text"}
              {...(f === "age" && { min: 13, max: 120 })} {...(f === "password" && register && { minLength: 8 })} />
          </label>
        ))}
        {error && <p role="alert" className="text-brick">{error}</p>}
        <button className="btn w-full">{onboarding ? "Finish" : register ? "Create account" : "Sign in"}</button>
        {!onboarding && <>
          <a className="btn-quiet block text-center" href="/api/auth/google">Continue with Google</a>
          <button type="button" className="underline" onClick={() => { setRegister(!register); setError(""); }}>
            {register ? "I already have an account" : "Create an account"}
          </button>
        </>}
      </form>
    </main>
  );
}
