import { useState, useRef, useEffect } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────
type Friend = { id: string; name: string };
type Transaction = { from: string; to: string; amount: number };
type Balance = { id: string; name: string; paid: number; share: number; balance: number };
type ExpenseRecord = {
  id: string; description: string; total: number;
  friends: Friend[]; payments: Record<string, number>;
  transactions: Transaction[]; balances: Balance[];
  date: string; status: "settled" | "pending";
};
type View = "dashboard" | "create";
type Step = 1 | 2 | 3;

// ─── Settlement algorithm ─────────────────────────────────────────────────────
function computeSettlement(friends: Friend[], payments: Record<string, number>, total: number): { transactions: Transaction[]; balances: Balance[] } {
  const share = total / friends.length;
  const balances: Balance[] = friends.map(f => {
    const paid = payments[f.id] || 0;
    return { id: f.id, name: f.name, paid, share, balance: paid - share };
  });
  const creditors = balances.filter(b => b.balance > 0.005).map(b => ({ ...b })).sort((a, b) => b.balance - a.balance);
  const debtors   = balances.filter(b => b.balance < -0.005).map(b => ({ ...b })).sort((a, b) => a.balance - b.balance);
  const transactions: Transaction[] = [];
  let ci = 0, di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const amt = Math.min(creditors[ci].balance, Math.abs(debtors[di].balance));
    const rounded = Math.round(amt * 100) / 100;
    if (rounded > 0) transactions.push({ from: debtors[di].name, to: creditors[ci].name, amount: rounded });
    creditors[ci].balance -= amt;
    debtors[di].balance  += amt;
    if (creditors[ci].balance < 0.005) ci++;
    if (Math.abs(debtors[di].balance) < 0.005) di++;
  }
  return { transactions, balances };
}

