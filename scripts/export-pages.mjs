#!/usr/bin/env node
// Exports every published draft as a static HTML file, ready for a CDN or
// for the page-audit gate. Usage: node scripts/export-pages.mjs [baseUrl] [outDir]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = process.argv[2] ?? process.env.BASE_URL ?? "http://127.0.0.1:3000";
const outDir = path.resolve(process.argv[3] ?? "exports");

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

const drafts = await getJson(`${base}/api/drafts`);
const published = drafts.filter((d) => d.status === "published");
await mkdir(outDir, { recursive: true });

for (const d of published) {
  const full = await getJson(`${base}/api/drafts/${d.id}`);
  const res = await fetch(`${base}/api/drafts/${d.id}?format=html`);
  if (!res.ok) throw new Error(`export of ${d.id} failed with ${res.status}`);
  const file = path.join(outDir, `${full.page.slug}.html`);
  await writeFile(file, await res.text());
  console.log(`exported ${file}`);
}
console.log(`${published.length} published page(s) exported`);
