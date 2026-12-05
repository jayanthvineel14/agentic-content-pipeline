import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Content Pipeline",
  description: "Agent-drafted pages with automated audits and human approval before publishing.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <Link href="/" className="brand">
            Content Pipeline
          </Link>
          <nav>
            <Link href="/">Review queue</Link>
            <Link href="/new" className="button">
              New brief
            </Link>
          </nav>
        </header>
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
