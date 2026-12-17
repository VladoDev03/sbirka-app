import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import Friends from "./pages/Friends";
import Messages from "./pages/Messages";
import Group from "./pages/Group";
import Groups from "./pages/Groups";
import Profile from "./pages/Profile";
import "./index.css";

function Layout() {
  const { user, signOut } = useAuth();
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <>
      <nav className="bg-marigold px-4 py-3 flex flex-wrap items-center gap-4">
        <span className="font-display text-3xl mr-auto">Сбирка</span>
        <NavLink to="/groups" className="aria-[current=page]:underline">Hangouts</NavLink>
        <NavLink to="/friends" className="aria-[current=page]:underline">Friends</NavLink>
        <NavLink to="/profile" className="aria-[current=page]:underline">Profile</NavLink>
        {user.role === "ADMIN" && <NavLink to="/admin" className="aria-[current=page]:underline">Admin</NavLink>}
        <NavLink to="/messages" className="aria-[current=page]:underline">Messages</NavLink>
        <button onClick={signOut}>Sign out</button>
      </nav>
      <main className="max-w-2xl mx-auto p-4"><Outlet /></main>
    </>
  );
}

function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <Auth />} />
      <Route path="/onboarding" element={user ? <Navigate to="/" replace /> : <Auth onboarding />} />
      <Route element={<Layout />}>
        <Route path="/groups" element={<Groups />} />
        <Route path="/groups/:id" element={<Group />} />
        <Route path="/friends" element={<Friends />} />
        <Route path="/messages/:userId?" element={<Messages />} />
        {user?.role === "ADMIN" && <Route path="/admin" element={<Admin />} />}
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/groups" replace />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById("root")!).render(<BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>);
