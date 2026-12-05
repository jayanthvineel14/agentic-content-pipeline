import Link from "next/link";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  const drafts = await store.list();
  return (
    <>
      <h1>Review queue</h1>
      <p className="muted">Every page the agent drafts lands here. Nothing is published until a second person approves it.</p>
      {drafts.length === 0 ? (
        <div className="card">
          <p>No drafts yet.</p>
          <Link href="/new" className="button">
            Write the first brief
          </Link>
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Page</th>
              <th>Status</th>
              <th className="num">Audit score</th>
              <th className="hide-sm">Author</th>
            </tr>
          </thead>
          <tbody>
            {drafts.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link href={`/drafts/${d.id}`}>{d.page.title}</Link>
                </td>
                <td>
                  <span className={`badge s-${d.status}`}>{d.status.replace("_", " ")}</span>
                </td>
                <td className="num">{d.score}</td>
                <td className="hide-sm">{d.author}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
