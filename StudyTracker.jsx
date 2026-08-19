import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Play, Pause, Square, Check, X, ChevronRight, ChevronDown, Clock, BookOpen, BarChart3, Timer as TimerIcon, Settings as SettingsIcon, Flame, TrendingUp, TrendingDown, Sparkles } from "lucide-react";

/* ---------------------------------------------------------------
   DATA
--------------------------------------------------------------- */

const SUBJECT_META = {
  Physics: { color: "#3E6FDB", short: "PHY" },
  Chemistry: { color: "#2E9E6D", short: "CHE" },
  Math: { color: "#C97A2B", short: "MAT" },
  Biology: { color: "#B23A64", short: "BIO" },
};

const RAW_CHAPTERS = {
  Physics: [
    "Physical World & Measurement", "Kinematics", "Laws of Motion", "Work, Energy & Power",
    "System of Particles & Rotational Motion", "Gravitation", "Mechanical Properties of Solids",
    "Mechanical Properties of Fluids", "Thermal Properties of Matter", "Thermodynamics",
    "Kinetic Theory of Gases", "Oscillations", "Waves",
    "Electric Charges & Fields", "Electrostatic Potential & Capacitance", "Current Electricity",
    "Moving Charges & Magnetism", "Magnetism & Matter", "Electromagnetic Induction",
    "Alternating Current", "Electromagnetic Waves", "Ray Optics & Optical Instruments",
    "Wave Optics", "Dual Nature of Radiation & Matter", "Atoms", "Nuclei", "Semiconductor Electronics",
  ],
  Chemistry: [
    "Some Basic Concepts of Chemistry", "Structure of Atom", "Classification of Elements & Periodicity",
    "Chemical Bonding & Molecular Structure", "States of Matter", "Thermodynamics (Chem)", "Equilibrium",
    "Redox Reactions", "Hydrogen", "s-Block Elements", "p-Block Elements (Gr 13-14)",
    "Organic Chemistry — Basic Principles", "Hydrocarbons", "Environmental Chemistry",
    "Solid State", "Solutions", "Electrochemistry", "Chemical Kinetics", "Surface Chemistry",
    "Isolation of Elements", "p-Block Elements (Gr 15-18)", "d & f Block Elements",
    "Coordination Compounds", "Haloalkanes & Haloarenes", "Alcohols, Phenols & Ethers",
    "Aldehydes, Ketones & Carboxylic Acids", "Amines", "Biomolecules", "Polymers", "Chemistry in Everyday Life",
  ],
  Math: [
    "Sets, Relations & Functions", "Trigonometric Functions", "Complex Numbers & Quadratic Equations",
    "Linear Inequalities", "Permutations & Combinations", "Binomial Theorem", "Sequences & Series",
    "Straight Lines", "Conic Sections", "Introduction to 3D Geometry", "Limits & Derivatives",
    "Statistics", "Probability",
    "Relations & Functions (Inverse Trig)", "Matrices", "Determinants", "Continuity & Differentiability",
    "Application of Derivatives", "Integrals", "Application of Integrals", "Differential Equations",
    "Vector Algebra", "3D Geometry (12th)", "Linear Programming", "Probability (12th)",
  ],
  Biology: [
    "The Living World", "Biological Classification", "Plant Kingdom", "Animal Kingdom",
    "Morphology of Flowering Plants", "Anatomy of Flowering Plants", "Structural Organisation in Animals",
    "Cell: The Unit of Life", "Biomolecules (Bio)", "Cell Cycle & Cell Division", "Transport in Plants",
    "Mineral Nutrition", "Photosynthesis", "Respiration in Plants", "Plant Growth & Development",
    "Digestion & Absorption", "Breathing & Exchange of Gases", "Body Fluids & Circulation",
    "Excretory Products & Elimination", "Locomotion & Movement", "Neural Control & Coordination",
    "Chemical Coordination & Integration",
    "Sexual Reproduction in Flowering Plants", "Human Reproduction", "Reproductive Health",
    "Principles of Inheritance & Variation", "Molecular Basis of Inheritance", "Evolution",
    "Human Health & Disease", "Microbes in Human Welfare", "Biotechnology — Principles & Processes",
    "Biotechnology & its Applications", "Organisms & Populations", "Ecosystem",
    "Biodiversity & Conservation",
  ],
};