// ─── Seed history ─────────────────────────────────────────────────────────────
const SEED_HISTORY: ExpenseRecord[] = [
  // 1 — Dinner at Restaurant (the canonical example)
  {
    id: "h1",
    description: "Dinner at Restaurant",
    total: 2000,
    date: "29 Aug 2026",
    friends: [
      { id: "r", name: "Rahul" },
      { id: "p", name: "Priya" },
      { id: "al", name: "Alex" },
      { id: "sa", name: "Sarah" },
    ],
    payments: { r: 1200, p: 500, al: 300, sa: 0 },
    transactions: [
      { from: "Sarah", to: "Rahul", amount: 500 },
      { from: "Alex",  to: "Rahul", amount: 200 },
    ],
    balances: [
      { id: "r",  name: "Rahul", paid: 1200, share: 500, balance: 700 },
      { id: "p",  name: "Priya", paid: 500,  share: 500, balance: 0 },
      { id: "al", name: "Alex",  paid: 300,  share: 500, balance: -200 },
      { id: "sa", name: "Sarah", paid: 0,    share: 500, balance: -500 },
    ],
    status: "settled",
  },
  // 2 — Movie + Food
  {
    id: "h2",
    description: "Movie + Food",
    total: 1800,
    date: "22 Aug 2026",
    friends: [
      { id: "am", name: "Amit" },
      { id: "ne", name: "Neha" },
      { id: "dv", name: "Dev" },
    ],
    payments: { am: 1800, ne: 0, dv: 0 },
    transactions: [
      { from: "Neha", to: "Amit", amount: 600 },
      { from: "Dev",  to: "Amit", amount: 600 },
    ],
    balances: [
      { id: "am", name: "Amit", paid: 1800, share: 600, balance: 1200 },
      { id: "ne", name: "Neha", paid: 0,    share: 600, balance: -600 },
      { id: "dv", name: "Dev",  paid: 0,    share: 600, balance: -600 },
    ],
    status: "settled",
  },
  // 3 — Weekend Trip Expenses
  {
    id: "h3",
    description: "Weekend Trip — Lonavala",
    total: 6500,
    date: "15 Aug 2026",
    friends: [
      { id: "ki", name: "Kiran" },
      { id: "me", name: "Meera" },
      { id: "rj", name: "Raj" },
      { id: "ta", name: "Tara" },
      { id: "vi", name: "Vijay" },
    ],
    payments: { ki: 3000, me: 2000, rj: 1500, ta: 0, vi: 0 },
    transactions: [
      { from: "Tara",  to: "Kiran", amount: 1300 },
      { from: "Vijay", to: "Kiran", amount: 400 },
      { from: "Vijay", to: "Meera", amount: 700 },
    ],
    balances: [
      { id: "ki", name: "Kiran", paid: 3000, share: 1300, balance: 1700 },
      { id: "me", name: "Meera", paid: 2000, share: 1300, balance: 700 },
      { id: "rj", name: "Raj",   paid: 1500, share: 1300, balance: 200 },
      { id: "ta", name: "Tara",  paid: 0,    share: 1300, balance: -1300 },
      { id: "vi", name: "Vijay", paid: 0,    share: 1300, balance: -1300 },
    ],
    status: "pending",
  },
  // 4 — Flat Groceries (everyone paid something)
  {
    id: "h4",
    description: "Monthly Flat Groceries",
    total: 3200,
    date: "10 Aug 2026",
    friends: [
      { id: "ar", name: "Aryan" },
      { id: "si", name: "Sia" },
      { id: "ro", name: "Rohit" },
      { id: "an", name: "Ananya" },
    ],
    payments: { ar: 1400, si: 900, ro: 700, an: 200 },
    transactions: [
      { from: "Ananya", to: "Aryan", amount: 600 },
      { from: "Rohit",  to: "Aryan", amount: 100 },
    ],
    balances: [
      { id: "ar", name: "Aryan",  paid: 1400, share: 800, balance: 600 },
      { id: "si", name: "Sia",    paid: 900,  share: 800, balance: 100 },
      { id: "ro", name: "Rohit",  paid: 700,  share: 800, balance: -100 },
      { id: "an", name: "Ananya", paid: 200,  share: 800, balance: -600 },
    ],
    status: "settled",
  },
  // 5 — Office Farewell Party
  {
    id: "h5",
    description: "Office Farewell Party",
    total: 4800,
    date: "28 Jul 2026",
    friends: [
      { id: "pr", name: "Preethi" },
      { id: "su", name: "Suresh" },
      { id: "la", name: "Lavanya" },
      { id: "ma", name: "Manish" },
      { id: "di", name: "Divya" },
      { id: "kr", name: "Krish" },
    ],
    payments: { pr: 2400, su: 1200, la: 600, ma: 600, di: 0, kr: 0 },
    transactions: [
      { from: "Divya", to: "Preethi", amount: 800 },
      { from: "Krish", to: "Preethi", amount: 800 },
    ],
    balances: [
      { id: "pr", name: "Preethi", paid: 2400, share: 800, balance: 1600 },
      { id: "su", name: "Suresh",  paid: 1200, share: 800, balance: 400 },
      { id: "la", name: "Lavanya", paid: 600,  share: 800, balance: -200 },
      { id: "ma", name: "Manish",  paid: 600,  share: 800, balance: -200 },
      { id: "di", name: "Divya",   paid: 0,    share: 800, balance: -800 },
      { id: "kr", name: "Krish",   paid: 0,    share: 800, balance: -800 },
    ],
    status: "settled",
  },
  // 6 — Cab + Snacks after college fest
  {
    id: "h6",
    description: "College Fest — Cab & Snacks",
    total: 960,
    date: "20 Jul 2026",
    friends: [
      { id: "is", name: "Ishaan" },
      { id: "pa", name: "Pallavi" },
      { id: "za", name: "Zara" },
    ],
    payments: { is: 960, pa: 0, za: 0 },
    transactions: [
      { from: "Pallavi", to: "Ishaan", amount: 320 },
      { from: "Zara",    to: "Ishaan", amount: 320 },
    ],
    balances: [
      { id: "is", name: "Ishaan",  paid: 960, share: 320, balance: 640 },
      { id: "pa", name: "Pallavi", paid: 0,   share: 320, balance: -320 },
      { id: "za", name: "Zara",    paid: 0,   share: 320, balance: -320 },
    ],
    status: "pending",
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function uid() { return Math.random().toString(36).slice(2, 9); }
function fmt(n: number) {
  if (n === 0) return "₹0";
  const abs = Math.abs(n);
  const str = abs % 1 === 0 ? abs.toLocaleString("en-IN") : abs.toFixed(2);
  return `₹${str}`;
}

const AVATAR_PALETTE = [
  ["bg-indigo-100 text-indigo-700", "bg-indigo-900 text-indigo-300"],
  ["bg-violet-100 text-violet-700", "bg-violet-900 text-violet-300"],
  ["bg-blue-100 text-blue-700", "bg-blue-900 text-blue-300"],
  ["bg-fuchsia-100 text-fuchsia-700", "bg-fuchsia-900 text-fuchsia-300"],
  ["bg-emerald-100 text-emerald-700", "bg-emerald-900 text-emerald-300"],
  ["bg-rose-100 text-rose-700", "bg-rose-900 text-rose-300"],
  ["bg-amber-100 text-amber-700", "bg-amber-900 text-amber-300"],
  ["bg-sky-100 text-sky-700", "bg-sky-900 text-sky-300"],
];
function avatarColor(name: string, dark: boolean) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  const pair = AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
  return dark ? pair[1] : pair[0];
}
function initials(name: string) {
  return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
}

function Avatar({ name, dark, size = "md" }: { name: string; dark: boolean; size?: "xs" | "sm" | "md" | "lg" }) {
  const sz = { xs: "w-6 h-6 text-xs", sm: "w-8 h-8 text-xs", md: "w-10 h-10 text-sm", lg: "w-12 h-12 text-base" }[size];
  return (
    <div className={`${sz} ${avatarColor(name, dark)} rounded-full flex items-center justify-center font-bold font-display flex-shrink-0 transition-colors duration-300`}>
      {initials(name)}
    </div>
  );
}

// ─── Icons ────────────────────────────────────────────────────────────────────
const I = {
  logo:    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5M8 3H3v5M21 3l-7 7M3 3l7 7M16 21h5v-5M8 21H3v-5M21 21l-7-7M3 21l7-7"/></svg>,
  plus:    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>,
  x:       <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>,
  check:   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 13l4 4L19 7"/></svg>,
  arrow:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>,
  arrowD:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12l7 7 7-7"/></svg>,
  back:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>,
  copy:    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  share:   <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>,
  sun:     <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  moon:    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>,
  warn:    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  history: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  users:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  tag:     <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>,
  close:   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>,
};

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [dark, setDark] = useState(false);
  const [view, setView] = useState<View>("dashboard");
  const [step, setStep] = useState<Step>(1);
  const [history, setHistory] = useState<ExpenseRecord[]>(SEED_HISTORY);

  // Step 1 state
  const [friends, setFriends] = useState<Friend[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [nameErr, setNameErr] = useState("");

  // Step 2 state
  const [total, setTotal] = useState("");
  const [desc, setDesc]   = useState("");
  const [payments, setPayments] = useState<Record<string, string>>({});

  // Step 3 result
  const [result, setResult] = useState<{ transactions: Transaction[]; balances: Balance[] } | null>(null);

  // Share modal
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // View record detail
  const [detailId, setDetailId] = useState<string | null>(null);

  const howRef = useRef<HTMLDivElement>(null);

  // ── Derived ──────────────────────────────────────────────────────────────
  const totalPaid = friends.reduce((s, f) => s + (parseFloat(payments[f.id] || "0") || 0), 0);
  const totalNum  = parseFloat(total) || 0;
  const diff      = Math.abs(totalNum - totalPaid);
  const payMatch  = diff < 0.01;
  const shareAmt  = friends.length > 0 && totalNum > 0 ? totalNum / friends.length : 0;

  // ── Actions ───────────────────────────────────────────────────────────────
  function addFriend() {
    const t = nameInput.trim();
    if (!t) { setNameErr("Please enter a name."); return; }
    if (friends.some(f => f.name.toLowerCase() === t.toLowerCase())) { setNameErr("Already added."); return; }
    setFriends(prev => [...prev, { id: uid(), name: t }]);
    setNameInput(""); setNameErr("");
  }

  function removeFriend(id: string) {
    setFriends(prev => prev.filter(f => f.id !== id));
    setPayments(prev => { const n = { ...prev }; delete n[id]; return n; });
  }

  function goStep2() {
    if (friends.length < 2) { setNameErr("Add at least 2 people."); return; }
    setNameErr(""); setStep(2);
  }

  function calculate() {
    const res = computeSettlement(friends, Object.fromEntries(Object.entries(payments).map(([k, v]) => [k, parseFloat(v) || 0])), totalNum);
    setResult(res);
    const allSettled = res.transactions.length === 0 || res.balances.every(b => Math.abs(b.balance) < 0.01);
    const record: ExpenseRecord = {
      id: uid(), description: desc || "Shared Expense", total: totalNum,
      friends, payments: Object.fromEntries(Object.entries(payments).map(([k, v]) => [k, parseFloat(v) || 0])),
      transactions: res.transactions, balances: res.balances,
      date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      status: allSettled ? "settled" : "pending",
    };
    setHistory(prev => [record, ...prev]);
    setDetailId(record.id);
    setStep(3);
  }

  function resetCreate() {
    setFriends([]); setNameInput(""); setNameErr(""); setTotal(""); setDesc(""); setPayments({}); setResult(null); setDetailId(null); setStep(1);
  }

  function startNew() { resetCreate(); setView("create"); }

  function goHome() { setView("dashboard"); resetCreate(); }

  function copyText() {
    if (!result || !detailId) return;
    const rec = history.find(h => h.id === detailId) || { description: desc, total: totalNum, transactions: result.transactions };
    const lines = [`${rec.description} Settlement\nTotal: ${fmt(rec.total)}\n`];
    result.transactions.forEach(t => lines.push(`${t.from} → ${t.to}: ${fmt(t.amount)}`));
    if (result.transactions.length === 0) lines.push("Everyone is settled — no payments needed.");
    navigator.clipboard.writeText(lines.join("\n")).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  // ── Theme ─────────────────────────────────────────────────────────────────
  const bg     = dark ? "bg-gray-950" : "bg-slate-50";
  const card   = dark ? "bg-gray-900 border-gray-800" : "bg-white border-slate-100";
  const txt    = dark ? "text-gray-100" : "text-slate-900";
  const muted  = dark ? "text-gray-400" : "text-slate-500";
  const sub    = dark ? "text-gray-500" : "text-slate-400";
  const hr     = dark ? "border-gray-800" : "border-slate-100";
  const inp    = dark
    ? "bg-gray-800 border-gray-700 text-gray-100 placeholder-gray-600 focus:border-indigo-500 focus:ring-indigo-900/50"
    : "bg-white border-slate-200 text-slate-900 placeholder-slate-300 focus:border-indigo-400 focus:ring-indigo-100";

  // ── Detail record ─────────────────────────────────────────────────────────
  const detailRecord = detailId ? history.find(h => h.id === detailId) : null;
  const displayTx    = result?.transactions ?? detailRecord?.transactions ?? [];
  const displayBal   = result?.balances     ?? detailRecord?.balances     ?? [];

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className={`min-h-full font-display transition-colors duration-300 ${bg}`}>

      {/* ── HEADER ───────────────────────────────────────────────────────── */}
      <header className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors duration-300 ${dark ? "bg-gray-950/90 border-gray-800" : "bg-white/90 border-slate-100"} shadow-sm`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button onClick={goHome} className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl flex items-center justify-center text-white shadow-sm group-hover:shadow-md transition-shadow">
              {I.logo}
            </div>
            <span className={`text-xl font-extrabold tracking-tight ${txt}`}>SplitWise</span>
          </button>
          <nav className="hidden md:flex items-center gap-7">
            <button onClick={goHome} className={`text-sm font-medium transition-colors ${view === "dashboard" ? "text-indigo-600" : `${muted} hover:text-indigo-500`}`}>Home</button>
            <button onClick={startNew} className={`text-sm font-medium transition-colors ${view === "create" ? "text-indigo-600" : `${muted} hover:text-indigo-500`}`}>New Expense</button>
            <button onClick={() => { goHome(); setTimeout(() => howRef.current?.scrollIntoView({ behavior: "smooth" }), 100); }} className={`text-sm font-medium ${muted} hover:text-indigo-500 transition-colors`}>How It Works</button>
          </nav>
          <div className="flex items-center gap-3">
            <button onClick={() => setDark(!dark)} className={`relative w-11 h-6 rounded-full transition-all duration-300 ${dark ? "bg-indigo-600" : "bg-slate-200"}`} aria-label="Toggle dark mode">
              <div className={`absolute top-0.5 w-5 h-5 rounded-full flex items-center justify-center shadow transition-all duration-300 ${dark ? "left-5 bg-indigo-200 text-indigo-700" : "left-0.5 bg-white text-slate-500"}`}>
                {dark ? I.moon : I.sun}
              </div>
            </button>
            <button onClick={startNew} className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 hidden sm:flex items-center gap-1.5">
              {I.plus} Create New Split
            </button>
          </div>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* DASHBOARD                                                           */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {view === "dashboard" && (
        <div>
          {/* Hero */}
          <section className={`relative overflow-hidden pt-16 pb-20 md:pt-24 md:pb-28 ${dark ? "bg-gray-950" : ""}`}>
            {!dark && <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 via-slate-50 to-violet-50 pointer-events-none" />}
            {!dark && <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-violet-200/40 to-transparent rounded-full blur-3xl pointer-events-none" />}
            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 grid md:grid-cols-2 gap-12 items-center">
              <div className="fade-up">
                <div className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-6 border ${dark ? "bg-indigo-950 border-indigo-800 text-indigo-400" : "bg-indigo-50 border-indigo-100 text-indigo-600"}`}>
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                  <span className="text-xs font-bold tracking-wide">Smart settlement engine</span>
                </div>
                <h1 className={`text-4xl sm:text-5xl font-extrabold leading-[1.12] mb-5 ${txt}`}>
                  Stop doing group<br />
                  <span className="grad">expense math</span> manually.
                </h1>
                <p className={`text-lg leading-relaxed mb-8 max-w-md ${muted}`}>
                  Track who paid, calculate everyone's fair share, and instantly find out who owes whom — with the fewest possible transactions.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button onClick={startNew} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-xl transition-all shadow-md hover:shadow-lg active:scale-95 flex items-center gap-2">
                    Start Splitting {I.arrow}
                  </button>
                  <button onClick={() => howRef.current?.scrollIntoView({ behavior: "smooth" })} className={`border font-semibold px-6 py-3 rounded-xl transition-all shadow-sm hover:shadow-md ${dark ? "border-gray-700 text-gray-300 hover:border-indigo-500 hover:text-indigo-400 bg-gray-900" : "border-slate-200 text-slate-700 hover:border-indigo-200 hover:text-indigo-600 bg-white"}`}>
                    How It Works
                  </button>
                </div>
              </div>
              {/* Hero visual */}
              <HeroVisual dark={dark} onStart={startNew} />
            </div>
          </section>

          {/* Recent expenses */}
          {history.length > 0 && (
            <section className={`py-16 ${dark ? "bg-gray-950" : "bg-white"}`}>
              <div className="max-w-5xl mx-auto px-4 sm:px-6">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h2 className={`text-2xl font-extrabold ${txt}`}>Recent Expenses</h2>
                    <p className={`text-sm mt-0.5 ${muted}`}>{history.length} expense{history.length !== 1 ? "s" : ""} tracked</p>
                  </div>
                  <button onClick={startNew} className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1.5 transition-colors">
                    {I.plus} New
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {history.map((rec, idx) => (
                    <button
                      key={rec.id}
                      onClick={() => { setDetailId(rec.id); setResult({ transactions: rec.transactions, balances: rec.balances }); setFriends(rec.friends); setTotal(String(rec.total)); setDesc(rec.description); setStep(3); setView("create"); }}
                      className={`text-left border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 fade-up ${card}`}
                      style={{ animationDelay: `${idx * 60}ms` }}
                    >
                      {/* Top row */}
                      <div className="flex items-start justify-between mb-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${dark ? "bg-indigo-950 text-indigo-400" : "bg-indigo-50 text-indigo-600"}`}>{I.tag}</div>
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${rec.status === "settled" ? dark ? "bg-green-900 text-green-400" : "bg-green-50 text-green-600" : dark ? "bg-amber-900 text-amber-400" : "bg-amber-50 text-amber-600"}`}>
                          {rec.status === "settled" ? "✓ Settled" : "⏳ Pending"}
                        </span>
                      </div>

                      {/* Title + amount */}
                      <h3 className={`font-bold text-sm mb-0.5 ${txt}`}>{rec.description}</h3>
                      <div className={`text-xl font-extrabold mb-3 ${dark ? "text-indigo-400" : "text-indigo-600"}`}>{fmt(rec.total)}</div>

                      {/* Meta */}
                      <div className={`flex items-center justify-between text-xs mb-3 ${sub}`}>
                        <span className="flex items-center gap-1">{I.users} {rec.friends.length} people · ₹{Math.round(rec.total / rec.friends.length)}/each</span>
                      </div>

                      {/* Avatar stack */}
                      <div className="flex items-center gap-1 mb-3">
                        {rec.friends.slice(0, 5).map((f, fi) => (
                          <div key={f.id} className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold -ml-${fi > 0 ? 1 : 0} ${avatarColor(f.name, dark)} ${dark ? "border-gray-900" : "border-white"}`} style={{ marginLeft: fi > 0 ? -6 : 0, zIndex: fi }}>
                            {initials(f.name)}
                          </div>
                        ))}
                        {rec.friends.length > 5 && <span className={`text-xs ml-1 ${sub}`}>+{rec.friends.length - 5}</span>}
                      </div>

                      {/* Settlement preview — first 2 txns */}
                      {rec.transactions.length > 0 ? (
                        <div className={`rounded-xl p-2.5 border text-xs space-y-1.5 ${dark ? "bg-gray-800/60 border-gray-700" : "bg-slate-50 border-slate-100"}`}>
                          {rec.transactions.slice(0, 2).map((t, ti) => (
                            <div key={ti} className="flex items-center gap-1.5">
                              <span className={`font-medium ${dark ? "text-gray-300" : "text-slate-600"}`}>{t.from}</span>
                              <span className={sub}>→</span>
                              <span className={`font-medium ${dark ? "text-gray-300" : "text-slate-600"}`}>{t.to}</span>
                              <span className={`ml-auto font-bold ${dark ? "text-indigo-400" : "text-indigo-600"}`}>{fmt(t.amount)}</span>
                            </div>
                          ))}
                          {rec.transactions.length > 2 && (
                            <p className={`text-xs ${sub}`}>+{rec.transactions.length - 2} more transaction{rec.transactions.length - 2 > 1 ? "s" : ""}</p>
                          )}
                        </div>
                      ) : (
                        <div className={`rounded-xl p-2.5 border text-xs text-center ${dark ? "bg-green-900/20 border-green-800 text-green-500" : "bg-green-50 border-green-100 text-green-600"}`}>
                          All settled — no payments needed
                        </div>
                      )}

                      {/* Date footer */}
                      <div className={`mt-3 pt-3 border-t flex items-center gap-1 text-xs ${hr} ${sub}`}>
                        {I.history} {rec.date}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* How it works */}
          <section ref={howRef} className={`py-20 ${dark ? "bg-gray-900" : "bg-slate-50"}`}>
            <div className="max-w-5xl mx-auto px-4 sm:px-6">
              <div className="text-center mb-14">
                <span className="text-xs font-bold tracking-widest text-indigo-500 uppercase mb-3 block">Simple process</span>
                <h2 className={`text-3xl sm:text-4xl font-extrabold ${txt}`}>How It Works</h2>
                <p className={`mt-3 max-w-md mx-auto ${muted}`}>Four steps from bill to settled — no mental math required.</p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  { n: "01", title: "Add Friends", body: "Add everyone who participated in the shared expense." },
                  { n: "02", title: "Enter Payments", body: "Record how much each person actually paid towards the bill." },
                  { n: "03", title: "Calculate Share", body: "We compute each person's fair share and their balance." },
                  { n: "04", title: "Settle Up", body: "Get the minimal set of transactions — exactly who pays whom." },
                ].map(({ n, title, body }) => (
                  <div key={n} className={`border rounded-2xl p-6 relative overflow-hidden transition-colors ${card}`}>
                    <div className={`absolute -top-3 -right-2 text-7xl font-extrabold select-none pointer-events-none ${dark ? "text-gray-800" : "text-slate-100"}`}>{n}</div>
                    <div className={`text-xs font-bold text-indigo-500 mb-3`}>{n}</div>
                    <h3 className={`font-bold mb-2 ${txt}`}>{title}</h3>
                    <p className={`text-sm leading-relaxed ${muted}`}>{body}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* CREATE FLOW                                                         */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {view === "create" && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
          {/* Breadcrumb back */}
          <button onClick={goHome} className={`flex items-center gap-2 text-sm font-medium mb-6 ${muted} hover:text-indigo-500 transition-colors`}>
            {I.back} Dashboard
          </button>

          {/* Progress stepper */}
          {step < 3 && (
            <div className="flex items-center gap-0 mb-10">
              {(["Friends", "Payments", "Settlement"] as const).map((label, i) => {
                const s = (i + 1) as Step;
                const active = step === s;
                const done   = step > s;
                return (
                  <div key={label} className="flex items-center flex-1 last:flex-none">
                    <div className={`flex flex-col items-center gap-1.5 ${active ? "" : done ? "opacity-80" : "opacity-40"}`}>
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${done ? "bg-green-500 text-white" : active ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : dark ? "bg-gray-800 text-gray-500" : "bg-slate-100 text-slate-400"}`}>
                        {done ? I.check : s}
                      </div>
                      <span className={`text-xs font-semibold hidden sm:block ${active ? "text-indigo-600" : muted}`}>{label}</span>
                    </div>
                    {i < 2 && <div className={`flex-1 h-0.5 mx-2 transition-all duration-500 ${done ? "bg-green-400" : dark ? "bg-gray-800" : "bg-slate-100"}`} />}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── STEP 1 ── */}
          {step === 1 && (
            <div className="fade-up">
              <h2 className={`text-2xl font-extrabold mb-1 ${txt}`}>Who was part of this expense?</h2>
              <p className={`text-sm mb-8 ${muted}`}>Add all the people splitting this bill.</p>
              <div className={`border rounded-2xl p-6 shadow-sm ${card}`}>
                <label className={`block text-sm font-semibold mb-2 ${txt}`}>Add a person</label>
                <div className="flex gap-2 mb-1">
                  <input
                    type="text" value={nameInput}
                    onChange={e => { setNameInput(e.target.value); setNameErr(""); }}
                    onKeyDown={e => e.key === "Enter" && addFriend()}
                    placeholder="Enter name (e.g. Rahul)"
                    className={`flex-1 border rounded-xl px-4 py-2.5 text-sm outline-none transition-all focus:ring-2 ${inp}`}
                  />
                  <button onClick={addFriend} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl flex items-center gap-1.5 font-semibold text-sm transition-all active:scale-95 shadow-sm">
                    {I.plus} Add
                  </button>
                </div>
                {nameErr && <p className="text-red-500 text-xs mt-1 font-medium">{nameErr}</p>}

                {friends.length > 0 ? (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {friends.map(f => (
                      <div key={f.id} className={`pop flex items-center gap-2 rounded-full pl-1 pr-2.5 py-1 border ${dark ? "bg-indigo-950 border-indigo-800" : "bg-indigo-50 border-indigo-100"}`}>
                        <Avatar name={f.name} dark={dark} size="xs" />
                        <span className={`text-sm font-semibold ${dark ? "text-indigo-300" : "text-indigo-800"}`}>{f.name}</span>
                        <button onClick={() => removeFriend(f.id)} className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${dark ? "bg-indigo-800 hover:bg-red-700 text-indigo-400 hover:text-white" : "bg-indigo-200 hover:bg-red-400 text-indigo-600 hover:text-white"}`}>{I.x}</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={`mt-5 py-8 border-2 border-dashed rounded-xl text-center ${dark ? "border-gray-700" : "border-slate-100"}`}>
                    <p className={`text-sm ${sub}`}>No people added yet. Add at least 2.</p>
                  </div>
                )}

                <div className={`mt-5 pt-5 border-t flex items-center justify-between ${hr}`}>
                  <span className={`text-sm ${muted}`}>{friends.length} {friends.length === 1 ? "person" : "people"} added</span>
                  <button onClick={goStep2} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-xl transition-all active:scale-95 flex items-center gap-2 shadow-sm text-sm">
                    Continue {I.arrow}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <div className="fade-up">
              <h2 className={`text-2xl font-extrabold mb-1 ${txt}`}>Tell us about the expense</h2>
              <p className={`text-sm mb-8 ${muted}`}>Enter the total and record who paid how much.</p>
              <div className={`border rounded-2xl p-6 shadow-sm space-y-6 ${card}`}>
                {/* Total */}
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${txt}`}>Total Expense</label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400 font-bold text-xl pointer-events-none">₹</span>
                    <input
                      type="number" value={total} min="0"
                      onChange={e => setTotal(e.target.value)}
                      placeholder="0"
                      className={`w-full border rounded-xl pl-10 pr-4 py-3 text-xl font-bold outline-none transition-all focus:ring-2 ${inp}`}
                    />
                  </div>
                </div>
                {/* Description */}
                <div>
                  <label className={`block text-sm font-semibold mb-2 ${txt}`}>Description <span className={`font-normal ${sub}`}>(optional)</span></label>
                  <input type="text" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Dinner, movie tickets, groceries…"
                    className={`w-full border rounded-xl px-4 py-2.5 text-sm outline-none transition-all focus:ring-2 ${inp}`}
                  />
                </div>
                {/* Payments */}
                <div>
                  <label className={`block text-sm font-semibold mb-1 ${txt}`}>Who Paid?</label>
                  <p className={`text-xs mb-3 ${sub}`}>Enter 0 for anyone who didn't pay.</p>
                  <div className="space-y-2">
                    {friends.map(f => (
                      <div key={f.id} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border transition-colors ${dark ? "bg-gray-800/50 border-gray-700/50" : "bg-slate-50 border-slate-100"}`}>
                        <Avatar name={f.name} dark={dark} size="sm" />
                        <span className={`flex-1 text-sm font-semibold ${txt}`}>{f.name}</span>
                        <div className="relative w-32">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-indigo-400 font-bold text-sm pointer-events-none">₹</span>
                          <input
                            type="number" min="0"
                            value={payments[f.id] ?? ""}
                            onChange={e => setPayments(prev => ({ ...prev, [f.id]: e.target.value }))}
                            placeholder="0"
                            className={`w-full border rounded-lg pl-7 pr-2 py-1.5 text-sm font-semibold outline-none transition-all focus:ring-1 text-right ${inp}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  {/* Running total */}
                  <div className={`mt-4 rounded-xl p-4 border transition-colors ${payMatch ? dark ? "bg-green-900/20 border-green-800" : "bg-green-50 border-green-200" : dark ? "bg-amber-900/20 border-amber-800" : "bg-amber-50 border-amber-200"}`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-sm font-semibold ${payMatch ? "text-green-600" : "text-amber-600"}`}>Total Paid</span>
                      <span className={`text-lg font-extrabold ${payMatch ? "text-green-600" : "text-amber-600"}`}>{fmt(totalPaid)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className={`text-xs ${muted}`}>Expense</span>
                      <span className={`text-xs font-semibold ${muted}`}>{fmt(totalNum)}</span>
                    </div>
                    {!payMatch && totalNum > 0 && (
                      <div className={`mt-2 pt-2 border-t flex items-start gap-2 ${dark ? "border-amber-800" : "border-amber-200"}`}>
                        <span className="text-amber-500 mt-0.5">{I.warn}</span>
                        <div>
                          <p className="text-amber-600 text-xs font-semibold">Payments don't match the total expense.</p>
                          <p className={`text-xs mt-0.5 ${muted}`}>
                            {totalPaid < totalNum ? `Remaining: ${fmt(totalNum - totalPaid)}` : `Over by: ${fmt(totalPaid - totalNum)}`}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className={`pt-4 border-t flex items-center justify-between ${hr}`}>
                  <button onClick={() => setStep(1)} className={`flex items-center gap-1.5 text-sm font-medium ${muted} hover:text-indigo-500 transition-colors`}>
                    {I.back} Back
                  </button>
                  <button
                    onClick={calculate}
                    disabled={!payMatch || totalNum <= 0}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-5 py-2.5 rounded-xl transition-all active:scale-95 flex items-center gap-2 shadow-sm text-sm"
                  >
                    Calculate Settlement {I.arrow}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 3 — SETTLEMENT ── */}
          {step === 3 && result && (
            <SettlementView
              result={result}
              friends={friends}
              total={totalNum}
              description={desc || detailRecord?.description || "Shared Expense"}
              dark={dark}
              card={card} txt={txt} muted={muted} sub={sub} hr={hr}
              onSplitAnother={startNew}
              onDone={goHome}
              onShare={() => setShareOpen(true)}
            />
          )}
        </div>
      )}

      {/* ── SHARE MODAL ──────────────────────────────────────────────────── */}
      {shareOpen && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShareOpen(false)}>
          <div className={`relative w-full max-w-sm rounded-3xl p-6 shadow-2xl fade-up ${dark ? "bg-gray-900 border border-gray-700" : "bg-white"}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className={`font-extrabold text-lg ${txt}`}>Share Settlement</h3>
              <button onClick={() => setShareOpen(false)} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${dark ? "bg-gray-800 hover:bg-gray-700 text-gray-400" : "bg-slate-100 hover:bg-slate-200 text-slate-500"}`}>{I.close}</button>
            </div>
            <div className={`rounded-2xl p-4 text-sm space-y-2 border mb-5 font-mono ${dark ? "bg-gray-800 border-gray-700 text-gray-300" : "bg-slate-50 border-slate-100 text-slate-700"}`}>
              <p className="font-bold font-display">{desc || "Settlement"}</p>
              <p className={sub}>Total: {fmt(totalNum)}</p>
              <div className="pt-1 space-y-1">
                {result.transactions.length === 0
                  ? <p className="text-green-600">Everyone is settled — no payments needed.</p>
                  : result.transactions.map((t, i) => (
                    <p key={i}>{t.from} → {t.to}: {fmt(t.amount)}</p>
                  ))
                }
              </div>
            </div>
            <button onClick={copyText} className={`w-full flex items-center justify-center gap-2 font-semibold py-2.5 rounded-xl text-sm transition-all ${copied ? "bg-green-500 text-white" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`}>
              {copied ? <>{I.check} Copied!</> : <>{I.copy} Copy Summary</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Settlement View ──────────────────────────────────────────────────────────
function SettlementView({ result, friends, total, description, dark, card, txt, muted, sub, hr, onSplitAnother, onDone, onShare }: {
  result: { transactions: Transaction[]; balances: Balance[] };
  friends: Friend[]; total: number; description: string; dark: boolean;
  card: string; txt: string; muted: string; sub: string; hr: string;
  onSplitAnother: () => void; onDone: () => void; onShare: () => void;
}) {
  const share = friends.length > 0 ? total / friends.length : 0;
  const fullySettled = result.transactions.length === 0;

  return (
    <div className="fade-up space-y-5">
      {/* Success header */}
      <div className={`border rounded-2xl p-6 shadow-sm ${card}`}>
        <div className="flex items-center gap-4 mb-4">
          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600 text-xl">
            ✓
          </div>
          <div>
            <h2 className={`text-xl font-extrabold ${txt}`}>Your settlement is ready!</h2>
            <p className={`text-sm ${muted}`}>Everyone's fair share is <strong className="text-indigo-600">{fmt(share)}</strong></p>
          </div>
        </div>
        {/* Summary row */}
        <div className={`grid grid-cols-4 gap-0 rounded-xl overflow-hidden border ${dark ? "border-gray-700" : "border-slate-100"}`}>
          {[
            ["Total", fmt(total)],
            ["People", String(friends.length)],
            ["Each Pays", fmt(share)],
            ["Transactions", String(result.transactions.length)],
          ].map(([label, val], i) => (
            <div key={label} className={`text-center py-3 px-2 ${i < 3 ? `border-r ${dark ? "border-gray-700" : "border-slate-100"}` : ""} ${dark ? "bg-gray-800/40" : "bg-slate-50"}`}>
              <div className={`text-base font-extrabold ${dark ? "text-indigo-400" : "text-indigo-600"}`}>{val}</div>
              <div className={`text-xs mt-0.5 ${sub}`}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Transactions — hero section */}
      <div className={`border rounded-2xl p-6 shadow-sm ${card}`}>
        <h3 className={`font-extrabold mb-1 ${txt}`}>Who Pays Whom?</h3>
        <p className={`text-xs mb-5 ${muted}`}>
          {fullySettled ? "Everyone is already settled — no payments needed!" : `${result.transactions.length} transaction${result.transactions.length !== 1 ? "s" : ""} needed to settle all debts`}
        </p>
        {fullySettled ? (
          <div className={`flex flex-col items-center py-8 rounded-xl ${dark ? "bg-green-900/20" : "bg-green-50"}`}>
            <div className="text-4xl mb-2">🎉</div>
            <p className="text-green-600 font-bold">Everyone paid their exact share!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {result.transactions.map((t, i) => (
              <TransactionCard key={i} t={t} dark={dark} card={card} txt={txt} muted={muted} idx={i} />
            ))}
          </div>
        )}
      </div>

      {/* Balance summary */}
      <div className={`border rounded-2xl p-6 shadow-sm ${card}`}>
        <h3 className={`font-extrabold mb-4 ${txt}`}>Balance Summary</h3>
        <div className="space-y-2.5">
          {result.balances.map(b => {
            const positive = b.balance > 0.005;
            const negative = b.balance < -0.005;
            return (
              <div key={b.id} className={`flex items-center gap-3 rounded-xl px-4 py-3 border transition-colors ${positive ? dark ? "bg-green-900/20 border-green-800" : "bg-green-50 border-green-100" : negative ? dark ? "bg-red-900/20 border-red-800" : "bg-red-50 border-red-100" : dark ? "bg-gray-800/40 border-gray-700" : "bg-slate-50 border-slate-100"}`}>
                <Avatar name={b.name} dark={dark} size="sm" />
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold text-sm ${txt}`}>{b.name}</p>
                  <p className={`text-xs ${muted}`}>Paid {fmt(b.paid)} · Share {fmt(b.share)}</p>
                </div>
                <div className="text-right">
                  <p className={`font-extrabold text-sm ${positive ? "text-green-600" : negative ? "text-red-500" : dark ? "text-gray-400" : "text-slate-400"}`}>
                    {positive ? `+${fmt(b.balance)}` : negative ? `-${fmt(Math.abs(b.balance))}` : "₹0"}
                  </p>
                  <p className={`text-xs ${positive ? "text-green-500" : negative ? "text-red-400" : sub}`}>
                    {positive ? "Should receive" : negative ? "Needs to pay" : "Settled"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className={`border rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row gap-3 ${card}`}>
        <button onClick={onDone} className={`flex-1 border font-semibold py-2.5 rounded-xl transition-all text-sm ${dark ? "border-gray-700 text-gray-300 hover:border-indigo-500 hover:text-indigo-400 bg-gray-900" : "border-slate-200 text-slate-700 hover:border-indigo-200 hover:text-indigo-600 bg-white"}`}>
          Done
        </button>
        <button onClick={onSplitAnother} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition-all shadow-sm hover:shadow-md active:scale-95 text-sm">
          Split Another Expense
        </button>
        <button onClick={onShare} className={`sm:w-auto flex items-center justify-center gap-2 border font-semibold py-2.5 px-4 rounded-xl transition-all text-sm text-indigo-600 ${dark ? "border-indigo-800 bg-indigo-950 hover:bg-indigo-900" : "border-indigo-200 bg-indigo-50 hover:bg-indigo-100"}`}>
          {I.share} Share
        </button>
      </div>
    </div>
  );
}

// ─── Transaction Card ─────────────────────────────────────────────────────────
function TransactionCard({ t, dark, card, txt, muted, idx }: { t: Transaction; dark: boolean; card: string; txt: string; muted: string; idx: number }) {
  return (
    <div className={`pop border rounded-2xl overflow-hidden ${dark ? "border-indigo-900 bg-gradient-to-r from-indigo-950 to-violet-950" : "border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50"}`} style={{ animationDelay: `${idx * 80}ms` }}>
      <div className="p-4 flex items-center gap-3">
        {/* From */}
        <div className="flex flex-col items-center gap-1 flex-1">
          <Avatar name={t.from} dark={dark} size="md" />
          <span className={`text-xs font-semibold text-center ${dark ? "text-gray-300" : "text-slate-700"}`}>{t.from}</span>
          <span className={`text-xs ${muted}`}>pays</span>
        </div>
        {/* Arrow + amount */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0">
          <div className={`text-lg font-extrabold ${dark ? "text-indigo-300" : "text-indigo-700"}`}>{fmt(t.amount)}</div>
          <div className="flex items-center gap-1">
            <div className={`h-0.5 w-8 ${dark ? "bg-indigo-700" : "bg-indigo-300"}`} />
            <div className={`w-0 h-0 border-t-4 border-b-4 border-l-8 border-transparent ${dark ? "border-l-indigo-500" : "border-l-indigo-400"}`} />
          </div>
        </div>
        {/* To */}
        <div className="flex flex-col items-center gap-1 flex-1">
          <Avatar name={t.to} dark={dark} size="md" />
          <span className={`text-xs font-semibold text-center ${dark ? "text-gray-300" : "text-slate-700"}`}>{t.to}</span>
          <span className={`text-xs ${muted}`}>receives</span>
        </div>
      </div>
    </div>
  );
}

// ─── Hero Visual ──────────────────────────────────────────────────────────────
function HeroVisual({ dark, onStart }: { dark: boolean; onStart: () => void }) {
  const people = [
    { name: "Rahul", paid: 1200, share: 500, balance: 700 },
    { name: "Priya", paid: 500,  share: 500, balance: 0 },
    { name: "Alex",  paid: 300,  share: 500, balance: -200 },
    { name: "Sarah", paid: 0,    share: 500, balance: -500 },
  ];
  const txns = [
    { from: "Sarah", to: "Rahul", amount: 500 },
    { from: "Alex",  to: "Rahul", amount: 200 },
  ];
  return (
    <div className="flex justify-center md:justify-end">
      <div className={`relative w-full max-w-xs rounded-3xl p-5 shadow-2xl border transition-colors duration-300 ${dark ? "bg-gray-900 border-gray-700" : "bg-white border-slate-100"}`}>
        {/* Glow */}
        <div className="absolute inset-0 -m-4 rounded-[2.5rem] bg-gradient-to-br from-indigo-400/10 to-violet-400/10 blur-2xl pointer-events-none" />
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className={`text-xs font-bold uppercase tracking-widest ${dark ? "text-gray-500" : "text-slate-400"}`}>Dinner at Restaurant</p>
            <p className={`text-2xl font-extrabold font-display ${dark ? "text-indigo-400" : "text-indigo-600"}`}>₹2,000</p>
          </div>
          <div className={`text-xs font-semibold px-2.5 py-1 rounded-full ${dark ? "bg-green-900 text-green-400" : "bg-green-50 text-green-600"}`}>✓ Settled</div>
        </div>
        {/* Balance rows */}
        <div className="space-y-2 mb-4">
          {people.map(p => (
            <div key={p.name} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${dark ? "bg-gray-800/60" : "bg-slate-50"}`}>
              <Avatar name={p.name} dark={dark} size="xs" />
              <span className={`flex-1 text-xs font-semibold ${dark ? "text-gray-300" : "text-slate-700"}`}>{p.name}</span>
              <span className={`text-xs font-bold ${p.balance > 0 ? "text-green-600" : p.balance < 0 ? "text-red-500" : dark ? "text-gray-500" : "text-slate-400"}`}>
                {p.balance > 0 ? `+₹${p.balance}` : p.balance < 0 ? `-₹${Math.abs(p.balance)}` : "Settled"}
              </span>
            </div>
          ))}
        </div>
        {/* Transactions */}
        <div className={`rounded-xl p-3 border text-xs space-y-2 ${dark ? "bg-indigo-950 border-indigo-800" : "bg-indigo-50 border-indigo-100"}`}>
          <p className={`font-bold text-xs uppercase tracking-wide ${dark ? "text-indigo-400" : "text-indigo-600"}`}>Settlement</p>
          {txns.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <Avatar name={t.from} dark={dark} size="xs" />
              <span className={dark ? "text-gray-400" : "text-slate-500"}>→</span>
              <Avatar name={t.to} dark={dark} size="xs" />
              <span className={`font-bold ${dark ? "text-indigo-300" : "text-indigo-700"}`}>₹{t.amount}</span>
            </div>
          ))}
        </div>
        <button onClick={onStart} className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all active:scale-95 flex items-center justify-center gap-2">
          Try it yourself {I.arrow}
        </button>
      </div>
    </div>
  );
}
