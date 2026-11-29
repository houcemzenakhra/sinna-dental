/**
 * Clinical-writing assistant. Calls Vercel AI Gateway (OpenAI-compatible endpoint), authenticated by
 * AI_GATEWAY_API_KEY or, on Vercel, the deployment's OIDC token. Patient identifiers are stripped
 * before anything leaves the server, and every output is a draft the dentist reviews.
 * Pure helpers (redaction, JSON extraction, rule-based fallback) are exported for tests.
 */

export type Soap = { subjective: string; objective: string; assessment: string; plan: string };

export const AI_MODEL = process.env.AI_MODEL || "anthropic/claude-haiku-5.5";
const GATEWAY = process.env.AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1";

/** Replaces names, phone numbers, e-mails and dates of birth with placeholders. */
export function redact(text: string, names: (string | null | undefined)[]) {
  let out = text
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, "[email]")
    .replace(/(\+213|00213|\b0)[\s.-]?[5-7](?:[\s.-]?\d){8}\b/g, "[téléphone]")
    .replace(/(\+213|00213|\b0)[\s.-]?[2-4]\d(?:[\s.-]?\d){6}\b/g, "[téléphone]")
    .replace(/\b\d{1,2}[/.-]\d{1,2}[/.-](19|20)\d{2}\b/g, "[date]");
  for (const n of names) {
    const v = (n ?? "").trim();
    if (v.length < 2) continue;
    out = out.replace(new RegExp(`\\b${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "[patient]");
  }
  return out;
}

/** Takes the first JSON object out of a model reply (tolerates ```json fences and chatter). */
export function extractJson<T = unknown>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{"), end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(body.slice(start, end + 1)) as T; } catch { return null; }
}

const KEYS: [keyof Soap, RegExp][] = [
  ["subjective", /\b(se plaint|plainte|douleur|motif|patient(e)? (dit|signale|rapporte)|depuis|g[eê]ne|sensibilit[ée])/i],
  ["objective", /\b(examen|on (note|observe|constate)|radio|percussion|test|palpation|mobilit[ée]|poche|carie|tum[ée]faction|vitalit[ée]|saignement)/i],
  ["assessment", /\b(diagnostic|pulpite|parodontite|gingivite|abc[eè]s|n[ée]crose|fracture|desmodontite|carie profonde)/i],
  ["plan", /\b(plan|pr[ée]voir|prochain|traitement|on (fait|r[ée]alise)|r[ée]alis[ée]|prescri|ordonnance|rdv|rendez-vous|d[ée]tartrage|extraction|obturation|endo|couronne)/i],
];

/** Offline fallback: sorts dictated sentences into SOAP sections by keyword. Never invents content. */
export function ruleBasedSoap(transcript: string): Soap {
  const out: Soap = { subjective: "", objective: "", assessment: "", plan: "" };
  const sentences = transcript.replace(/\s+/g, " ").split(/(?<=[.!?;])\s+|\s+(?=(?:diagnostic|plan|examen)\s*:)/i).map((x) => x.trim()).filter(Boolean);
  let last: keyof Soap = "subjective";
  for (const s of sentences) {
    const hit = KEYS.find(([, re]) => re.test(s));
    const k: keyof Soap = hit ? hit[0] : last;
    out[k] = out[k] ? `${out[k]} ${s}` : s;
    last = k;
  }
  return out;
}

function token(oidc?: string | null) {
  return process.env.AI_GATEWAY_API_KEY || oidc || process.env.VERCEL_OIDC_TOKEN || null;
}

export function aiAvailable(oidc?: string | null) {
  return !!token(oidc);
}

export async function chat(o: { system: string; user: string; oidc?: string | null; maxTokens?: number }): Promise<string> {
  const t = token(o.oidc);
  if (!t) throw new Error("AI_NOT_CONFIGURED");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45_000);
  try {
    const res = await fetch(`${GATEWAY}/chat/completions`, {
      method: "POST", signal: ctrl.signal,
      headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: AI_MODEL, max_tokens: o.maxTokens ?? 1200, temperature: 0.2,
        messages: [{ role: "system", content: o.system }, { role: "user", content: o.user }],
      }),
    });
    if (!res.ok) throw new Error(`AI_HTTP_${res.status}`);
    const j = await res.json();
    return String(j?.choices?.[0]?.message?.content ?? "");
  } finally {
    clearTimeout(timer);
  }
}

export const SOAP_SYSTEM = `Tu es l'assistant de rédaction d'un chirurgien-dentiste en Algérie.
On te donne la dictée brute d'une consultation (français, parfois mêlé de darija ou d'arabe).
Rédige une note clinique au format SOAP, en français médical concis, sans rien inventer :
n'ajoute aucun signe, diagnostic, dent, dosage ou acte qui n'est pas dans la dictée. Si une section n'est pas renseignée, laisse-la vide.
Utilise la numérotation FDI des dents. Les noms ont été remplacés par [patient].
Réponds uniquement avec un objet JSON : {"subjective":"","objective":"","assessment":"","plan":""}`;

export const EXPLAIN_SYSTEM = {
  fr: `Tu expliques un plan de traitement dentaire à un patient algérien, en français simple et rassurant (niveau collège).
Pour chaque acte : à quoi il sert, comment ça se passe, combien de séances environ. Termine par le total et une phrase sur l'importance de ne pas attendre.
N'invente aucun acte, aucune dent, aucun prix : utilise uniquement la liste fournie. Pas de promesse de résultat. 180 mots maximum. Texte brut, sans markdown.`,
  ar: `أنت تشرح خطة علاج الأسنان لمريض جزائري بالعربية الفصحى البسيطة والمطمئنة.
لكل إجراء: فائدته، كيف يتم، وعدد الجلسات تقريباً. اختم بالمجموع وجملة عن أهمية عدم التأجيل.
لا تخترع أي إجراء أو سن أو سعر: استعمل القائمة المقدمة فقط. لا تعد بنتائج. 180 كلمة كحد أقصى. نص عادي دون تنسيق.`,
};

/** Template used when no AI is configured, so the button still produces a usable handout. */
export function templateExplanation(lang: "fr" | "ar", items: { label: string; tooth: number | string | null; price: number }[], total: string) {
  if (lang === "ar")
    return `خطة العلاج المقترحة:\n${items.map((i) => `• ${i.label}${i.tooth ? ` (السن ${i.tooth})` : ""}`).join("\n")}\n\nالمجموع: ${total}.\nلا تتردد في طرح أي سؤال على طبيبك. علاج المشكلة مبكراً أبسط وأقل تكلفة.`;
  return `Votre plan de traitement :\n${items.map((i) => `• ${i.label}${i.tooth ? ` (dent ${i.tooth})` : ""}`).join("\n")}\n\nTotal : ${total}.\nN'hésitez pas à poser vos questions au praticien. Traiter tôt est plus simple et moins coûteux.`;
}
