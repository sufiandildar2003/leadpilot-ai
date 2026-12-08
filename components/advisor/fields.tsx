"use client";

const inputCls =
  "mt-1 w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-signal-500 focus:ring-2 focus:ring-signal-400/30";

export function Text({
  label,
  value,
  onChange,
  placeholder,
  max = 200,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  hint?: string;
}) {
  return (
    <label className="block text-xs font-medium text-ink-700">
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={max} className={inputCls} />
      {hint && <span className="mt-1 block text-[11px] font-normal text-ink-400">{hint}</span>}
    </label>
  );
}

export function Area({
  label,
  value,
  onChange,
  placeholder,
  max = 1000,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max?: number;
  rows?: number;
}) {
  return (
    <label className="block text-xs font-medium text-ink-700">
      {label}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={max}
        rows={rows}
        className={`${inputCls} leading-relaxed`}
      />
    </label>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="text-xs font-medium text-ink-700">
      <legend>{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
            className={`rounded-full px-3 py-1.5 text-xs transition ${
              value === o ? "bg-ink-950 text-white" : "border border-ink-200 bg-white text-ink-700 hover:border-ink-400"
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function MultiChoice({
  label,
  values,
  options,
  onChange,
}: {
  label: string;
  values: string[];
  options: readonly string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (o: string) => onChange(values.includes(o) ? values.filter((v) => v !== o) : [...values, o]);
  return (
    <fieldset className="text-xs font-medium text-ink-700">
      <legend>{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={values.includes(o)}
            onClick={() => toggle(o)}
            className={`rounded-full px-3 py-1.5 text-xs transition ${
              values.includes(o)
                ? "bg-signal-100 text-signal-800 ring-1 ring-signal-400"
                : "border border-ink-200 bg-white text-ink-700 hover:border-ink-400"
            }`}
          >
            {values.includes(o) ? "✓ " : ""}
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Editable list of rows (workflow steps, channels, competitors). */
export function Rows<T>({
  items,
  onChange,
  make,
  render,
  addLabel,
  max,
  min = 1,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  make: () => T;
  render: (item: T, update: (patch: Partial<T>) => void, index: number) => React.ReactNode;
  addLabel: string;
  max: number;
  min?: number;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="relative rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
          {items.length > min && (
            <button
              type="button"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              aria-label="Remove"
              className="absolute right-3 top-3 text-xs text-ink-400 hover:text-red-700"
            >
              Remove
            </button>
          )}
          {render(item, (patch) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it))), i)}
        </div>
      ))}
      {items.length < max && (
        <button
          type="button"
          onClick={() => onChange([...items, make()])}
          className="rounded-xl border border-dashed border-ink-300 px-4 py-2 text-xs font-medium text-ink-700 hover:border-signal-500"
        >
          + {addLabel}
        </button>
      )}
    </div>
  );
}
