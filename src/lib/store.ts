import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { contentHash } from "./hash";
import type { Brief, Draft } from "./schema";
import type { PipelineResult } from "./agent/pipeline";

export class WorkflowError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/**
 * File-backed draft store with atomic writes. Approval is bound to the exact
 * content hash that was reviewed: any later change invalidates it.
 */
export class DraftStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private file = process.env.DRAFTS_FILE ?? path.join(process.cwd(), "data", "drafts.json")) {}

  private async readAll(): Promise<Draft[]> {
    try {
      return JSON.parse(await readFile(this.file, "utf8")) as Draft[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
  }

  private async writeAll(drafts: Draft[]): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(drafts, null, 2));
    await rename(tmp, this.file);
  }

  /** Serialises read-modify-write cycles within this process. */
  private mutate<T>(fn: (drafts: Draft[]) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const drafts = await this.readAll();
      const result = fn(drafts);
      await this.writeAll(drafts);
      return result;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async list(): Promise<Draft[]> {
    return (await this.readAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<Draft | undefined> {
    return (await this.readAll()).find((d) => d.id === id);
  }

  create(brief: Brief, result: PipelineResult): Promise<Draft> {
    const now = new Date().toISOString();
    const draft: Draft = {
      id: randomUUID(),
      brief,
      page: result.page,
      findings: result.findings,
      score: result.score,
      status: "in_review",
      contentHash: contentHash(result.page),
      author: brief.author,
      trace: result.trace,
      createdAt: now,
      updatedAt: now,
    };
    return this.mutate((drafts) => {
      drafts.push(draft);
      return draft;
    });
  }

  private find(drafts: Draft[], id: string): Draft {
    const d = drafts.find((x) => x.id === id);
    if (!d) throw new WorkflowError("Draft not found", 404);
    return d;
  }

  approve(id: string, reviewer: string, reviewedHash: string): Promise<Draft> {
    return this.mutate((drafts) => {
      const d = this.find(drafts, id);
      if (d.status !== "in_review") throw new WorkflowError(`Cannot approve a draft that is ${d.status}`, 409);
      if (reviewer.trim().toLowerCase() === d.author.trim().toLowerCase())
        throw new WorkflowError("The author cannot approve their own draft", 403);
      if (reviewedHash !== d.contentHash) throw new WorkflowError("Draft changed since you reviewed it; reload and review again", 409);
      if (d.findings.some((f) => f.severity === "error"))
        throw new WorkflowError("Resolve all error-level findings before approving", 422);
      const at = new Date().toISOString();
      d.status = "approved";
      d.approval = { by: reviewer, at, contentHash: d.contentHash };
      d.updatedAt = at;
      return d;
    });
  }

  reject(id: string, reviewer: string, reason: string): Promise<Draft> {
    return this.mutate((drafts) => {
      const d = this.find(drafts, id);
      if (d.status !== "in_review") throw new WorkflowError(`Cannot reject a draft that is ${d.status}`, 409);
      const at = new Date().toISOString();
      d.status = "rejected";
      d.rejection = { by: reviewer, at, reason };
      d.updatedAt = at;
      return d;
    });
  }

  publish(id: string): Promise<Draft> {
    return this.mutate((drafts) => {
      const d = this.find(drafts, id);
      if (d.status !== "approved" || !d.approval) throw new WorkflowError("Only approved drafts can be published", 409);
      if (contentHash(d.page) !== d.approval.contentHash)
        throw new WorkflowError("Content no longer matches what was approved", 409);
      const at = new Date().toISOString();
      d.status = "published";
      d.publishedAt = at;
      d.updatedAt = at;
      return d;
    });
  }
}

export const store = new DraftStore();
