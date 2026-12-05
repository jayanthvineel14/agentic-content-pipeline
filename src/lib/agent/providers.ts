import type { Brief } from "../schema";

/**
 * A provider turns a prompt into a JSON value. The pipeline validates the value
 * with zod, so providers never need to be trusted to follow the schema.
 */
export interface Provider {
  name: string;
  generate(system: string, user: string, jsonSchema: object): Promise<unknown>;
}

export class OpenAIProvider implements Provider {
  name = "openai";
  constructor(
    private apiKey: string,
    private model = process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  ) {}

  async generate(system: string, user: string, jsonSchema: object): Promise<unknown> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.4,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: { name: "page", schema: jsonSchema } },
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`OpenAI request failed with ${res.status}`);
    const data = (await res.json()) as { choices: { message: { content: string } }[] };
    return JSON.parse(data.choices[0].message.content);
  }
}

export class AnthropicProvider implements Provider {
  name = "anthropic";
  constructor(
    private apiKey: string,
    private model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",
  ) {}

  /** Forces structured output by requiring a single tool call whose input is the page. */
  async generate(system: string, user: string, jsonSchema: object): Promise<unknown> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4000,
        system,
        tools: [{ name: "submit_page", description: "Submit the finished page.", input_schema: jsonSchema }],
        tool_choice: { type: "tool", name: "submit_page" },
        messages: [{ role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Anthropic request failed with ${res.status}`);
    const data = (await res.json()) as { content: { type: string; input?: unknown }[] };
    const call = data.content.find((c) => c.type === "tool_use");
    if (!call) throw new Error("Model did not return a page");
    return call.input;
  }
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Deterministic writer used when no API key is configured. It produces a
 * well-structured page from the brief, so the whole workflow (audits, review,
 * approval, publish) runs locally and in tests without a model.
 */
export class TemplateProvider implements Provider {
  name = "template";

  async generate(_system: string, user: string): Promise<unknown> {
    const brief = JSON.parse(user.slice(user.indexOf("{"))) as Brief;
    const kw = brief.primaryKeyword;
    const topic = cap(brief.topic);
    const para = (lead: string) =>
      `${lead} This guide is written for ${brief.audience}. It explains ${kw} in plain terms, shows where it helps, ` +
      `and points out the trade-offs to weigh before you decide. Each section is short so you can scan it quickly. ` +
      `Where a choice depends on your situation, we say so instead of giving a blanket answer.`;
    return {
      title: `${cap(kw)}: ${topic}`.slice(0, 90).trim(),
      metaDescription: `A practical guide to ${kw} for ${brief.audience}: how it works, when it helps, and what to check first.`.slice(0, 158),
      slug: slugify(`${kw} ${brief.topic}`),
      blocks: [
        { type: "heading", level: 1, text: topic },
        { type: "paragraph", text: para(`${cap(kw)} matters more than most people expect.`) },
        { type: "image", src: "/images/overview.svg", alt: `Diagram showing how ${kw} works step by step` },
        { type: "heading", level: 2, text: `How ${kw} works` },
        { type: "paragraph", text: para(`At its core, ${kw} is about making a clear decision with good information.`) },
        { type: "heading", level: 2, text: "When it helps most" },
        { type: "paragraph", text: para("The biggest gains come when the basics are already in place.") },
        { type: "heading", level: 2, text: "What to check before you start" },
        { type: "paragraph", text: para("A short checklist saves time later.") },
        { type: "heading", level: 2, text: "Common mistakes to avoid" },
        { type: "paragraph", text: para("Most problems come from skipping the basics or moving too fast.") },
        {
          type: "faq",
          items: [
            { q: `Is ${kw} right for me?`, a: `It depends on your goals. Start with the checklist above and compare it with your current setup.` },
            { q: "How long does it take to set up?", a: "Most people finish the first steps in an afternoon and refine them over the following weeks." },
          ],
        },
        { type: "cta", label: brief.callToAction, href: brief.ctaUrl },
      ],
    };
  }
}

export function providerFromEnv(): Provider {
  if (process.env.LLM_PROVIDER === "openai" && process.env.OPENAI_API_KEY) return new OpenAIProvider(process.env.OPENAI_API_KEY);
  if (process.env.LLM_PROVIDER === "anthropic" && process.env.ANTHROPIC_API_KEY) return new AnthropicProvider(process.env.ANTHROPIC_API_KEY);
  return new TemplateProvider();
}
