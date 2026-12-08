import type { Metadata } from "next";
import Link from "next/link";
import ProfileWizard from "@/components/advisor/ProfileWizard";

export const metadata: Metadata = {
  title: "Growth Advisor · LeadPilot AI",
  description: "Describe your business and workflow, and get an AI analysis of strengths, mistakes and how to grow.",
};

export default function AdvisorPage() {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 print:hidden">
        <Link href="/" className="font-mono text-sm font-semibold tracking-tight">
          lead<span className="text-signal-500">pilot</span>.ai <span className="hidden text-ink-400 sm:inline">/ growth advisor</span>
        </Link>
        <div className="flex gap-4 text-sm font-medium text-ink-700">
          <Link href="/" className="hover:text-ink-950">Assistant</Link>
          <Link href="/insights" className="hover:text-ink-950">Insights</Link>
          <a href="https://github.com/sufiandildar2003/leadpilot-ai" className="hidden hover:text-ink-950 sm:inline">GitHub</a>
        </div>
      </nav>
      <div className="mx-auto max-w-6xl px-6 pb-28 print:px-0 print:pb-0">
        <div className="print:hidden">
        <p className="inline-flex rounded-full border border-signal-300/60 bg-signal-50 px-3 py-1 font-mono text-xs text-signal-800">
          for business owners · no website needed
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-950">Tell us how your business works</h1>
        <p className="mt-2 max-w-2xl text-ink-500">
          Describe your offer, customers, workflow and numbers. The advisor will find what you&apos;re doing well, where
          you&apos;re losing customers, and how to grow. Estimates are fine. About 20 minutes, or press &quot;Try the full demo&quot; to
          explore a sample business first.
        </p>
        <p className="mt-2 max-w-2xl text-xs text-ink-400">
          Your answers are saved only in this browser. This is AI business guidance, not legal, tax or financial advice.
        </p>
        </div>
        <div className="mt-8">
          <ProfileWizard />
        </div>
      </div>
    </main>
  );
}
