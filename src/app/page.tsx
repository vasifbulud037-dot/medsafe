"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ask,
  checkInteractions,
  onDeviceStatus,
  scanMedicine,
  store,
  today,
  uid,
  type Med,
  type SafetyReport,
  type Source,
} from "@/lib/meds";

type Tab = "today" | "meds" | "safety" | "ask";

function SourceBadge({ source }: { source: Source }) {
  if (!source) return null;
  const local = source === "on_device";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        local
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : "bg-sky-500/15 text-sky-600 dark:text-sky-400"
      }`}
    >
      {local ? "🔒 On-device" : "☁️ Cloud"}
    </span>
  );
}

const card = "rounded-2xl border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/5 p-4";
const btn =
  "rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[.98] disabled:opacity-50";

export default function Home() {
  const [tab, setTab] = useState<Tab>("today");
  const [meds, setMeds] = useState<Med[]>([]);
  const [taken, setTaken] = useState<Record<string, boolean>>({});
  const [device, setDevice] = useState<string>("checking");

  useEffect(() => {
    setMeds(store.load());
    setTaken(store.taken());
    onDeviceStatus().then(setDevice);
  }, []);

  const saveMeds = (m: Med[]) => {
    setMeds(m);
    store.save(m);
  };

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-28 pt-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">💊 MedSafe</h1>
          <p className="text-sm opacity-70">Your medicines. Your device. Your privacy.</p>
        </div>
        <span
          title="Chrome built-in Gemini Nano"
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
            device === "available"
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
          }`}
        >
          {device === "available"
            ? "On-device AI ready"
            : device === "downloadable"
              ? "On-device AI downloading"
              : device === "checking"
                ? "Checking AI…"
                : "Cloud fallback mode"}
        </span>
      </header>

      {tab === "today" && <Today meds={meds} taken={taken} setTaken={(t) => { setTaken(t); store.setTaken(t); }} goAdd={() => setTab("meds")} />}
      {tab === "meds" && <Meds meds={meds} save={saveMeds} />}
      {tab === "safety" && <Safety meds={meds} />}
      {tab === "ask" && <Ask meds={meds} />}

      <nav className="fixed inset-x-0 bottom-0 border-t border-black/10 dark:border-white/10 bg-[var(--background)]/90 backdrop-blur">
        <div className="mx-auto grid max-w-xl grid-cols-4 px-2 py-2 text-xs">
          {(
            [
              ["today", "📅", "Today"],
              ["meds", "💊", "Medicines"],
              ["safety", "🛡️", "Safety"],
              ["ask", "💬", "Ask"],
            ] as const
          ).map(([k, icon, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 ${
                tab === k ? "bg-emerald-500/15 font-semibold text-emerald-600 dark:text-emerald-400" : "opacity-70"
              }`}
            >
              <span className="text-lg leading-none">{icon}</span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}

function Today({
  meds,
  taken,
  setTaken,
  goAdd,
}: {
  meds: Med[];
  taken: Record<string, boolean>;
  setTaken: (t: Record<string, boolean>) => void;
  goAdd: () => void;
}) {
  const [d, setD] = useState("");
  useEffect(() => setD(today()), []);
  const doses = useMemo(
    () =>
      meds
        .flatMap((m) => m.times.map((t) => ({ m, t, key: `${d}|${m.id}|${t}` })))
        .sort((a, b) => a.t.localeCompare(b.t)),
    [meds, d]
  );
  const done = doses.filter((x) => taken[x.key]).length;

  // Gentle reminder while the app is open.
  useEffect(() => {
    if (typeof Notification === "undefined") return;
    const id = setInterval(() => {
      const now = new Date().toTimeString().slice(0, 5);
      doses.forEach((x) => {
        if (x.t === now && !taken[x.key] && Notification.permission === "granted")
          new Notification(`Time for ${x.m.name}`, { body: `${x.m.dose} · ${x.m.withFood} food` });
      });
    }, 60_000);
    return () => clearInterval(id);
  }, [doses, taken]);

  if (!meds.length)
    return (
      <div className={`${card} text-center`}>
        <p className="mb-3 text-4xl">📷</p>
        <p className="mb-1 font-semibold">No medicines yet</p>
        <p className="mb-4 text-sm opacity-70">Snap a photo of a medicine box — it is read privately on your device.</p>
        <button onClick={goAdd} className={`${btn} bg-emerald-600 text-white`}>
          Add first medicine
        </button>
      </div>
    );

  return (
    <section className="space-y-3">
      <div className={card}>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold">Today&apos;s progress</span>
          <span className="opacity-70">
            {done}/{doses.length} doses
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(done / doses.length) * 100}%` }} />
        </div>
        {typeof Notification !== "undefined" && Notification.permission === "default" && (
          <button onClick={() => Notification.requestPermission()} className="mt-3 text-xs font-semibold text-emerald-600 underline">
            Enable reminders
          </button>
        )}
      </div>
      {doses.map((x) => (
        <label key={x.key} className={`${card} flex cursor-pointer items-center gap-3`}>
          <input
            type="checkbox"
            className="size-5 accent-emerald-600"
            checked={!!taken[x.key]}
            onChange={(e) => setTaken({ ...taken, [x.key]: e.target.checked })}
          />
          <span className="w-14 font-mono text-sm opacity-80">{x.t}</span>
          <span className={`flex-1 ${taken[x.key] ? "line-through opacity-50" : ""}`}>
            <span className="font-semibold">{x.m.name}</span> <span className="text-sm opacity-70">{x.m.strength}</span>
            <span className="block text-xs opacity-70">
              {x.m.dose} · {x.m.withFood === "any" ? "with or without food" : `${x.m.withFood} food`}
            </span>
          </span>
        </label>
      ))}
    </section>
  );
}

