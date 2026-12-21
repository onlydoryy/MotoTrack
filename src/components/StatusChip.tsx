import type { ReactNode } from "react";
import type { Tone } from "../lib/dates";

// A small coloured pill with a status dot, e.g. "● Valid".
export default function StatusChip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`chip tone-${tone === "neutral" ? "none" : tone}`}>
      <span className="dot" />
      {children}
    </span>
  );
}
