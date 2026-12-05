import { errorResponse } from "@/lib/http";
import { store } from "@/lib/store";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    return Response.json(await store.publish(id));
  } catch (err) {
    return errorResponse(err);
  }
}
