import { NextResponse } from "next/server";
import { ICD10 } from "@/data/catalog";

/**
 * Two assistive tasks, prompts owned here so the browser cannot repurpose the key:
 *  - note:    tidy a doctor's rough notes into SOAP and pick matching codes from our list
 *  - summary: write after-visit instructions for the patient (English or Arabic)
 * The client sends age, sex and clinical text only — never a name, phone or file number.
 * The doctor reviews every output before it is saved or printed.
 */

const NOTE_PROMPT = `You are a clinical documentation assistant in an outpatient family clinic. Rewrite the doctor's rough notes as a concise SOAP note.

Rules:
- Use only facts in the doctor's notes and the patient context. Never add symptoms, findings, results, doses or diagnoses that are not written.
- Expand abbreviations. Keep the doctor's clinical meaning. Plain clinical English.
- If a section has nothing written for it, write "Not recorded."
- codes: up to 3 codes from the provided list that match the doctor's assessment. If none clearly match, return [].
- Reply with ONLY JSON: {"note": "S: ...\\nO: ...\\nA: ...\\nP: ...", "codes": ["..."]}`;

const summaryPrompt = (lang: "en" | "ar") => `You write after-visit instructions for a clinic patient from the doctor's record.

Rules:
- Use only what the record says. Never add diagnoses, medicines, doses or results.
- Short sentences and everyday words. Under 170 words.
- Cover: what the doctor found; each medicine and how to take it; test results if any; when to come back. End with one line telling the patient to seek urgent care if they get much worse.
- Write in ${lang === "ar" ? "simple Modern Standard Arabic" : "English"}. Plain text, no markdown.`;

const clip = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max) : "");

async function complete(system: string, user: string) {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "X-Title": "nabd clinic demo",
    },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL,
      temperature: 0.2,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`The AI service answered ${res.status}. Check the key and model name in .env.local.`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

export async function POST(req: Request) {
  if (!process.env.OPENROUTER_API_KEY || !process.env.OPENROUTER_MODEL) {
    return NextResponse.json(
      { error: "AI is not set up yet. Add OPENROUTER_API_KEY and OPENROUTER_MODEL to .env.local and restart the app." },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  try {
    if (body.task === "note") {
      const text = clip(body.text);
      if (!text.trim()) return NextResponse.json({ error: "Write or dictate a few notes first." }, { status: 400 });
      const list = ICD10.map((d) => `${d.code} ${d.label}`).join("\n");
      const out = await complete(NOTE_PROMPT, `Patient context:\n${clip(body.context, 1000)}\n\nCode list:\n${list}\n\nDoctor's notes:\n${text}`);
      try {
        const parsed = JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] ?? "") as { note?: unknown; codes?: unknown };
        const codes = Array.isArray(parsed.codes) ? parsed.codes : [];
        return NextResponse.json({
          note: typeof parsed.note === "string" ? parsed.note : out,
          // Only codes from our own list survive, so the model cannot invent one.
          diagnoses: ICD10.filter((d) => codes.includes(d.code)),
        });
      } catch {
        return NextResponse.json({ note: out, diagnoses: [] });
      }
    }

    if (body.task === "summary") {
      const lang = body.lang === "ar" ? "ar" : "en";
      return NextResponse.json({ text: await complete(summaryPrompt(lang), clip(body.record)) });
    }

    return NextResponse.json({ error: "Unknown task." }, { status: 400 });
  } catch (e) {
    const message = e instanceof Error && e.message.startsWith("The AI") ? e.message : "The AI service did not respond. Try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
