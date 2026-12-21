import { useId, useState } from "react";
import type { PointerEvent } from "react";
import "./charts.css";

export type Point = { x: number; y: number; label: string };

type Props = { points: Point[]; format: (value: number) => string; label: string; height?: number };

const width = 600;

// Single-series line with a soft area fill and a crosshair tooltip that follows the pointer.
export default function LineChart({ points, format, label, height = 180 }: Props) {
  const gradient = useId();
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;

  const pad = { top: 14, bottom: 10 };
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanY = maxY - minY || 1;
  const toX = (x: number) => ((x - minX) / (maxX - minX || 1)) * width;
  const toY = (y: number) => pad.top + (1 - (y - minY) / spanY) * (height - pad.top - pad.bottom);

  const line = points.map((point, index) => `${index ? "L" : "M"}${toX(point.x).toFixed(1)},${toY(point.y).toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const hovered = active !== null ? points[active] : null;

  // Snap the crosshair to the nearest point on the x axis.
  function track(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * width;
    let nearest = 0;
    points.forEach((point, index) => {
      if (Math.abs(toX(point.x) - x) < Math.abs(toX(points[nearest].x) - x)) nearest = index;
    });
    setActive(nearest);
  }

  return (
    <figure className="chart line-chart" aria-label={label}>
      <div className="line-chart-plot">
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ height }}
          onPointerMove={track} onPointerLeave={() => setActive(null)} role="img" aria-label={label}>
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--brand)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" x2={width} y1={toY(maxY)} y2={toY(maxY)} className="chart-gridline" />
          <line x1="0" x2={width} y1={toY(minY)} y2={toY(minY)} className="chart-gridline" />
          <path d={area} fill={`url(#${gradient})`} />
          <path d={line} className="chart-line" vectorEffect="non-scaling-stroke" />
          {hovered && (
            <line x1={toX(hovered.x)} x2={toX(hovered.x)} y1="0" y2={height} className="chart-crosshair" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        {/* Markers are HTML so they stay round when the SVG stretches. */}
        {points.map((point, index) => (
          <span key={index} className={`line-marker ${active === index ? "is-active" : ""}`}
            style={{ left: `${(toX(point.x) / width) * 100}%`, top: toY(point.y) }} />
        ))}
        {hovered && active !== null && (
          <span className="chart-tooltip" style={{ left: `${(toX(hovered.x) / width) * 100}%`, top: toY(hovered.y) - 8 }}>
            <small>{hovered.label}</small>
            <strong>{format(hovered.y)}</strong>
          </span>
        )}
      </div>
      <div className="line-x-labels" aria-hidden="true">
        <span><strong>{format(points[0].y)}</strong>{points[0].label}</span>
        <span><strong>{format(points[points.length - 1].y)}</strong>{points[points.length - 1].label}</span>
      </div>
      <table className="visually-hidden">
        <caption>{label}</caption>
        <tbody>{points.map((point, index) => <tr key={index}><th>{point.label}</th><td>{format(point.y)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
