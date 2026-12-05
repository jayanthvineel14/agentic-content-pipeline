import { notFound } from "next/navigation";
import type { Block } from "@/lib/schema";
import { store } from "@/lib/store";
import ReviewPanel from "./ReviewPanel";

export const dynamic = "force-dynamic";

function PreviewBlock({ b }: { b: Block }) {
  switch (b.type) {
    case "heading": {
      const Tag = `h${b.level}` as "h1" | "h2" | "h3" | "h4";
      return <Tag>{b.text}</Tag>;
    }
    case "paragraph":
      return <p>{b.text}</p>;
    case "image":
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={b.src} alt={b.alt} width={1200} height={630} />;
    case "cta":
      return (
        <p>
          <a href={b.href} className="button">
            {b.label}
          </a>
        </p>
      );
    case "faq":
      return (
        <section>
          {b.items.map((i) => (
            <details key={i.q}>
              <summary>{i.q}</summary>
              <p>{i.a}</p>
            </details>
          ))}
        </section>
      );
  }
}

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const draft = await store.get(id);
  if (!draft) notFound();

  return (
    <>
      <p className="muted">
        <span className={`badge s-${draft.status}`}>{draft.status.replace("_", " ")}</span> &nbsp;Audit score {draft.score} &nbsp;·&nbsp; /
        {draft.page.slug}
      </p>
      <div className="grid">
        <article className="card preview">
          <p className="muted" style={{ fontFamily: "system-ui" }}>
            <strong>{draft.page.title}</strong>
            <br />
            {draft.page.metaDescription}
          </p>
          {draft.page.blocks.map((b, i) => (
            <PreviewBlock key={i} b={b} />
          ))}
        </article>
        <aside>
          <ReviewPanel id={draft.id} status={draft.status} contentHash={draft.contentHash} author={draft.author} hasErrors={draft.findings.some((f) => f.severity === "error")} />
          <h2>Findings</h2>
          {draft.findings.length === 0 ? (
            <p className="muted">No issues found.</p>
          ) : (
            <ul className="plain">
              {draft.findings.map((f, i) => (
                <li key={i} className={`f-${f.severity}`}>
                  <strong>{f.severity}</strong> {f.message}
                </li>
              ))}
            </ul>
          )}
          <h2>Agent trace</h2>
          <table>
            <tbody>
              {draft.trace.map((t, i) => (
                <tr key={i}>
                  <td>{t.ok ? "ok" : "failed"}</td>
                  <td>{t.step}</td>
                  <td className="num">{t.ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
          {draft.approval && (
            <p className="muted">
              Approved by {draft.approval.by} on {new Date(draft.approval.at).toLocaleString()}
            </p>
          )}
          {draft.rejection && (
            <p className="muted">
              Rejected by {draft.rejection.by}: {draft.rejection.reason}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
