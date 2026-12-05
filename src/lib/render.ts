import type { Block, Page } from "./schema";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function block(b: Block): string {
  switch (b.type) {
    case "heading":
      return `<h${b.level}>${esc(b.text)}</h${b.level}>`;
    case "paragraph":
      return `<p>${esc(b.text)}</p>`;
    case "image":
      return `<img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy" width="1200" height="630">`;
    case "cta":
      return `<p><a class="cta" href="${esc(b.href)}">${esc(b.label)}</a></p>`;
    case "faq":
      return `<section class="faq">${b.items.map((i) => `<details><summary>${esc(i.q)}</summary><p>${esc(i.a)}</p></details>`).join("")}</section>`;
  }
}

/** Static HTML for export and for the CI auditor. All content is escaped. */
export function renderHtml(page: Page): string {
  return [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.metaDescription)}">`,
    "</head>",
    "<body><main>",
    ...page.blocks.map(block),
    "</main></body>",
    "</html>",
  ].join("\n");
}
