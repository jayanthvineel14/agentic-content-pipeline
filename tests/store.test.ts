import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { runPipeline } from "../src/lib/agent/pipeline";
import { TemplateProvider } from "../src/lib/agent/providers";
import { contentHash, canonicalJson } from "../src/lib/hash";
import { renderHtml } from "../src/lib/render";
import type { Brief } from "../src/lib/schema";
import { DraftStore } from "../src/lib/store";

const brief: Brief = {
  topic: "choosing a savings account",
  audience: "first-time savers",
  primaryKeyword: "savings account",
  callToAction: "Compare accounts",
  ctaUrl: "/compare",
  tone: "plain",
  author: "Sam",
};

let store: DraftStore;
beforeEach(() => {
  store = new DraftStore(path.join(mkdtempSync(path.join(tmpdir(), "drafts-")), "drafts.json"));
});

async function newDraft() {
  return store.create(brief, await runPipeline(brief, new TemplateProvider()));
}

describe("hashing", () => {
  it("is independent of key order", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
  });
});

describe("review workflow", () => {
  it("approves with the reviewed hash and publishes", async () => {
    const d = await newDraft();
    const approved = await store.approve(d.id, "Alex", d.contentHash);
    expect(approved.status).toBe("approved");
    const published = await store.publish(d.id);
    expect(published.status).toBe("published");
    expect((await store.list())[0].publishedAt).toBeTruthy();
  });

  it("blocks self-approval", async () => {
    const d = await newDraft();
    await expect(store.approve(d.id, "sam", d.contentHash)).rejects.toMatchObject({ status: 403 });
  });

  it("blocks approval of a stale review", async () => {
    const d = await newDraft();
    await expect(store.approve(d.id, "Alex", "0".repeat(64))).rejects.toMatchObject({ status: 409 });
  });

  it("only publishes approved drafts", async () => {
    const d = await newDraft();
    await expect(store.publish(d.id)).rejects.toMatchObject({ status: 409 });
    await store.reject(d.id, "Alex", "Off brand");
    await expect(store.approve(d.id, "Alex", d.contentHash)).rejects.toMatchObject({ status: 409 });
  });

  it("serialises concurrent writes without losing drafts", async () => {
    const result = await runPipeline(brief, new TemplateProvider());
    await Promise.all(Array.from({ length: 10 }, () => store.create(brief, result)));
    expect(await store.list()).toHaveLength(10);
  });

  it("returns 404 for unknown drafts", async () => {
    await expect(store.publish("missing")).rejects.toMatchObject({ status: 404 });
  });
});

describe("render", () => {
  it("escapes content in exported HTML", async () => {
    const d = await newDraft();
    const html = renderHtml({ ...d.page, title: 'Tom & "Jerry" <script>' });
    expect(html).toContain("Tom &amp; &quot;Jerry&quot; &lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain('<html lang="en">');
  });
});
