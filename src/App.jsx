import { useState } from "react";
import Landing from "./Landing";
import Auth from "./Auth";
import Dashboard from "./Dashboard";

export default function App() {
  const [screen, setScreen] = useState("landing");
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null);

  const goToSignUp = () => { setAuthMode("signup"); setScreen("auth"); };
  const goToSignIn = () => { setAuthMode("signin"); setScreen("auth"); };
  const handleAuthSubmit = (u) => { setUser(u); setScreen("dashboard"); };
  const handleLogout = () => { setUser(null); setScreen("landing"); };

  if (screen === "auth") return <Auth mode={authMode} onBack={() => setScreen("landing")} onSubmit={handleAuthSubmit} />;
  if (screen === "dashboard" && user) return <Dashboard user={user} onLogout={handleLogout} />;
  return <Landing onGetStarted={goToSignUp} onSignIn={goToSignIn} />;
}