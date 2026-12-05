"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const fields = [
  { name: "topic", label: "Topic", placeholder: "How small teams plan their budgets" },
  { name: "audience", label: "Audience", placeholder: "Operations leads at small companies" },
  { name: "primaryKeyword", label: "Primary keyword", placeholder: "budget planning" },
  { name: "callToAction", label: "Call to action", placeholder: "Try the planner" },
  { name: "ctaUrl", label: "Call to action link", placeholder: "/planner" },
  { name: "author", label: "Your name", placeholder: "Priya" },
] as const;

export default function NewBriefPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.issues ? data.issues.map((i: { path: string; message: string }) => `${i.path}: ${i.message}`).join(". ") : data.error);
      return;
    }
    router.push(`/drafts/${data.id}`);
  }

  return (
    <>
      <h1>New brief</h1>
      <p className="muted">The agent drafts the page, runs SEO, accessibility and compliance checks, then sends it to the review queue.</p>
      <form className="stack" onSubmit={submit}>
        {fields.map((f) => (
          <label key={f.name}>
            {f.label}
            <input name={f.name} placeholder={f.placeholder} required />
          </label>
        ))}
        <label>
          Tone
          <select name="tone" defaultValue="plain">
            <option value="plain">Plain</option>
            <option value="friendly">Friendly</option>
            <option value="expert">Expert</option>
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div>
          <button disabled={busy}>{busy ? "Drafting..." : "Draft page"}</button>
        </div>
      </form>
    </>
  );
}
