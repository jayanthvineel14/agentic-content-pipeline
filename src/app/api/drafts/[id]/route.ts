import { renderHtml } from "@/lib/render";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const draft = await store.get(id);
  if (!draft) return Response.json({ error: "Draft not found" }, { status: 404 });
  if (new URL(req.url).searchParams.get("format") === "html") {
    return new Response(renderHtml(draft.page), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  return Response.json(draft);
}
