import { useState } from "react";
import { T, G, NAV } from "./theme";
import Subjects from "./Subjects";

function Home() {
  return (
    <>
      <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, background: T.card }}>
        <div>
          <div style={{ fontSize: 10, color: T.sub, textTransform: "uppercase" }}>Continue studying</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>Physics — Kinematics</div>
        </div>
        <div style={{ fontSize: 12, color: T.primary, fontWeight: 500 }}>Resume →</div>
      </div>
      <div style={{ display: "flex", gap: 1, border: `1px solid ${T.border}`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
        {[["Points","2,840",T.text],["Rank","#6",T.text],["Accuracy","78%",T.success],["Quizzes","47",T.text]].map(([l,v,c]) => (
          <div key={l} style={{ flex: 1, padding: "14px 16px", background: T.card }}>
            <div style={{ fontSize: 10, color: T.sub, textTransform: "uppercase" }}>{l}</div>
            <div style={{ fontSize: 20, fontWeight: 600, color: c, marginTop: 3 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: "14px 16px" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: T.text, marginBottom: 10 }}>Recommended next</div>
        {[["Chemistry — Atomic Structure","95%"],["Biology — Cell Processes","95%"],["Physics — Dynamics","98%"]].map(([n,h]) => (
          <div key={n} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid #F0F1F5` }}>
            <span style={{ fontSize: 12.5, color: T.text }}>{n}</span>
            <span style={{ fontSize: 11, color: T.sub }}>{h} exam frequency</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Placeholder({ label }) {
  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 40, textAlign: "center" }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{label}</div>
      <div style={{ fontSize: 12, color: T.sub, marginTop: 6 }}>This screen is next to build.</div>
    </div>
  );
}

function Account({ user, onLogout }) {
  const rows = [["Name",user.name],["Email",user.email],["School",user.school],["Board",user.board],["Grade",`${user.grade}th`]];
  if (user.stream !== "none") rows.push(["Stream", user.stream]);
  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 20, maxWidth: 400 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: T.text, marginBottom: 12 }}>Account details</div>
      {rows.map(([l,v]) => (
        <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid #F0F1F5", fontSize: 12.5 }}>
          <span style={{ color: T.sub }}>{l}</span><span style={{ color: T.text }}>{v}</span>
        </div>
      ))}
      <button onClick={onLogout} style={{ marginTop: 14, width: "100%", padding: "9px 0", borderRadius: 8, border: `1px solid ${T.border}`, background: "#fff", color: T.danger, fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>Log out</button>
    </div>
  );
}

export default function Dashboard({ user, onLogout }) {
  const [active, setActive] = useState("home");
  const initials = user.name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const titles = { home:"Home", subjects:"Subjects", ai:"AI Tutor", papers:"Past Papers", mcq:"MCQ Practice", leaderboard:"Leaderboard", account:"Account" };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: 190, background: T.sidebar, padding: "18px 10px", display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 8px 18px" }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: G, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 12 }}>W</div>
          <div style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>WARAQ</div>
        </div>
        {NAV.map(n => (
          <div key={n.id} onClick={() => setActive(n.id)} style={{ padding: "8px 10px", borderRadius: 7, background: active===n.id ? T.sidebarActive : "transparent", color: active===n.id ? "#fff" : T.sidebarText, fontSize: 12.5, cursor: "pointer" }}>
            <span style={{ marginRight: 8 }}>{n.icon}</span>{n.label}
          </div>
        ))}
        <div onClick={() => setActive("account")} style={{ marginTop: "auto", padding: "8px 10px", borderRadius: 7, background: active==="account" ? T.sidebarActive : "transparent", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 12, color: active==="account" ? "#fff" : T.sidebarText, fontSize: 12.5, cursor: "pointer" }}>
          <span style={{ marginRight: 8 }}>👤</span>Account
        </div>
      </div>
      <div style={{ flex: 1, padding: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
          <div style={{ width: 38, height: 38, borderRadius: "50%", background: "#EEF0FF", color: T.primary, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 13 }}>{initials}</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>{titles[active]}</div>
            <div style={{ fontSize: 11.5, color: T.sub }}>{user.school} · {user.board} · Class {user.grade}{user.stream!=="none" ? ` · ${user.stream}` : ""}</div>
          </div>
        </div>
        {active==="home" && <Home />}
        {active==="subjects" && <Subjects user={user} />}
        {active==="ai" && <Placeholder label="AI Tutor" />}
        {active==="papers" && <Placeholder label="Past Papers" />}
        {active==="mcq" && <Placeholder label="MCQ Practice" />}
        {active==="leaderboard" && <Placeholder label="Leaderboard" />}
        {active==="account" && <Account user={user} onLogout={onLogout} />}
      </div>
    </div>
  );
}