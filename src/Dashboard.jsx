import { useState } from "react";
import { T, G, NAV, IconHome, IconBook, IconAI, IconPaper, IconMCQ, IconTrophy, IconUser, IconChevronRight } from "./theme";
import Subjects from "./Subjects";
import AITutor from "./AITutor";
import MCQPractice from "./MCQPractice";
import PastPapers from "./PastPapers";
import Leaderboard from "./Leaderboard";

const ICONS = { home: IconHome, subjects: IconBook, ai: IconAI, papers: IconPaper, mcq: IconMCQ, leaderboard: IconTrophy };

function Home({ user }) {
  return (
    <>
      <div style={{ background: G, borderRadius: 12, padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, color: "#fff" }}>
        <div>
          <div style={{ fontSize: 11, opacity: 0.8, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>Continue where you left off</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Physics — Kinematics</div>
        </div>
        <IconChevronRight />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Points", value: "2,840", color: T.primary },
          { label: "Rank", value: "#6", color: T.text },
          { label: "Accuracy", value: "78%", color: T.success },
          { label: "Quizzes", value: "47", color: T.text },
        ].map((s) => (
          <div key={s.label} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: "16px 18px" }}>
            <div style={{ fontSize: 11, color: T.sub, textTransform: "uppercase", letterSpacing: 0.5 }}>{s.label}</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: s.color, marginTop: 4 }}>{s.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
        {[1, 2, 3].map((i) => {
          const actions = [
            { title: "Study", desc: "Subjects, papers, MCQ practice", color: T.primary },
            { title: "AI Tutor", desc: "Ask anything, get explanations", color: T.accent },
            { title: "Compete", desc: "Leaderboard, your rank", color: T.gold },
          ];
          const a = actions[i - 1];
          const icons = [<IconBook key="b" active />, <IconAI key="a" active />, <IconTrophy key="t" active />];
          return (
            <div key={a.title} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 20 }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: `${a.color}12`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>{icons[i - 1]}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: T.text, marginBottom: 4 }}>{a.title}</div>
              <div style={{ fontSize: 12, color: T.sub, lineHeight: 1.5 }}>{a.desc}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 }}>
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: "18px 20px" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.text, marginBottom: 14 }}>Hot topics you haven't tried</div>
          {[["Atomic Structure","Chemistry",95],["Cell Processes","Biology",95],["Logarithms","Mathematics",92],["Dynamics (Newton's Laws)","Physics",98]].map(([n,s,h]) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid #F0F1F5` }}>
              <div><div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{n}</div><div style={{ fontSize: 11, color: T.sub, marginTop: 2 }}>{s}</div></div>
              <div style={{ fontSize: 11, fontWeight: 600, color: h>=95?T.danger:T.primary, background: h>=95?"#FEF0EE":"#EEF0FF", padding: "3px 8px", borderRadius: 5 }}>{h}% heat</div>
            </div>
          ))}
        </div>
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: "18px 20px" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.text, marginBottom: 14 }}>Recent activity</div>
          {[{x:"Scored 8/10 — Chemistry MCQ",t:"2h ago",c:T.success},{x:"Asked AI Tutor — Newton's Laws",t:"5h ago",c:T.primary},{x:"Scored 6/10 — English MCQ",t:"1d ago",c:T.gold},{x:"Practiced paper — Physics 2024",t:"2d ago",c:T.sub}].map((a,i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 0", borderBottom: i<3?"1px solid #F0F1F5":"none" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: a.c, marginTop: 5, flexShrink: 0 }} />
              <div><div style={{ fontSize: 12.5, color: T.text, fontWeight: 500 }}>{a.x}</div><div style={{ fontSize: 11, color: T.sub, marginTop: 2 }}>{a.t}</div></div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}



function Account({ user, onLogout }) {
  const rows = [["Name",user.name],["Email",user.email],["School",user.school],["Board",user.board],["Grade",`${user.grade}th`]];
  if (user.stream !== "none") rows.push(["Stream", user.stream]);
  return (
    <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 24, maxWidth: 420 }}>
      <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 16 }}>Account details</div>
      {rows.map(([l,v]) => (
        <div key={l} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #F0F1F5", fontSize: 13 }}>
          <span style={{ color: T.sub }}>{l}</span><span style={{ color: T.text, fontWeight: 500 }}>{v}</span>
        </div>
      ))}
      <button onClick={onLogout} style={{ marginTop: 18, width: "100%", padding: "10px 0", borderRadius: 8, border: `1px solid ${T.danger}`, background: "#fff", color: T.danger, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Log out</button>
    </div>
  );
}

export default function Dashboard({ user, onLogout }) {
  const [active, setActive] = useState("home");
  const initials = user.name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const titles = { home:"Home", subjects:"Subjects", ai:"AI Tutor", papers:"Past Papers", mcq:"MCQ Practice", leaderboard:"Leaderboard", account:"Account" };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: 200, background: T.sidebar, padding: "20px 12px", display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 10px 22px" }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: G, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 12 }}>W</div>
          <div style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>WARAQ</div>
        </div>
        {NAV.map(n => {
          const IconComp = ICONS[n.id];
          const isActive = active === n.id;
          return (
            <div key={n.id} onClick={() => setActive(n.id)} style={{ padding: "9px 12px", borderRadius: 8, background: isActive ? T.sidebarActive : "transparent", color: isActive ? "#fff" : T.sidebarText, fontSize: 13, fontWeight: isActive ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
              {IconComp && <IconComp active={isActive} />}
              {n.label}
            </div>
          );
        })}
        <div style={{ flex: 1 }} />
        <div onClick={() => setActive("account")} style={{ padding: "9px 12px", borderRadius: 8, background: active==="account" ? T.sidebarActive : "transparent", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 14, marginTop: 8, color: active==="account" ? "#fff" : T.sidebarText, fontSize: 13, fontWeight: active==="account" ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
          <IconUser active={active==="account"} />
          Account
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
        {active==="home" && <Home user={user} />}
        {active==="subjects" && <Subjects user={user} />}
        {active==="ai" && <AITutor user={user} />}
        {active==="papers" && <PastPapers user={user} />}
        {active==="mcq" && <MCQPractice user={user} />}
        {active==="leaderboard" && <Leaderboard user={user} />}
        {active==="account" && <Account user={user} onLogout={onLogout} />}
      </div>
    </div>
  );
}