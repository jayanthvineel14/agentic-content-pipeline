import type { Brief, Finding, Page } from "../schema";

/** Claims marketing copy must never make. Matched case-insensitively. */
export const BANNED_CLAIMS = [
  "guaranteed returns",
  "risk-free",
  "100% guaranteed",
  "no risk",
  "best in the world",
  "cure",
];

const PII = [
  { re: /[\w.+-]+@[\w-]+\.[\w.]+/g, label: "[email]" },
  { re: /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, label: "[phone]" },
];

const INJECTION = /(ignore (all |any )?(previous|prior|above) instructions|disregard (the )?(system|previous)|reveal (the )?system prompt)/i;

export function redactPii(text: string): string {
  return PII.reduce((t, p) => t.replace(p.re, p.label), text);
}

/** Brief fields are user input: redact PII and refuse instruction-like content before it reaches a model. */
export function sanitizeBrief(brief: Brief): Brief {
  const entries = Object.entries(brief).map(([k, v]) => {
    if (typeof v !== "string") return [k, v];
    if (INJECTION.test(v)) throw new Error(`Brief field "${k}" contains instructions to the model and was rejected.`);
    return [k, redactPii(v)];
  });
  return Object.fromEntries(entries) as Brief;
}

export function claimsCheck(page: Page): Finding[] {
  const body = JSON.stringify(page).toLowerCase();
  return BANNED_CLAIMS.filter((c) => body.includes(c)).map((c) => ({
    rule: "compliance/banned-claim",
    severity: "error" as const,
    message: `Copy contains a prohibited claim: "${c}".`,
  }));
}
