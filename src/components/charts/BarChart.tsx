import { useState } from "react";
import "./charts.css";

export type Bar = { key: string; label: string; value: number };

type Props = { data: Bar[]; format: (value: number) => string; label: string; height?: number };

// Single-series column chart with a hover tooltip and a hidden data table for screen readers.
export default function BarChart({ data, format, label, height = 160 }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...data.map((bar) => bar.value), 1);
  const hovered = active !== null ? data[active] : null;

  return (
    <figure className="chart" aria-label={label}>
      <div className="bar-chart" style={{ height }} onMouseLeave={() => setActive(null)}>
        {/* Recessive guide lines at the top and middle of the scale. */}
        <span className="chart-guide" style={{ bottom: "100%" }}><small>{format(max)}</small></span>
        <span className="chart-guide" style={{ bottom: "50%" }}><small>{format(max / 2)}</small></span>
        {data.map((bar, index) => (
          <button
            key={bar.key}
            type="button"
            className={`bar-slot ${active === index ? "is-active" : ""}`}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onBlur={() => setActive(null)}
            aria-label={`${bar.label}: ${format(bar.value)}`}
          >
            <span className="bar" style={{ height: `${(bar.value / max) * 100}%`, animationDelay: `${index * 30}ms` }} />
          </button>
        ))}
        {hovered && active !== null && (
          <span className="chart-tooltip" style={{ left: `${((active + 0.5) / data.length) * 100}%` }} role="presentation">
            <small>{hovered.label}</small>
            <strong>{format(hovered.value)}</strong>
          </span>
        )}
      </div>
      <div className="bar-labels" aria-hidden="true">
        {data.map((bar, index) => <span key={bar.key} className={active === index ? "is-active" : ""}>{bar.label}</span>)}
      </div>
      <table className="visually-hidden">
        <caption>{label}</caption>
        <tbody>{data.map((bar) => <tr key={bar.key}><th>{bar.label}</th><td>{format(bar.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
