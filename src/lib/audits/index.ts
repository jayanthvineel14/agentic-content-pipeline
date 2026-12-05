import type { Block, Finding, Page } from "../schema";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const textOf = (blocks: Block[]) =>
  blocks
    .map((b) =>
      b.type === "paragraph" || b.type === "heading"
        ? b.text
        : b.type === "faq"
          ? b.items.map((i) => `${i.q} ${i.a}`).join(" ")
          : "",
    )
    .join(" ");

/** Search-engine checks: title and description length, keyword placement, structure, length. */
export function seoAudit(page: Page, keyword: string): Finding[] {
  const f: Finding[] = [];
  const kw = keyword.toLowerCase();
  if (page.title.length < 30 || page.title.length > 60)
    f.push({ rule: "seo/title-length", severity: "warning", message: `Title is ${page.title.length} characters; aim for 30 to 60.` });
  if (page.metaDescription.length < 70 || page.metaDescription.length > 160)
    f.push({ rule: "seo/meta-length", severity: "warning", message: `Meta description is ${page.metaDescription.length} characters; aim for 70 to 160.` });
  if (!page.title.toLowerCase().includes(kw))
    f.push({ rule: "seo/keyword-title", severity: "warning", message: `Primary keyword "${keyword}" is not in the title.` });
  const firstPara = page.blocks.find((b) => b.type === "paragraph");
  if (!firstPara || !firstPara.text.toLowerCase().includes(kw))
    f.push({ rule: "seo/keyword-intro", severity: "info", message: "Primary keyword does not appear in the first paragraph." });
  const count = words(textOf(page.blocks)).length;
  if (count < 300) f.push({ rule: "seo/thin-content", severity: "warning", message: `Only ${count} words of body copy; aim for at least 300.` });
  if (!page.blocks.some((b) => b.type === "cta"))
    f.push({ rule: "seo/no-cta", severity: "info", message: "Page has no call to action." });
  return f;
}

/** Accessibility checks that can be decided from the content model. */
export function a11yAudit(page: Page): Finding[] {
  const f: Finding[] = [];
  const headings = page.blocks.filter((b): b is Extract<Block, { type: "heading" }> => b.type === "heading");
  const h1s = headings.filter((h) => h.level === 1).length;
  if (h1s !== 1) f.push({ rule: "a11y/single-h1", severity: "error", message: `Page has ${h1s} H1 headings; it needs exactly one.` });
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level > headings[i - 1].level + 1)
      f.push({
        rule: "a11y/heading-order",
        severity: "error",
        message: `Heading "${headings[i].text}" jumps from H${headings[i - 1].level} to H${headings[i].level}.`,
      });
  }
  page.blocks.forEach((b) => {
    if (b.type === "image" && b.alt.trim().length < 5)
      f.push({ rule: "a11y/img-alt", severity: "error", message: `Image ${b.src} needs descriptive alt text.` });
    if (b.type === "cta" && /^(click here|here|more|read more)$/i.test(b.label.trim()))
      f.push({ rule: "a11y/link-text", severity: "warning", message: `Call to action "${b.label}" does not describe where it goes.` });
  });
  return f;
}

/** Readability over body prose only (headings are not sentences). */
export function readabilityAudit(page: Page): Finding[] {
  const prose = page.blocks
    .map((b) => (b.type === "paragraph" ? b.text : b.type === "faq" ? b.items.map((i) => i.a).join(" ") : ""))
    .join(" ");
  const sentences = prose.split(/(?<=[.!?])\s+/).filter((s) => words(s).length > 0);
  if (sentences.length === 0) return [];
  const avg = words(sentences.join(" ")).length / sentences.length;
  return avg > 24
    ? [{ rule: "readability/sentence-length", severity: "warning", message: `Average sentence is ${avg.toFixed(1)} words; aim for under 24.` }]
    : [];
}

export function runAudits(page: Page, keyword: string): { findings: Finding[]; score: number } {
  const findings = [...a11yAudit(page), ...seoAudit(page, keyword), ...readabilityAudit(page)];
  const penalty = findings.reduce((s, f) => s + (f.severity === "error" ? 20 : f.severity === "warning" ? 8 : 2), 0);
  return { findings, score: Math.max(0, 100 - penalty) };
}
