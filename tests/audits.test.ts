import { describe, expect, it } from "vitest";
import { a11yAudit, readabilityAudit, runAudits, seoAudit } from "../src/lib/audits";
import type { Page } from "../src/lib/schema";

const base: Page = {
  title: "Budget planning: a practical guide for teams",
  metaDescription: "Budget planning for small teams: how to set it up, what to track, and the mistakes to avoid in your first year.",
  slug: "budget-planning-guide",
  blocks: [
    { type: "heading", level: 1, text: "Budget planning guide" },
    { type: "paragraph", text: "Budget planning helps small teams decide with confidence. ".repeat(40).trim() },
    { type: "heading", level: 2, text: "Getting started" },
    { type: "image", src: "/img/chart.png", alt: "Bar chart of monthly spending by category" },
    { type: "cta", label: "See pricing", href: "/pricing" },
  ],
};

const rules = (findings: { rule: string }[]) => findings.map((f) => f.rule);

describe("a11y audit", () => {
  it("passes a well-formed page", () => {
    expect(a11yAudit(base)).toEqual([]);
  });

  it("requires exactly one h1 and ordered headings", () => {
    const page: Page = {
      ...base,
      blocks: [
        { type: "heading", level: 2, text: "No h1 here" },
        { type: "heading", level: 4, text: "Skipped a level" },
        ...base.blocks.slice(1),
      ],
    };
    const r = rules(a11yAudit(page));
    expect(r).toContain("a11y/single-h1");
    expect(r).toContain("a11y/heading-order");
  });

  it("flags missing alt text and vague link text", () => {
    const page: Page = {
      ...base,
      blocks: [...base.blocks, { type: "image", src: "/x.png", alt: "" }, { type: "cta", label: "click here", href: "/x" }],
    };
    const r = rules(a11yAudit(page));
    expect(r).toContain("a11y/img-alt");
    expect(r).toContain("a11y/link-text");
  });
});

describe("seo audit", () => {
  it("checks lengths, keyword placement and thin content", () => {
    const page: Page = { ...base, title: "Short title here", blocks: base.blocks.filter((b) => b.type !== "paragraph") };
    const r = rules(seoAudit(page, "budget planning"));
    expect(r).toEqual(expect.arrayContaining(["seo/title-length", "seo/keyword-title", "seo/keyword-intro", "seo/thin-content"]));
  });

  it("is quiet for a good page", () => {
    expect(seoAudit(base, "budget planning")).toEqual([]);
  });
});

describe("readability and score", () => {
  it("warns on very long sentences", () => {
    const long = `${"word ".repeat(40).trim()}.`;
    const page: Page = { ...base, blocks: [base.blocks[0], { type: "paragraph", text: long }, base.blocks[2]] };
    expect(rules(readabilityAudit(page))).toEqual(["readability/sentence-length"]);
  });

  it("scores a clean page at 100 and penalises errors", () => {
    expect(runAudits(base, "budget planning").score).toBe(100);
    const broken: Page = { ...base, blocks: base.blocks.filter((b) => !(b.type === "heading" && b.level === 1)) };
    expect(runAudits(broken, "budget planning").score).toBeLessThanOrEqual(80);
  });
});
