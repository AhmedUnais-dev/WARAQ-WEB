// src/Subjects.jsx — Subject browser with chapter lists ranked by exam frequency
import { useState } from "react";
import { T, G } from "./theme";
import { getSubjectsForUser, getChaptersForSubject } from "./curriculum";

function SubjectCard({ name, chapterCount, topChapter, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: T.card,
        border: `1px solid ${T.border}`,
        borderRadius: 10,
        padding: "16px 18px",
        cursor: "pointer",
        transition: "border-color 0.15s, box-shadow 0.15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = T.primary;
        e.currentTarget.style.boxShadow = `0 0 0 1px ${T.primary}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = T.border;
        e.currentTarget.style.boxShadow = "none";
      }}
    >
      <div style={{ fontSize: 14, fontWeight: 700, color: T.text }}>{name}</div>
      <div style={{ fontSize: 11.5, color: T.sub, marginTop: 4 }}>
        {chapterCount} chapters · Top: {topChapter}
      </div>
    </div>
  );
}

function ChapterRow({ chapter, index }) {
  const barColor = chapter.freq >= 90 ? T.success : chapter.freq >= 80 ? T.primary : T.sub;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 0",
        borderBottom: "1px solid #F0F1F5",
      }}
    >
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          background: T.bg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 10,
          fontWeight: 700,
          color: T.sub,
          flexShrink: 0,
        }}
      >
        {index + 1}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {chapter.name}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <div style={{ width: 60, height: 5, background: T.bg, borderRadius: 3, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${chapter.freq}%`, background: barColor, borderRadius: 3 }} />
        </div>
        <div style={{ fontSize: 11, fontWeight: 600, color: barColor, minWidth: 30, textAlign: "right" }}>
          {chapter.freq}%
        </div>
      </div>
    </div>
  );
}

export default function Subjects({ user }) {
  const [selected, setSelected] = useState(null);

  const subjects = getSubjectsForUser(user.grade, user.stream);

  // If a subject is selected, show its chapters
  if (selected) {
    const chapters = getChaptersForSubject(selected, user.grade);
    return (
      <div style={{ maxWidth: 640 }}>
        <div
          onClick={() => setSelected(null)}
          style={{ fontSize: 12, color: T.primary, cursor: "pointer", marginBottom: 14, fontWeight: 500 }}
        >
          ← All subjects
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: T.text, marginBottom: 4 }}>{selected}</div>
        <div style={{ fontSize: 12, color: T.sub, marginBottom: 16 }}>
          {user.grade}th{user.stream !== "none" ? ` · ${user.stream}` : ""} · Chapters ranked by exam frequency
        </div>

        {chapters.length === 0 ? (
          <div style={{ fontSize: 13, color: T.sub, padding: 24, textAlign: "center" }}>
            No chapter data available yet for this subject.
          </div>
        ) : (
          <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: "4px 16px" }}>
            {chapters.map((ch, i) => (
              <ChapterRow key={ch.name} chapter={ch} index={i} />
            ))}
          </div>
        )}

        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <div
            style={{
              flex: 1,
              padding: "12px 14px",
              background: G,
              borderRadius: 8,
              color: "#fff",
              fontSize: 12.5,
              fontWeight: 600,
              textAlign: "center",
              cursor: "pointer",
            }}
          >
            🤖 Ask AI Tutor about {selected}
          </div>
          <div
            style={{
              flex: 1,
              padding: "12px 14px",
              background: T.card,
              border: `1px solid ${T.border}`,
              borderRadius: 8,
              color: T.text,
              fontSize: 12.5,
              fontWeight: 500,
              textAlign: "center",
              cursor: "pointer",
            }}
          >
            🎯 Start MCQ Practice
          </div>
        </div>
      </div>
    );
  }

  // Subject grid
  return (
    <div>
      <div style={{ fontSize: 13, color: T.sub, marginBottom: 14 }}>
        {subjects.length} subjects · Tap a subject to see chapters ranked by exam frequency
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
        {subjects.map((s) => {
          const chapters = getChaptersForSubject(s, user.grade);
          const top = chapters.length > 0 ? chapters[0].name.split("—")[0].trim() : "—";
          return (
            <SubjectCard
              key={s}
              name={s}
              chapterCount={chapters.length}
              topChapter={top}
              onClick={() => setSelected(s)}
            />
          );
        })}
      </div>
    </div>
  );
}
