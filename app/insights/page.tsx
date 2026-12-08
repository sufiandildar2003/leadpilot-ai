import type { Metadata } from "next";
import Link from "next/link";
import InsightsDashboard from "@/components/InsightsDashboard";
import { PRESETS } from "@/lib/tenant/presets";
import { summarize } from "@/lib/tenant/types";

export const metadata: Metadata = {
  title: "Insights · LeadPilot AI",
  description: "Rising topics, knowledge gaps and AI trend reports from every customer conversation.",
};

export default function InsightsPage() {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="font-mono text-sm font-semibold tracking-tight">
          lead<span className="text-signal-500">pilot</span>.ai <span className="text-ink-400">/ insights</span>
        </Link>
        <Link href="/" className="text-sm font-medium text-ink-700 hover:text-ink-950">
          ← Back to the assistant
        </Link>
      </nav>
      <div className="mx-auto max-w-6xl px-6 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink-950">What are customers asking, and what&apos;s changing?</h1>
        <p className="mt-2 max-w-2xl text-ink-500">
          Every conversation is analyzed with personal data removed. Rising topics show where demand is heading, and
          knowledge gaps show what the assistant couldn&apos;t answer yet.
        </p>
        <div className="mt-8">
          <InsightsDashboard presets={PRESETS.map(summarize)} />
        </div>
      </div>
    </main>
  );
}
