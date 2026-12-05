import { afterEach, describe, expect, it, vi } from "vitest";
import { AnthropicProvider, OpenAIProvider, TemplateProvider, providerFromEnv } from "../src/lib/agent/providers";

const page = { title: "t", metaDescription: "m", slug: "s", blocks: [] };

function mockFetch(payload: unknown, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(payload), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

const sent = (fn: ReturnType<typeof mockFetch>) => {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("AnthropicProvider", () => {
  it("forces a single tool call and returns its input", async () => {
    const fn = mockFetch({ content: [{ type: "tool_use", name: "submit_page", input: page }] });
    const out = await new AnthropicProvider("key", "claude-sonnet-5-5").generate("sys", "user", { type: "object" });
    expect(out).toEqual(page);
    const { url, headers, body } = sent(fn);
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(headers["anthropic-version"]).toBe("2026-10-21");
    expect(headers.Authorization).toBe("Bearer key");
    expect(body.tool_choice).toEqual({ type: "tool", name: "submit_page" });
    expect(body.tools[0].input_schema).toEqual({ type: "object" });
    expect(body).not.toHaveProperty("temperature");
  });

  it("fails clearly on HTTP errors and missing tool calls", async () => {
    mockFetch({ error: "overloaded" }, 529);
    await expect(new AnthropicProvider("key").generate("s", "u", {})).rejects.toThrow("529");
    mockFetch({ content: [{ type: "text", text: "hi" }] });
    await expect(new AnthropicProvider("key").generate("s", "u", {})).rejects.toThrow("did not return a page");
  });
});

describe("OpenAIProvider", () => {
  it("requests a JSON schema response and parses it", async () => {
    const fn = mockFetch({ choices: [{ message: { content: JSON.stringify(page) } }] });
    expect(await new OpenAIProvider("key", "gpt-5.4-mini").generate("sys", "user", { type: "object" })).toEqual(page);
    const { url, headers, body } = sent(fn);
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(headers.Authorization).toBe("Bearer key");
    expect(body.model).toBe("gpt-5.4-mini");
    expect(body.response_format.type).toBe("json_schema");
    expect(body).not.toHaveProperty("temperature");
  });
});

describe("providerFromEnv", () => {
  it("falls back to the offline writer without a key", () => {
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(providerFromEnv()).toBeInstanceOf(TemplateProvider);
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    expect(providerFromEnv()).toBeInstanceOf(AnthropicProvider);
  });
});
