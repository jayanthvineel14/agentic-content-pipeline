"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DraftStatus } from "@/lib/schema";

interface Props {
  id: string;
  status: DraftStatus;
  contentHash: string;
  author: string;
  hasErrors: boolean;
}

export default function ReviewPanel({ id, status, contentHash, author, hasErrors }: Props) {
  const router = useRouter();
  const [reviewer, setReviewer] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(action: "approve" | "reject" | "publish", body: object = {}) {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/drafts/${id}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) setMessage(data.error ?? "Request failed");
    else router.refresh();
  }

  const selfReview = reviewer.trim().toLowerCase() === author.trim().toLowerCase();

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Review</h2>
      {status === "in_review" && (
        <div className="stack" style={{ display: "grid", gap: 10 }}>
          <label>
            Reviewer
            <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="Your name" />
          </label>
          {selfReview && reviewer && <p className="error">Authors cannot approve their own drafts.</p>}
          {hasErrors && <p className="error">Error-level findings must be fixed before approval.</p>}
          <button disabled={busy || reviewer.trim().length < 2 || selfReview || hasErrors} onClick={() => call("approve", { reviewer, contentHash })}>
            Approve this version
          </button>
          <label>
            Reason for rejecting
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
          </label>
          <button className="secondary" disabled={busy || reviewer.trim().length < 2 || reason.trim().length < 3} onClick={() => call("reject", { reviewer, reason })}>
            Reject
          </button>
        </div>
      )}
      {status === "approved" && (
        <button disabled={busy} onClick={() => call("publish")}>
          Publish
        </button>
      )}
      {status === "published" && (
        <p>
          Published. <a href={`/api/drafts/${id}?format=html`}>View exported HTML</a>
        </p>
      )}
      {status === "rejected" && <p className="muted">This draft was rejected. Submit a new brief to try again.</p>}
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
