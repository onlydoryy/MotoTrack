import Logo from "./Logo";

// Full-screen loading state shown while the session or demo garage starts up.
export default function SplashScreen({ label = "Loading MotoTrack…" }: { label?: string }) {
  return (
    <div className="splash" role="status">
      <Logo size="lg" />
      <span className="splash-bar" aria-hidden="true"><span /></span>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
