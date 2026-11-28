"use client";
import { useEffect, useId, useState, type ReactNode } from "react";

/** Text input for a number. Edits commit on blur or Enter; an unparseable entry is flagged and reverted. */
export function NumInput({
  value,
  onCommit,
  percent = false,
  digits = 2,
  label,
  className,
}: {
  value: number;
  onCommit: (v: number) => void;
  percent?: boolean;
  digits?: number;
  label: string;
  className?: string;
}) {
  const shown = percent
    ? (value * 100).toFixed(digits)
    : value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(shown);
    setBad(false);
  }, [shown]);

  const commit = () => {
    const cleaned = text.replace(/[,%\s]/g, "");
    const n = Number(cleaned);
    if (cleaned === "" || !Number.isFinite(n)) {
      setBad(true);
      setText(shown);
      return;
    }
    setBad(false);
    const v = percent ? n / 100 : n;
    if (v !== value) onCommit(v);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={bad}
      className={`${bad ? "bad" : ""} ${className ?? ""}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          setText(shown);
          setBad(false);
        }
      }}
    />
  );
}

export function Field({
  label,
  prov,
  children,
}: {
  label: string;
  prov?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div id={id}>{children}</div>
      {prov ? <div className="prov">{prov}</div> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Section({
  id,
  title,
  deck,
  children,
}: {
  id: string;
  title: string;
  deck?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`}>{title}</h2>
      {deck ? <p className="deck">{deck}</p> : null}
      {children}
    </section>
  );
}

export const provText = (p: { source: string; asOf: string; note?: string | undefined }) =>
  `${p.source} · ${p.asOf}${p.note ? ` · ${p.note}` : ""}`;
