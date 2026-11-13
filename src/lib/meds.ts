"use client";
import type { InferenceSource } from "firebase/ai";
import { getModels } from "./firebase";

export type Med = {
  id: string;
  name: string;
  strength: string;
  dose: string;
  times: string[]; // "08:00"
  withFood: "before" | "after" | "any";
  notes: string;
};

export type Source = InferenceSource | undefined;

const KEY = "medsafe.meds.v1";
const TAKEN = "medsafe.taken.v1";

export const store = {
  load(): Med[] {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
  },
  save(meds: Med[]) {
    try { localStorage.setItem(KEY, JSON.stringify(meds)); } catch {}
  },
  taken(): Record<string, boolean> {
    try { return JSON.parse(localStorage.getItem(TAKEN) || "{}"); } catch { return {}; }
  },
  setTaken(t: Record<string, boolean>) {
    try { localStorage.setItem(TAKEN, JSON.stringify(t)); } catch {}
  },
};

export const today = () => new Date().toISOString().slice(0, 10);
export const uid = () => Math.random().toString(36).slice(2, 10);

function parseJson<T>(text: string): T {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("The model did not return JSON");
  return JSON.parse(m[0]) as T;
}

async function fileToBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Read a medicine box / prescription photo. Private → on-device first. */
export async function scanMedicine(file: File): Promise<{ med: Omit<Med, "id">; source: Source }> {
  const { vision } = getModels();
  const prompt = `You read photos of medicine packages or prescriptions.
Return ONLY JSON with this shape:
{"name":"brand or generic name","strength":"e.g. 500 mg","dose":"e.g. 1 tablet","times":["08:00","20:00"],"withFood":"before|after|any","notes":"short important instruction"}
If the frequency is not visible, use a common default for this medicine and say so in notes. Use 24h times.`;
  const res = await vision.generateContent([
    prompt,
    { type: "inlineData", inlineData: { mimeType: file.type || "image/jpeg", data: await fileToBase64(file) } },
  ]);
  const r = res.response;
  const med = parseJson<Omit<Med, "id">>(r.text());
  med.times = Array.isArray(med.times) && med.times.length ? med.times : ["08:00"];
  if (!["before", "after", "any"].includes(med.withFood)) med.withFood = "any";
  return { med, source: r.inferenceSource };
}

export type Interaction = { a: string; b: string; severity: "minor" | "moderate" | "major"; advice: string };
export type SafetyReport = { level: "ok" | "caution" | "danger"; summary: string; interactions: Interaction[] };

/** Interaction check. Only drug names leave the device — no schedule, no notes, no identity. */
export async function checkInteractions(names: string[]): Promise<{ report: SafetyReport; source: Source; sent: string[] }> {
  const { safety } = getModels();
  const sent = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
  const prompt = `You are a careful clinical pharmacist. Check these medicines for interactions with each other: ${sent.join(", ")}.
Return ONLY JSON: {"level":"ok|caution|danger","summary":"one plain-language sentence","interactions":[{"a":"","b":"","severity":"minor|moderate|major","advice":"what the patient should do, plain language"}]}
Never invent interactions. Always recommend confirming with a pharmacist or doctor for moderate/major.`;
  const res = await safety.generateContent(prompt);
  return { report: parseJson<SafetyReport>(res.response.text()), source: res.response.inferenceSource, sent };
}

/** Questions about the user's own schedule. Personal context stays on-device. */
export async function ask(question: string, meds: Med[]): Promise<{ answer: string; source: Source }> {
  const { assistant } = getModels();
  const ctx = meds
    .map((m) => `- ${m.name} ${m.strength}, ${m.dose} at ${m.times.join(", ")}, ${m.withFood} food. ${m.notes}`)
    .join("\n");
  const res = await assistant.generateContent(
    `You are MedSafe, a friendly medication assistant. Answer briefly (max 4 sentences) and in plain English.
If the question is about an emergency, overdose or serious symptoms, tell the user to contact a doctor or emergency services immediately.
The user's medicines:\n${ctx || "(none yet)"}\n\nQuestion: ${question}`
  );
  return { answer: res.response.text(), source: res.response.inferenceSource };
}

/** Is Chrome's built-in Gemini Nano available? */
export async function onDeviceStatus(): Promise<"available" | "downloadable" | "unavailable"> {
  const LM = (globalThis as unknown as { LanguageModel?: { availability: (o?: unknown) => Promise<string> } }).LanguageModel;
  if (!LM) return "unavailable";
  try {
    const a = await LM.availability({ expectedInputs: [{ type: "text", languages: ["en"] }] });
    if (a === "available") return "available";
    if (a === "downloadable" || a === "downloading") return "downloadable";
  } catch {}
  return "unavailable";
}
