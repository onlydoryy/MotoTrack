import type { VehicleType } from "../data/types";

// Flat illustrations shown when a vehicle has no photo. Colours follow the vehicle category.
export default function VehicleIllustration({ type }: { type: VehicleType }) {
  if (type === "Motorcycle") {
    return (
      <svg viewBox="0 0 240 150" className="vehicle-illustration" role="img" aria-label="Motorcycle illustration">
        <ellipse cx="120" cy="128" rx="86" ry="6" fill="currentColor" opacity=".12" />
        <circle cx="67" cy="105" r="23" fill="var(--illus-tyre)" stroke="var(--illus-metal)" strokeWidth="5" />
        <circle cx="67" cy="105" r="8" fill="var(--illus-metal)" />
        <circle cx="177" cy="105" r="23" fill="var(--illus-tyre)" stroke="var(--illus-metal)" strokeWidth="5" />
        <circle cx="177" cy="105" r="8" fill="var(--illus-metal)" />
        <path d="M67 103 L92 74 L124 76 L151 104 L111 104 L92 74 L80 103" fill="none" stroke="var(--type-motorcycle)" strokeWidth="8" strokeLinejoin="round" />
        <path d="M99 71 L120 60 L144 69 L151 83 L119 83 Z" fill="var(--illus-glass)" />
        <path d="M101 69 L123 64 L140 70 L135 77 L103 77 Z" fill="var(--type-motorcycle)" />
        <path d="M144 69 L162 72 L174 91 L163 94 L149 80" fill="none" stroke="var(--illus-metal)" strokeWidth="6" strokeLinecap="round" />
        <path d="M94 73 L79 66 L68 68" fill="none" stroke="var(--illus-metal)" strokeWidth="5" strokeLinecap="round" />
        <path d="M118 60 L125 48 L146 48" fill="none" stroke="var(--illus-metal)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }

  const body = {
    Car: "M31 91 L48 72 Q54 64 67 64 L151 64 Q163 64 172 75 L197 91 L202 108 L30 108 Z",
    Commercial: "M35 91 L35 49 Q35 41 44 41 L153 41 Q161 41 165 49 L193 76 L204 83 L204 108 L35 108 Z",
    Other: "M28 83 L41 62 Q45 55 55 55 L165 55 Q174 55 181 66 L204 88 L204 108 L28 108 Z",
  }[type];
  const windows = {
    Car: "M62 72 L97 72 L97 86 L48 86 Z M105 72 L150 72 Q158 72 165 82 L105 86 Z",
    Commercial: "M158 52 L186 78 L158 78 Z",
    Other: "M57 63 L91 63 L91 80 L46 80 Z M100 63 L160 63 L176 80 L100 80 Z",
  }[type];
  const colour = { Car: "var(--type-car)", Commercial: "var(--type-commercial)", Other: "var(--type-other)" }[type];

  return (
    <svg viewBox="0 0 240 150" className="vehicle-illustration" role="img" aria-label={`${type} illustration`}>
      <ellipse cx="118" cy="127" rx="94" ry="6" fill="currentColor" opacity=".12" />
      <path d={body} fill={colour} />
      <path d={body} fill="url(#illus-shine)" opacity=".35" />
      <path d={windows} fill="var(--illus-glass)" />
      <path d="M27 98 L205 98 L205 108 L27 108 Z" fill="var(--illus-tyre)" opacity=".85" />
      <rect x="36" y="90" width="14" height="6" rx="2" fill="#f6d27a" />
      <rect x="188" y="90" width="12" height="6" rx="2" fill="#ec806e" />
      <circle cx="66" cy="108" r="17" fill="var(--illus-tyre)" stroke="var(--illus-metal)" strokeWidth="4" />
      <circle cx="66" cy="108" r="6" fill="var(--illus-metal)" />
      <circle cx="170" cy="108" r="17" fill="var(--illus-tyre)" stroke="var(--illus-metal)" strokeWidth="4" />
      <circle cx="170" cy="108" r="6" fill="var(--illus-metal)" />
      <defs>
        <linearGradient id="illus-shine" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}
