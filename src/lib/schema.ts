import { z } from "zod";

export const BriefSchema = z.object({
  topic: z.string().trim().min(5).max(120),
  audience: z.string().trim().min(3).max(120),
  primaryKeyword: z.string().trim().min(2).max(60),
  callToAction: z.string().trim().min(2).max(40),
  ctaUrl: z.string().trim().regex(/^\/[a-z0-9\-/]*$/i, "Use a site-relative path like /pricing"),
  tone: z.enum(["plain", "friendly", "expert"]).default("plain"),
  author: z.string().trim().min(2).max(60),
});
export type Brief = z.infer<typeof BriefSchema>;

export const BlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), level: z.number().int().min(1).max(4), text: z.string().min(1).max(120) }),
  z.object({ type: z.literal("paragraph"), text: z.string().min(1).max(1200) }),
  z.object({ type: z.literal("image"), src: z.string().regex(/^\/[\w\-/.]+$/), alt: z.string().max(160) }),
  z.object({ type: z.literal("cta"), label: z.string().min(2).max(40), href: z.string().regex(/^\/[a-z0-9\-/]*$/i) }),
  z.object({
    type: z.literal("faq"),
    items: z.array(z.object({ q: z.string().min(3).max(200), a: z.string().min(3).max(600) })).min(1).max(8),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const PageSchema = z.object({
  title: z.string().min(10).max(90),
  metaDescription: z.string().min(40).max(200),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  blocks: z.array(BlockSchema).min(3).max(30),
});
export type Page = z.infer<typeof PageSchema>;

export type Severity = "error" | "warning" | "info";
export interface Finding {
  rule: string;
  severity: Severity;
  message: string;
}

export interface StepTrace {
  step: string;
  ok: boolean;
  ms: number;
  note?: string;
}

export type DraftStatus = "in_review" | "approved" | "rejected" | "published";

export interface Draft {
  id: string;
  brief: Brief;
  page: Page;
  findings: Finding[];
  score: number;
  status: DraftStatus;
  contentHash: string;
  author: string;
  approval?: { by: string; at: string; contentHash: string };
  rejection?: { by: string; at: string; reason: string };
  publishedAt?: string;
  trace: StepTrace[];
  createdAt: string;
  updatedAt: string;
}
