import { runPipeline } from "@/lib/agent/pipeline";
import { providerFromEnv } from "@/lib/agent/providers";
import { errorResponse } from "@/lib/http";
import { BriefSchema } from "@/lib/schema";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const drafts = await store.list();
  return Response.json(
    drafts.map(({ id, page, status, score, author, createdAt }) => ({ id, title: page.title, status, score, author, createdAt })),
  );
}

export async function POST(req: Request) {
  try {
    const brief = BriefSchema.parse(await req.json());
    const result = await runPipeline(brief, providerFromEnv());
    const draft = await store.create(brief, result);
    return Response.json(draft, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