const empty: Omit<Med, "id"> = { name: "", strength: "", dose: "1 tablet", times: ["08:00"], withFood: "any", notes: "" };

function Meds({ meds, save }: { meds: Med[]; save: (m: Med[]) => void }) {
  const [draft, setDraft] = useState<Omit<Med, "id"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [source, setSource] = useState<Source>();
  const [preview, setPreview] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(f?: File) {
    if (!f) return;
    setErr("");
    setBusy(true);
    setPreview(URL.createObjectURL(f));
    try {
      const { med, source } = await scanMedicine(f);
      setDraft(med);
      setSource(source);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setDraft({ ...empty });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3">
      {!draft && (
        <div className="grid grid-cols-2 gap-3">
          <button disabled={busy} onClick={() => fileRef.current?.click()} className={`${btn} bg-emerald-600 py-4 text-white`}>
            {busy ? "Reading on device…" : "📷 Scan box"}
          </button>
          <button onClick={() => { setDraft({ ...empty }); setSource(undefined); setPreview(""); }} className={`${btn} border border-black/15 dark:border-white/15 py-4`}>
            ✍️ Add manually
          </button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      )}
      {busy && preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="max-h-56 w-full rounded-2xl object-cover opacity-60" />
      )}
      {err && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600 break-words [overflow-wrap:anywhere]">Could not read the photo: {err}. Please fill in manually.</p>}

      {draft && (
        <div className={`${card} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className="font-semibold">Check & save</span>
            <SourceBadge source={source} />
          </div>
          {(["name", "strength", "dose", "notes"] as const).map((k) => (
            <label key={k} className="block text-sm">
              <span className="mb-1 block capitalize opacity-70">{k}</span>
              <input
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2"
              />
            </label>
          ))}
          <label className="block text-sm">
            <span className="mb-1 block opacity-70">Times (comma separated, 24h)</span>
            <input
              value={draft.times.join(", ")}
              onChange={(e) => setDraft({ ...draft, times: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
              className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 font-mono"
            />
          </label>
          <div className="flex gap-2 text-sm">
            {(["before", "after", "any"] as const).map((w) => (
              <button
                key={w}
                onClick={() => setDraft({ ...draft, withFood: w })}
                className={`flex-1 rounded-xl border px-2 py-2 ${draft.withFood === w ? "border-emerald-500 bg-emerald-500/10" : "border-black/15 dark:border-white/15"}`}
              >
                {w === "any" ? "Any time" : `${w} food`}
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              disabled={!draft.name.trim()}
              onClick={() => { save([...meds, { ...draft, id: uid() }]); setDraft(null); }}
              className={`${btn} flex-1 bg-emerald-600 text-white`}
            >
              Save
            </button>
            <button onClick={() => setDraft(null)} className={`${btn} border border-black/15 dark:border-white/15`}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {meds.map((m) => (
        <div key={m.id} className={`${card} flex items-start gap-3`}>
          <span className="text-2xl">💊</span>
          <div className="flex-1">
            <p className="font-semibold">
              {m.name} <span className="text-sm font-normal opacity-70">{m.strength}</span>
            </p>
            <p className="text-sm opacity-70">
              {m.dose} · {m.times.join(", ")}
            </p>
            {m.notes && <p className="mt-1 text-xs opacity-70">{m.notes}</p>}
          </div>
          <button onClick={() => save(meds.filter((x) => x.id !== m.id))} className="text-sm opacity-50 hover:opacity-100" aria-label="Delete">
            ✕
          </button>
        </div>
      ))}
    </section>
  );
}

function Safety({ meds }: { meds: Med[] }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ report: SafetyReport; source: Source; sent: string[] } | null>(null);
  const [err, setErr] = useState("");
  const names = meds.map((m) => m.name);

  async function run() {
    setBusy(true);
    setErr("");
    try {
      setRes(await checkInteractions(names));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const color = { ok: "text-emerald-600", caution: "text-amber-600", danger: "text-red-600" } as const;

  return (
    <section className="space-y-3">
      <div className={card}>
        <p className="mb-1 font-semibold">Interaction check</p>
        <p className="mb-3 text-sm opacity-70">
          Needs deep medical knowledge, so it runs in the cloud — but <b>only medicine names</b> are sent. Your schedule, notes and identity never leave this device.
        </p>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {names.map((n) => (
            <span key={n} className="rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-1 font-mono text-xs">
              {n}
            </span>
          ))}
        </div>
        <button disabled={busy || names.length < 2} onClick={run} className={`${btn} w-full bg-emerald-600 text-white`}>
          {names.length < 2 ? "Add at least 2 medicines" : busy ? "Checking…" : "🛡️ Check interactions"}
        </button>
      </div>
      {err && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-600 break-words [overflow-wrap:anywhere]">{err}</p>}
      {res && (
        <div className={`${card} space-y-3`}>
          <div className="flex items-center justify-between">
            <span className={`font-bold uppercase ${color[res.report.level] ?? "text-amber-600"}`}>{res.report.level}</span>
            <SourceBadge source={res.source} />
          </div>
          <p className="text-sm">{res.report.summary}</p>
          {res.report.interactions?.map((i, k) => (
            <div key={k} className="rounded-xl border border-black/10 dark:border-white/10 p-3 text-sm">
              <p className="font-semibold">
                {i.a} + {i.b} <span className="ml-1 text-xs uppercase opacity-70">{i.severity}</span>
              </p>
              <p className="opacity-80">{i.advice}</p>
            </div>
          ))}
          <p className="text-xs opacity-60">Sent to cloud: {res.sent.join(", ")} — nothing else.</p>
        </div>
      )}
      <p className="text-center text-xs opacity-50">MedSafe is not a substitute for professional medical advice.</p>
    </section>
  );
}

function Ask({ meds }: { meds: Med[] }) {
  const [q, setQ] = useState("");
  const [log, setLog] = useState<{ q: string; a: string; source: Source }[]>([]);
  const [busy, setBusy] = useState(false);

  async function send(text: string) {
    if (!text.trim()) return;
    setBusy(true);
    setQ("");
    try {
      const { answer, source } = await ask(text, meds);
      setLog((l) => [...l, { q: text, a: answer, source }]);
    } catch (e) {
      setLog((l) => [...l, { q: text, a: "Error: " + (e instanceof Error ? e.message : String(e)), source: undefined }]);
    } finally {
      setBusy(false);
    }
  }

  const ideas = ["I missed my morning dose, what now?", "Which pills do I take with food?", "What is my next dose?"];

  return (
    <section className="space-y-3">
      {!log.length && (
        <div className={card}>
          <p className="mb-2 font-semibold">Ask about your medicines</p>
          <p className="mb-3 text-sm opacity-70">Answered privately on your device when possible.</p>
          <div className="flex flex-col gap-2">
            {ideas.map((i) => (
              <button key={i} onClick={() => send(i)} className="rounded-xl border border-black/10 dark:border-white/10 px-3 py-2 text-left text-sm">
                {i}
              </button>
            ))}
          </div>
        </div>
      )}
      {log.map((x, i) => (
        <div key={i} className="space-y-2">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-emerald-600 px-3 py-2 text-sm text-white">{x.q}</p>
          <div className={`${card} max-w-[90%] text-sm`}>
            <div className="mb-1">
              <SourceBadge source={x.source} />
            </div>
            <p className="whitespace-pre-wrap">{x.a}</p>
          </div>
        </div>
      ))}
      <form
        onSubmit={(e) => { e.preventDefault(); send(q); }}
        className="flex gap-2"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Type a question…"
          className="flex-1 rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3 py-2.5 text-sm"
        />
        <button disabled={busy} className={`${btn} bg-emerald-600 text-white`}>
          {busy ? "…" : "Send"}
        </button>
      </form>
    </section>
  );
}
