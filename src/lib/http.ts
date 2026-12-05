import { ZodError } from "zod";
import { WorkflowError } from "./store";

export function errorResponse(err: unknown): Response {
  if (err instanceof WorkflowError) return Response.json({ error: err.message }, { status: err.status });
  if (err instanceof ZodError)
    return Response.json(
      { error: "Invalid request", issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      { status: 400 },
    );
  if (err instanceof Error && err.message.includes("was rejected")) return Response.json({ error: err.message }, { status: 400 });
  console.error(err);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}