const EXAM_META = {
  JEE_MAIN_1: { label: "JEE Main — Session 1", date: "2027-01-24T09:00:00", estimated: true },
  JEE_MAIN_2: { label: "JEE Main — Session 2", date: "2027-04-02T09:00:00", estimated: true },
  JEE_ADVANCED: { label: "JEE Advanced", date: "2027-05-23T09:00:00", estimated: true },
  NEET: { label: "NEET (UG)", date: "2027-05-02T14:00:00", estimated: true },
};

const EXAM_SUBJECTS = {
  JEE: ["Physics", "Chemistry", "Math"],
  NEET: ["Physics", "Chemistry", "Biology"],
};

const STORAGE_KEY = "study-tracker-v1";
const todayStr = (d = new Date()) => d.toISOString().slice(0, 10);
const fmtHMS = (totalSec) => {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.floor(totalSec % 60);
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
};
const fmtMin = (totalSec) => {
  const totalMin = Math.round(totalSec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
};

function defaultChapters(subjects) {
  const out = {};
  subjects.forEach((subj) => {
    out[subj] = RAW_CHAPTERS[subj].map((name, i) => ({
      id: `${subj}-${i}`,
      name,
      completed: false,
      questions: 0,
      notes: "",
    }));
  });
  return out;
}

/* ---------------------------------------------------------------
   ROOT APP
--------------------------------------------------------------- */

export default function StudyTracker() {
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState(null); // { name, targets: ['JEE','NEET'], subjects: [...], dailyGoalMin }
  const [chapters, setChapters] = useState({});
  const [sessions, setSessions] = useState([]); // {id, subject, date, seconds, endedAt}
  const [examDates, setExamDates] = useState(EXAM_META);
  const [tab, setTab] = useState("today");
  const [saveError, setSaveError] = useState(false);
  const firstLoad = useRef(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (res && res.value) {
          const data = JSON.parse(res.value);
          setProfile(data.profile || null);
          setChapters(data.chapters || {});
          setSessions(data.sessions || []);
          setExamDates(data.examDates || EXAM_META);
        }
      } catch (e) {
        // no existing data — fine, onboarding will show
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    const payload = JSON.stringify({ profile, chapters, sessions, examDates });
    window.storage.set(STORAGE_KEY, payload, false).then((res) => {
      setSaveError(!res);
    }).catch(() => setSaveError(true));
  }, [profile, chapters, sessions, examDates, loaded]);

  const addSession = (subject, seconds) => {
    if (seconds < 5) return;
    setSessions((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, subject, date: todayStr(), seconds: Math.round(seconds), endedAt: Date.now() },
    ]);
  };

  const resetAll = async () => {
    try { await window.storage.delete(STORAGE_KEY, false); } catch (e) {}
    setProfile(null);
    setChapters({});
    setSessions([]);
    setExamDates(EXAM_META);
    firstLoad.current = true;
    setTab("today");
  };

  if (!loaded) {
    return (
      <Shell>
        <div className="flex items-center justify-center h-full text-[var(--ink-dim)]">Loading your notebook…</div>
      </Shell>
    );
  }

  if (!profile) {
    return (
      <Shell>
        <Onboarding
          onComplete={(p) => {
            setProfile(p);
            setChapters(defaultChapters(p.subjects));
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <TopBar profile={profile} tab={tab} setTab={setTab} />
      <div className="max-w-5xl mx-auto px-4 pb-16 pt-5">
        {tab === "today" && (
          <Today profile={profile} sessions={sessions} addSession={addSession} chapters={chapters} />
        )}
        {tab === "syllabus" && (
          <Syllabus profile={profile} chapters={chapters} setChapters={setChapters} sessions={sessions} />
        )}
        {tab === "analytics" && <Analytics profile={profile} sessions={sessions} />}
        {tab === "countdown" && <Countdown examDates={examDates} setExamDates={setExamDates} profile={profile} />}
        {tab === "settings" && (
          <SettingsTab profile={profile} setProfile={setProfile} onReset={resetAll} saveError={saveError} />
        )}
      </div>
    </Shell>
  );
}

/* ---------------------------------------------------------------
   SHELL / THEME
--------------------------------------------------------------- */

function Shell({ children }) {
  return (
    <div className="min-h-screen w-full" style={{ background: "var(--paper)", color: "var(--ink)", fontFamily: "var(--font-body)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,500;0,600;0,700;1,500&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        :root {
          --paper: #EEF0E8;
          --paper-raised: #F8F9F3;
          --ink: #202A22;
          --ink-dim: #6B7566;
          --ink-faint: #9AA396;
          --line: #D7DBC9;
          --accent: #1F2A22;
          --gold: #C97A2B;
          --font-display: 'Lora', serif;
          --font-body: 'Inter', sans-serif;
          --font-mono: 'JetBrains Mono', monospace;
        }
        .paper-grid {
          background-image:
            linear-gradient(var(--line) 1px, transparent 1px),
            linear-gradient(90deg, var(--line) 1px, transparent 1px);
          background-size: 28px 28px;
          background-position: -1px -1px;
          opacity: 0.35;
        }
        .card {
          background: var(--paper-raised);
          border: 1px solid var(--line);
          border-radius: 14px;
        }
        .btn-ink {
          background: var(--accent); color: #F3F4EC; border-radius: 999px;
          font-family: var(--font-body); font-weight: 600;
          transition: transform .15s ease, opacity .15s ease;
        }
        .btn-ink:hover { opacity: .88; transform: translateY(-1px); }
        .btn-ink:active { transform: translateY(0); }
        .btn-outline {
          background: transparent; color: var(--ink); border: 1.5px solid var(--line); border-radius: 999px;
          font-weight: 600; transition: border-color .15s ease, background .15s ease;
        }
        .btn-outline:hover { border-color: var(--ink-dim); background: rgba(0,0,0,0.02); }
        input[type=text], input[type=number], input[type=date], input[type=datetime-local], textarea {
          background: #fff; border: 1.5px solid var(--line); border-radius: 8px; padding: 8px 10px;
          font-family: var(--font-body); color: var(--ink); outline: none;
        }
        input:focus, textarea:focus { border-color: var(--ink-dim); }
        .ticket {
          position: relative;
          background: var(--paper-raised);
          border: 1.5px dashed var(--line);
          border-radius: 20px;
        }
        .ticket::before, .ticket::after {
          content: ""; position: absolute; width: 22px; height: 22px; background: var(--paper);
          border-radius: 999px; top: 50%; transform: translateY(-50%);
        }
        .ticket::before { left: -11px; }
        .ticket::after { right: -11px; }
        ::-webkit-scrollbar { height: 6px; width: 6px; }
        ::-webkit-scrollbar-thumb { background: var(--line); border-radius: 999px; }
      `}</style>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------
   ONBOARDING
--------------------------------------------------------------- */

function Onboarding({ onComplete }) {
  const [name, setName] = useState("");
  const [targets, setTargets] = useState([]); // JEE, NEET
  const [goal, setGoal] = useState(6);

  const toggle = (t) => setTargets((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const subjects = useMemo(() => {
    const set = new Set();
    targets.forEach((t) => EXAM_SUBJECTS[t].forEach((s) => set.add(s)));
    return Array.from(set);
  }, [targets]);

  const canContinue = targets.length > 0;

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-wide" style={{ background: "var(--accent)", color: "#F3F4EC" }}>
            <Sparkles size={13} /> STUDY LOGBOOK
          </div>
          <h1 className="mt-4 text-3xl" style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>
            Let's set up your prep
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-dim)" }}>
            A couple of questions, then your dashboard is ready.
          </p>
        </div>

        <div className="card p-6 space-y-6">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>
              What's your name? (optional)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aryan"
              className="w-full mt-2"
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>
              What are you preparing for?
            </label>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: "JEE", title: "JEE (Main / Advanced)", sub: "Physics · Chemistry · Math" },
                { key: "NEET", title: "NEET (UG)", sub: "Physics · Chemistry · Biology" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => toggle(opt.key)}
                  className="text-left p-4 rounded-xl border-2 transition-all"
                  style={{
                    borderColor: targets.includes(opt.key) ? "var(--accent)" : "var(--line)",
                    background: targets.includes(opt.key) ? "#E4E7DA" : "#fff",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold" style={{ fontFamily: "var(--font-display)" }}>{opt.title}</span>
                    {targets.includes(opt.key) && <Check size={16} />}
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--ink-dim)" }}>{opt.sub}</div>
                </button>
              ))}
            </div>
            <p className="text-xs mt-2" style={{ color: "var(--ink-faint)" }}>
              Preparing for both? Select both — you'll get Physics, Chemistry, Math and Biology (PCMB).
            </p>
          </div>

          {subjects.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {subjects.map((s) => (
                <span key={s} className="px-3 py-1 rounded-full text-xs font-semibold" style={{ background: SUBJECT_META[s].color, color: "#fff" }}>
                  {s}
                </span>
              ))}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>
              Daily study goal (hours)
            </label>
            <input
              type="number"
              min={1}
              max={16}
              value={goal}
              onChange={(e) => setGoal(Number(e.target.value))}
              className="w-24 mt-2"
            />
            <span className="text-xs ml-2" style={{ color: "var(--ink-faint)" }}>you can change this later</span>
          </div>

          <button
            disabled={!canContinue}
            onClick={() => onComplete({ name: name.trim(), targets, subjects, dailyGoalMin: goal * 60 })}
            className="btn-ink w-full py-3 disabled:opacity-40"
          >
            Start tracking →
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   TOP BAR
--------------------------------------------------------------- */

function TopBar({ profile, tab, setTab }) {
  const tabs = [
    { key: "today", label: "Today", icon: TimerIcon },
    { key: "syllabus", label: "Syllabus", icon: BookOpen },
    { key: "analytics", label: "Analytics", icon: BarChart3 },
    { key: "countdown", label: "Countdown", icon: Clock },
    { key: "settings", label: "Settings", icon: SettingsIcon },
  ];
  return (
    <div className="sticky top-0 z-20" style={{ background: "var(--paper)", borderBottom: "1px solid var(--line)" }}>
      <div className="max-w-5xl mx-auto px-4 pt-5 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: "var(--gold)" }}>Study Logbook</div>
          <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 600 }} className="text-xl -mt-0.5">
            {profile.name ? `${profile.name}'s Prep` : "Your Prep"}
          </h1>
        </div>
        <div className="flex gap-1.5 flex-wrap justify-end">
          {profile.targets.map((t) => (
            <span key={t} className="px-2.5 py-1 rounded-full text-[11px] font-semibold" style={{ background: "var(--accent)", color: "#F3F4EC" }}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="max-w-5xl mx-auto px-4 mt-4 flex gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold whitespace-nowrap rounded-t-lg"
              style={{
                color: active ? "var(--ink)" : "var(--ink-dim)",
                borderBottom: active ? "2.5px solid var(--gold)" : "2.5px solid transparent",
              }}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   TODAY: TIMER + LOG + DAY REPORT
--------------------------------------------------------------- */

function Today({ profile, sessions, addSession, chapters }) {
  const [activeSubject, setActiveSubject] = useState(profile.subjects[0]);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0); // seconds, current running session
  const startRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      setElapsed((Date.now() - startRef.current) / 1000);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [running]);

  const start = () => {
    startRef.current = Date.now() - elapsed * 1000;
    setRunning(true);
  };
  const pause = () => {
    setRunning(false);
  };
  const stop = () => {
    setRunning(false);
    if (elapsed >= 5) addSession(activeSubject, elapsed);
    setElapsed(0);
  };

  const todaysSessions = sessions.filter((s) => s.date === todayStr());
  const totalToday = todaysSessions.reduce((a, s) => a + s.seconds, 0);

  const bySubject = profile.subjects.map((subj) => ({
    subject: subj,
    seconds: todaysSessions.filter((s) => s.subject === subj).reduce((a, s) => a + s.seconds, 0),
  }));

  return (
    <div className="space-y-6">
      {/* TIMER TICKET */}
      <div className="ticket p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center gap-8">
          <div className="flex-1 w-full">
            <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--ink-dim)" }}>Studying now</div>
            <div className="flex flex-wrap gap-2 mb-5">
              {profile.subjects.map((s) => (
                <button
                  key={s}
                  disabled={running}
                  onClick={() => setActiveSubject(s)}
                  className="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all disabled:opacity-50"
                  style={{
                    background: activeSubject === s ? SUBJECT_META[s].color : "transparent",
                    color: activeSubject === s ? "#fff" : "var(--ink)",
                    border: `1.5px solid ${activeSubject === s ? SUBJECT_META[s].color : "var(--line)"}`,
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="font-mono tabular-nums" style={{ fontFamily: "var(--font-mono)", fontSize: "3.2rem", fontWeight: 600, lineHeight: 1, color: "var(--ink)" }}>
              {fmtHMS(elapsed)}
            </div>
            <div className="flex gap-3 mt-5">
              {!running ? (
                <button onClick={start} className="btn-ink px-6 py-2.5 flex items-center gap-2">
                  <Play size={16} fill="currentColor" /> {elapsed > 0 ? "Resume" : "Start"}
                </button>
              ) : (
                <button onClick={pause} className="btn-outline px-6 py-2.5 flex items-center gap-2">
                  <Pause size={16} /> Pause
                </button>
              )}
              <button onClick={stop} disabled={elapsed < 5} className="btn-outline px-6 py-2.5 flex items-center gap-2 disabled:opacity-30">
                <Square size={14} /> Stop & log
              </button>
            </div>
          </div>
          <div className="w-full sm:w-56 shrink-0">
            <div className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--ink-dim)" }}>Total today</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: "2rem", fontWeight: 600 }}>{fmtMin(totalToday)}</div>
            <div className="mt-3 space-y-1.5">
              {bySubject.filter((b) => b.seconds > 0).map((b) => (
                <div key={b.subject} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: SUBJECT_META[b.subject].color }} />
                    {b.subject}
                  </span>
                  <span className="font-mono" style={{ color: "var(--ink-dim)" }}>{fmtMin(b.seconds)}</span>
                </div>
              ))}
              {bySubject.every((b) => b.seconds === 0) && (
                <div className="text-xs" style={{ color: "var(--ink-faint)" }}>Nothing logged yet — hit start!</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SESSION LIST */}
      {todaysSessions.length > 0 && (
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--ink-dim)" }}>Today's sessions</div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {[...todaysSessions].reverse().map((s) => (
              <div key={s.id} className="flex items-center justify-between text-sm py-1.5 border-b" style={{ borderColor: "var(--line)" }}>
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: SUBJECT_META[s.subject].color }} />
                  {s.subject}
                </span>
                <span className="font-mono" style={{ color: "var(--ink-dim)" }}>{fmtMin(s.seconds)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <DayReport profile={profile} sessions={sessions} chapters={chapters} />
    </div>
  );
}

function DayReport({ profile, sessions, chapters }) {
  const todaysSessions = sessions.filter((s) => s.date === todayStr());
  const totalToday = todaysSessions.reduce((a, s) => a + s.seconds, 0);

  const pieData = profile.subjects
    .map((subj) => ({
      name: subj,
      value: todaysSessions.filter((s) => s.subject === subj).reduce((a, s) => a + s.seconds, 0),
    }))
    .filter((d) => d.value > 0);

  const suggestions = useMemo(() => buildSuggestions(profile, sessions, chapters), [profile, sessions, chapters]);

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Flame size={16} style={{ color: "var(--gold)" }} />
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--ink-dim)" }}>End-of-day report</div>
      </div>

      {totalToday === 0 ? (
        <p className="text-sm" style={{ color: "var(--ink-faint)" }}>
          No study logged yet today. Once you log a session, your breakdown and suggestions will show up here.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-6">
          <div style={{ height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                  {pieData.map((d) => (
                    <Cell key={d.name} fill={SUBJECT_META[d.name].color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtMin(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div>
            <div className="text-sm mb-2">
              You studied <strong>{fmtMin(totalToday)}</strong> today
              {totalToday >= profile.dailyGoalMin * 60 ? (
                <span> — goal met 🎉</span>
              ) : (
                <span> — {fmtMin(profile.dailyGoalMin * 60 - totalToday)} short of your {fmtMin(profile.dailyGoalMin * 60)} goal.</span>
              )}
            </div>
            <ul className="space-y-2 mt-3">
              {suggestions.map((s, i) => (
                <li key={i} className="flex gap-2 text-sm">
                  <span className="mt-0.5">{s.icon}</span>
                  <span style={{ color: "var(--ink)" }}>{s.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function buildSuggestions(profile, sessions, chapters) {
  const out = [];
  const days = Array.from(new Set(sessions.map((s) => s.date))).sort();
  const last7 = days.slice(-7);
  const totalBySubjectLast7 = {};
  profile.subjects.forEach((s) => (totalBySubjectLast7[s] = 0));
  sessions.filter((s) => last7.includes(s.date)).forEach((s) => {
    totalBySubjectLast7[s.subject] = (totalBySubjectLast7[s.subject] || 0) + s.seconds;
  });
  const grandTotal = Object.values(totalBySubjectLast7).reduce((a, b) => a + b, 0);

  // 1. neglected subject
  if (grandTotal > 0) {
    const sorted = Object.entries(totalBySubjectLast7).sort((a, b) => a[1] - b[1]);
    const [weakest, weakestSec] = sorted[0];
    const share = weakestSec / grandTotal;
    if (share < 0.15) {
      out.push({ icon: <TrendingDown size={14} color="#B23A64" />, text: `${weakest} has had very little time this week (${fmtMin(weakestSec)}) — give it a slot tomorrow.` });
    }
  }

  // 2. streak
  let streak = 0;
  let d = new Date();
  while (true) {
    const key = todayStr(d);
    if (days.includes(key)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  if (streak >= 3) {
    out.push({ icon: <Flame size={14} color="#C97A2B" />, text: `${streak}-day study streak — keep it going.` });
  } else if (days.length > 0 && streak === 0) {
    out.push({ icon: <TrendingDown size={14} color="#B23A64" />, text: `Streak broken — you didn't log study yesterday. A short session today keeps momentum.` });
  }

  // 3. chapter completion lag
  profile.subjects.forEach((subj) => {
    const chs = chapters[subj] || [];
    if (chs.length === 0) return;
    const doneCount = chs.filter((c) => c.completed).length;
    const pct = doneCount / chs.length;
    if (pct < 0.2 && grandTotal > 0) {
      out.push({ icon: <BookOpen size={14} color="#3E6FDB" />, text: `Only ${Math.round(pct * 100)}% of ${subj} chapters are marked complete — plan a chapter-clearing session this week.` });
    }
  });

  // 4. practice volume
  const totalQuestions = Object.values(chapters).flat().reduce((a, c) => a + (c.questions || 0), 0);
  if (grandTotal > 0 && totalQuestions < days.length * 20 && days.length >= 3) {
    out.push({ icon: <TrendingUp size={14} color="#2E9E6D" />, text: `Question practice looks light relative to your study time — log more questions per chapter to build speed.` });
  }

  if (out.length === 0) {
    out.push({ icon: <Sparkles size={14} color="#C97A2B" />, text: `Balanced day — keep this pace up.` });
  }
  return out.slice(0, 4);
}

/* ---------------------------------------------------------------
   SYLLABUS
--------------------------------------------------------------- */

function Syllabus({ profile, chapters, setChapters, sessions }) {
  const [subject, setSubject] = useState(profile.subjects[0]);
  const [openId, setOpenId] = useState(null);

  const chs = chapters[subject] || [];
  const done = chs.filter((c) => c.completed).length;

  const update = (id, patch) => {
    setChapters((prev) => ({
      ...prev,
      [subject]: prev[subject].map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {profile.subjects.map((s) => (
          <button
            key={s}
            onClick={() => setSubject(s)}
            className="px-3.5 py-1.5 rounded-full text-sm font-semibold"
            style={{
              background: subject === s ? SUBJECT_META[s].color : "transparent",
              color: subject === s ? "#fff" : "var(--ink)",
              border: `1.5px solid ${subject === s ? SUBJECT_META[s].color : "var(--line)"}`,
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between mb-1">
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 600 }} className="text-lg">{subject} syllabus</div>
          <span className="text-sm font-mono" style={{ color: "var(--ink-dim)" }}>{done}/{chs.length} done</span>
        </div>
        <div className="w-full h-2 rounded-full mt-2 mb-1" style={{ background: "var(--line)" }}>
          <div className="h-2 rounded-full" style={{ width: `${(done / chs.length) * 100}%`, background: SUBJECT_META[subject].color }} />
        </div>
      </div>

      <div className="space-y-2">
        {chs.map((c) => (
          <div key={c.id} className="card overflow-hidden">
            <button
              onClick={() => setOpenId(openId === c.id ? null : c.id)}
              className="w-full flex items-center gap-3 p-4 text-left"
            >
              <span
                onClick={(e) => { e.stopPropagation(); update(c.id, { completed: !c.completed }); }}
                className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 cursor-pointer"
                style={{ border: `1.5px solid ${c.completed ? SUBJECT_META[subject].color : "var(--line)"}`, background: c.completed ? SUBJECT_META[subject].color : "transparent" }}
              >
                {c.completed && <Check size={13} color="#fff" />}
              </span>
              <span className="flex-1 text-sm" style={{ textDecoration: c.completed ? "line-through" : "none", color: c.completed ? "var(--ink-faint)" : "var(--ink)" }}>
                {c.name}
              </span>
              {c.questions > 0 && (
                <span className="text-xs font-mono px-2 py-0.5 rounded-full" style={{ background: "var(--line)" }}>{c.questions}q</span>
              )}
              {openId === c.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {openId === c.id && (
              <div className="px-4 pb-4 space-y-3 border-t pt-3" style={{ borderColor: "var(--line)" }}>
                <div>
                  <label className="text-xs font-semibold" style={{ color: "var(--ink-dim)" }}>Questions solved</label>
                  <input
                    type="number"
                    min={0}
                    value={c.questions}
                    onChange={(e) => update(c.id, { questions: Math.max(0, Number(e.target.value)) })}
                    className="w-24 block mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold" style={{ color: "var(--ink-dim)" }}>Notes</label>
                  <textarea
                    value={c.notes}
                    onChange={(e) => update(c.id, { notes: e.target.value })}
                    placeholder="Formulae to remember, weak spots, doubts to ask…"
                    rows={3}
                    className="w-full mt-1"
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   ANALYTICS
--------------------------------------------------------------- */

function Analytics({ profile, sessions }) {
  const [range, setRange] = useState("month"); // month | year

  const now = new Date();
  const filtered = sessions.filter((s) => {
    const d = new Date(s.date);
    if (range === "month") return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    return d.getFullYear() === now.getFullYear();
  });

  const totalSec = filtered.reduce((a, s) => a + s.seconds, 0);
  const daysWithStudy = new Set(filtered.map((s) => s.date)).size;
  const avgPerDay = daysWithStudy ? totalSec / daysWithStudy : 0;

  const bySubject = profile.subjects.map((subj) => ({
    name: subj,
    value: filtered.filter((s) => s.subject === subj).reduce((a, s) => a + s.seconds, 0),
  }));
  const totalQuestions = filtered.length; // placeholder not used

  const dailyData = useMemo(() => {
    if (range === "month") {
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      return Array.from({ length: daysInMonth }, (_, i) => {
        const day = i + 1;
        const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const min = Math.round(filtered.filter((s) => s.date === key).reduce((a, s) => a + s.seconds, 0) / 60);
        return { label: String(day), minutes: min };
      });
    }
    return Array.from({ length: 12 }, (_, m) => {
      const min = Math.round(
        filtered.filter((s) => new Date(s.date).getMonth() === m).reduce((a, s) => a + s.seconds, 0) / 60
      );
      return { label: new Date(2000, m, 1).toLocaleString("default", { month: "short" }), minutes: min };
    });
  }, [filtered, range, now]);

  const best = bySubject.reduce((a, b) => (b.value > a.value ? b : a), { name: "—", value: 0 });
  const worst = bySubject.filter((b) => b.value > 0).reduce((a, b) => (b.value < a.value ? b : a), bySubject.find((b) => b.value > 0) || { name: "—", value: 0 });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        {["month", "year"].map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={r === range ? "btn-ink px-4 py-1.5 text-sm" : "btn-outline px-4 py-1.5 text-sm"}
          >
            This {r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total time" value={fmtMin(totalSec)} />
        <StatCard label="Days studied" value={daysWithStudy} />
        <StatCard label="Avg / active day" value={fmtMin(avgPerDay)} />
        <StatCard label="Most studied" value={best.name} sub={best.value ? fmtMin(best.value) : ""} color={SUBJECT_META[best.name]?.color} />
      </div>

      <div className="card p-5">
        <div className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: "var(--ink-dim)" }}>
          Minutes studied — {range === "month" ? now.toLocaleString("default", { month: "long" }) : now.getFullYear()}
        </div>
        <div style={{ height: 220 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--ink-dim)" }} interval={range === "month" ? 2 : 0} />
              <YAxis tick={{ fontSize: 10, fill: "var(--ink-dim)" }} />
              <Tooltip formatter={(v) => `${v} min`} />
              <Bar dataKey="minutes" fill="var(--gold)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card p-5">
        <div className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: "var(--ink-dim)" }}>Subject distribution</div>
        <div className="grid sm:grid-cols-2 gap-6 items-center">
          <div style={{ height: 200 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={bySubject.filter((b) => b.value > 0)} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                  {bySubject.filter((b) => b.value > 0).map((d) => (
                    <Cell key={d.name} fill={SUBJECT_META[d.name].color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtMin(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2">
            {bySubject.map((b) => (
              <div key={b.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: SUBJECT_META[b.name].color }} />
                  {b.name}
                </span>
                <span className="font-mono" style={{ color: "var(--ink-dim)" }}>{fmtMin(b.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div className="card p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>{label}</div>
      <div className="mt-1 text-xl" style={{ fontFamily: "var(--font-display)", fontWeight: 600, color: color || "var(--ink)" }}>{value}</div>
      {sub && <div className="text-xs font-mono" style={{ color: "var(--ink-dim)" }}>{sub}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------
   COUNTDOWN
--------------------------------------------------------------- */

function Countdown({ examDates, setExamDates, profile }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const relevant = Object.entries(examDates).filter(([key]) => {
    if (key.startsWith("JEE") && !profile.targets.includes("JEE")) return false;
    if (key === "NEET" && !profile.targets.includes("NEET")) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <p className="text-sm" style={{ color: "var(--ink-dim)" }}>
        Official dates for 2027 haven't been released by NTA yet — these are estimates based on past years. Update them in Settings once the notification is out.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        {relevant.map(([key, exam]) => {
          const diff = new Date(exam.date).getTime() - now;
          const past = diff < 0;
          const d = Math.max(0, Math.floor(diff / 86400000));
          const h = Math.max(0, Math.floor((diff % 86400000) / 3600000));
          const m = Math.max(0, Math.floor((diff % 3600000) / 60000));
          const s = Math.max(0, Math.floor((diff % 60000) / 1000));
          return (
            <div key={key} className="ticket p-5">
              <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--ink-dim)" }}>
                {exam.label} {exam.estimated && "· estimated"}
              </div>
              <div className="text-xs mt-0.5 font-mono" style={{ color: "var(--ink-faint)" }}>
                {new Date(exam.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              </div>
              {past ? (
                <div className="mt-3 text-sm font-semibold" style={{ color: "var(--ink-dim)" }}>This date has passed.</div>
              ) : (
                <div className="mt-3 flex gap-3 font-mono" style={{ fontFamily: "var(--font-mono)" }}>
                  {[["d", d], ["h", h], ["m", m], ["s", s]].map(([label, v]) => (
                    <div key={label} className="text-center">
                      <div className="text-2xl font-semibold">{String(v).padStart(2, "0")}</div>
                      <div className="text-[10px] uppercase" style={{ color: "var(--ink-faint)" }}>{label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   SETTINGS
--------------------------------------------------------------- */

function SettingsTab({ profile, setProfile, onReset, saveError }) {
  const [confirming, setConfirming] = useState(false);
  const [goal, setGoal] = useState(profile.dailyGoalMin / 60);

  return (
    <div className="space-y-6 max-w-md">
      {saveError && (
        <div className="text-xs p-3 rounded-lg" style={{ background: "#F5DEDE", color: "#8A2E2E" }}>
          Couldn't save your last change. Check your connection and try again.
        </div>
      )}
      <div className="card p-5 space-y-4">
        <div>
          <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>Name</label>
          <input
            type="text"
            value={profile.name}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            className="w-full mt-1"
          />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-dim)" }}>Daily study goal (hours)</label>
          <input
            type="number"
            min={1}
            max={16}
            value={goal}
            onChange={(e) => { setGoal(Number(e.target.value)); setProfile({ ...profile, dailyGoalMin: Number(e.target.value) * 60 }); }}
            className="w-24 mt-1"
          />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--ink-dim)" }}>Preparing for</div>
          <div className="flex gap-2 flex-wrap">
            {profile.targets.map((t) => (
              <span key={t} className="px-3 py-1 rounded-full text-xs font-semibold" style={{ background: "var(--accent)", color: "#fff" }}>{t}</span>
            ))}
          </div>
          <p className="text-xs mt-1" style={{ color: "var(--ink-faint)" }}>To change exam targets, reset your data below.</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--ink-dim)" }}>Reset</div>
        <p className="text-xs mb-3" style={{ color: "var(--ink-faint)" }}>
          This clears your profile, timer history, syllabus progress and notes. This cannot be undone.
        </p>
        {!confirming ? (
          <button onClick={() => setConfirming(true)} className="btn-outline px-4 py-2 text-sm">Reset all data</button>
        ) : (
          <div className="flex gap-2">
            <button onClick={onReset} className="btn-ink px-4 py-2 text-sm" style={{ background: "#8A2E2E" }}>Yes, erase everything</button>
            <button onClick={() => setConfirming(false)} className="btn-outline px-4 py-2 text-sm">Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
