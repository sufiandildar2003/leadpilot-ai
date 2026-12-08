"use client";

import { useEffect, useState } from "react";
import ChatWidget from "@/components/ChatWidget";
import {
  EXAMPLE_BUSINESS,
  customRef,
  customSummary,
  isValidCustom,
  loadCustomBusiness,
  saveCustomBusiness,
  type CustomBusiness,
} from "@/lib/client/tenant";
import type { TenantSummary } from "@/lib/tenant/types";

const EMPTY: CustomBusiness = { name: "", industry: "", leadGoal: "", knowledge: "" };

export default function Playground({ presets }: { presets: TenantSummary[] }) {
  const [selected, setSelected] = useState<string>(presets[0].id);
  const [draft, setDraft] = useState<CustomBusiness>(EMPTY);
  const [live, setLive] = useState<CustomBusiness | null>(null);

  useEffect(() => {
    const saved = loadCustomBusiness();
    if (saved) {
      setDraft(saved);
      setLive(saved);
    }
  }, []);

  const preset = presets.find((p) => p.id === selected);
  const valid = isValidCustom(draft);

  function launch() {
    if (!valid) return;
    saveCustomBusiness(draft);
    setLive({ ...draft });
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Choose a business" className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <TabButton key={p.id} active={selected === p.id} onClick={() => setSelected(p.id)}>
            {p.industry}
          </TabButton>
        ))}
        <TabButton active={selected === "custom"} onClick={() => setSelected("custom")} accent>
          + Your business
        </TabButton>
      </div>

      {preset && <ChatWidget key={preset.id} tenant={preset} tenantRef={{ type: "preset", id: preset.id }} />}

      {selected === "custom" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              launch();
            }}
            className="space-y-3 rounded-3xl border border-ink-200 bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-ink-950">Create an assistant for any business</h3>
              <button
                type="button"
                onClick={() => setDraft(EXAMPLE_BUSINESS)}
                className="text-xs font-medium text-signal-800 underline-offset-2 hover:underline"
              >
                Fill example
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Business name" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} placeholder="e.g. Chai Junction" max={80} />
              <Field label="Industry" value={draft.industry} onChange={(v) => setDraft({ ...draft, industry: v })} placeholder="e.g. Café" max={60} />
            </div>
            <Field
              label="Goal for visitors"
              value={draft.leadGoal}
              onChange={(v) => setDraft({ ...draft, leadGoal: v })}
              placeholder="e.g. book a table, get a quote, book a consultation"
              max={80}
            />
            <label className="block text-xs font-medium text-ink-700">
              About the business (paste FAQ, services, prices, hours…)
              <textarea
                value={draft.knowledge}
                onChange={(e) => setDraft({ ...draft, knowledge: e.target.value })}
                rows={7}
                maxLength={20000}
                placeholder={"## Services\nWhat you offer...\n\n## Prices\n...\n\n## Hours and location\n..."}
                className="mt-1 w-full rounded-xl border border-ink-200 px-3 py-2 font-mono text-xs leading-relaxed outline-none focus:border-signal-500 focus:ring-2 focus:ring-signal-400/30"
              />
              <span className="mt-1 block text-[11px] text-ink-400">
                Tip: start topics with &quot;## Heading&quot; for the best answers. {draft.knowledge.length.toLocaleString()}/20,000
              </span>
            </label>
            <button
              type="submit"
              disabled={!valid}
              className="w-full rounded-xl bg-ink-950 py-3 text-sm font-semibold text-white transition hover:bg-ink-800 disabled:opacity-40"
            >
              {live ? "Update assistant" : "Create assistant"}
            </button>
            <p className="text-[11px] text-ink-400">
              Saved only in this browser. Nothing is published, and analytics remove personal data.
            </p>
          </form>

          {live && (
            <ChatWidget
              key={JSON.stringify(live)}
              tenant={customSummary(live)}
              tenantRef={customRef(live)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  accent,
  onClick,
  children,
}: {
  active: boolean;
  accent?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
        active
          ? "bg-ink-950 text-white"
          : accent
            ? "border border-dashed border-signal-500 text-signal-800 hover:bg-signal-50"
            : "border border-ink-200 bg-white text-ink-700 hover:border-ink-400"
      }`}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  max: number;
}) {
  return (
    <label className="block text-xs font-medium text-ink-700">
      {label}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={max}
        className="mt-1 w-full rounded-xl border border-ink-200 px-3 py-2 text-sm outline-none focus:border-signal-500 focus:ring-2 focus:ring-signal-400/30"
      />
    </label>
  );
}
