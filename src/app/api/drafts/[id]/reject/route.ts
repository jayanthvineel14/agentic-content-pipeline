import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { store } from "@/lib/store";

const Body = z.object({ reviewer: z.string().trim().min(2).max(60), reason: z.string().trim().min(3).max(500) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const { reviewer, reason } = Body.parse(await req.json());
    return Response.json(await store.reject(id, reviewer, reason));
  } catch (err) {
    return errorResponse(err);
  }
}
