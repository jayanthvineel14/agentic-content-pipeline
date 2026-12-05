# Agentic Content Pipeline

A Next.js app where an LLM agent drafts marketing pages from a short brief, checks them for SEO, accessibility and compliance problems, and hands them to a person for approval. Nothing is published without a second person approving the exact version they reviewed.

I built it to show how I like to run AI in a content workflow: the model does the drafting and the tedious checks, and people keep the decisions that matter.

## The workflow

```
brief (form)
  -> sanitise: PII redaction, refuse briefs that try to instruct the model
  -> generate: LLM returns structured page blocks (JSON schema)
  -> validate with zod; on failure, retry with the validation errors (max 3)
  -> deterministic fixes (title and description length, keyword in title)
  -> audits: compliance (banned claims), accessibility, SEO, readability -> score
  -> review queue
       reviewer approves version hash H  (author cannot approve their own draft,
                                          error-level findings block approval)
  -> publish only if the content still hashes to H
  -> static HTML export -> page-audit (Rust) gate in CI
```

Every step is recorded in an agent trace (step, outcome, duration) shown next to the draft, so a reviewer can see what the agent did and where it retried.

## Design choices

- **Structured output, never free text.** The model fills a discriminated union of blocks (heading, paragraph, image, call to action, FAQ). zod validates it; the JSON schema sent to the model is generated from the same zod schema, so they can't drift apart.
- **Self-correcting generation.** If the output fails validation, the next attempt includes the exact validation errors.
- **Approval bound to content.** Approval stores the SHA-256 of the canonical page JSON. Publishing re-hashes the page and refuses if anything changed.
- **Maker-checker.** The author cannot approve their own draft, and drafts with error-level findings can't be approved.
- **Model-agnostic.** OpenAI (JSON schema response format) and Anthropic (forced tool call) are both supported. With no API key, a deterministic writer produces a well-formed page, so the full workflow runs locally and in CI.
- **Two layers of checks.** TypeScript audits run on the content model during drafting. A Rust CLI (`tools/page-audit`) checks the exported HTML itself in CI and fails the build on errors.
- **Safe by default.** All content is escaped in exports, the preview renders React elements rather than raw HTML, and the app sends standard security headers.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

Optional: copy `.env.example` to `.env.local` and set `LLM_PROVIDER` plus an API key to use a hosted model.

### With Docker

```bash
docker compose up --build                     # http://localhost:3000
docker compose --profile tools run --rm page-audit   # audit ./exports with the Rust CLI
```

The app image is multi-stage and uses Next.js standalone output, so the runtime layer holds only the compiled server, static assets and public files. It runs as a non-root user with a read-only root filesystem and keeps drafts on a named volume. The Rust auditor has its own small image for use in other pipelines. CI lints both Dockerfiles, builds the images, and waits for the app container to report healthy.

## Checks

```bash
npm run typecheck
npm run lint
npm test               # vitest: audits, guardrails, pipeline retries, approval workflow, rendering
npm run build
bash scripts/e2e.sh    # production build: draft, refused self-approval, approval, publish, export, Rust audit
cd tools/page-audit && cargo test
```

## API

| Method | Path | Body |
| --- | --- | --- |
| GET | `/api/drafts` | |
| POST | `/api/drafts` | brief: topic, audience, primaryKeyword, callToAction, ctaUrl, tone, author |
| GET | `/api/drafts/:id` | `?format=html` for the static export |
| POST | `/api/drafts/:id/approve` | `{ reviewer, contentHash }` |
| POST | `/api/drafts/:id/reject` | `{ reviewer, reason }` |
| POST | `/api/drafts/:id/publish` | |

## Project layout

```
src/lib/agent     providers, pipeline, guardrails
src/lib/audits    SEO, accessibility and readability checks
src/lib/store.ts  draft store with approval rules
src/app           review queue, brief form, draft review page, API routes
tools/page-audit  Rust HTML auditor used as a CI gate
scripts           end-to-end test and static export
```

Drafts are stored in a JSON file to keep the project easy to run. In production I'd put the same store interface in front of a database and the identity provider instead of a typed reviewer name.

## License

MIT
