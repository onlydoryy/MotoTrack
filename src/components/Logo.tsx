// The MotoTrack wordmark: a speedometer-style mark beside the name.
export default function Logo({ size = "md", showName = true }: { size?: "md" | "lg"; showName?: boolean }) {
  return (
    <span className={`logo logo-${size}`}>
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="100%" height="100%">
          <path d="M6 22a10 10 0 1 1 20 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 22l6-7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          <circle cx="16" cy="22" r="2.6" fill="currentColor" />
        </svg>
      </span>
      {showName && <span className="logo-name">Moto<span>Track</span></span>}
    </span>
  );
}
