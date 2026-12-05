import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { store } from "@/lib/store";

const Body = z.object({ reviewer: z.string().trim().min(2).max(60), contentHash: z.string().regex(/^[a-f0-9]{64}$/) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const { reviewer, contentHash } = Body.parse(await req.json());
    return Response.json(await store.approve(id, reviewer, contentHash));
  } catch (err) {
    return errorResponse(err);
  }
}
