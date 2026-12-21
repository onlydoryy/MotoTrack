// Shimmering placeholders that match the garage and vehicle layouts while data loads.
export function GarageSkeleton({ detail = false }: { detail?: boolean }) {
  if (detail) {
    return (
      <div className="page" aria-busy="true" aria-label="Loading vehicle">
        <div className="skeleton" style={{ height: 300, borderRadius: 24 }} />
        <div className="skeleton-row">
          {[0, 1, 2].map((index) => <div key={index} className="skeleton" style={{ height: 110 }} />)}
        </div>
        <div className="skeleton" style={{ height: 260 }} />
      </div>
    );
  }
  return (
    <div className="page" aria-busy="true" aria-label="Loading garage">
      <div className="skeleton" style={{ height: 96, width: "min(100%, 420px)" }} />
      <div className="skeleton" style={{ height: 120, marginTop: 24 }} />
      <div className="vehicle-grid" style={{ marginTop: 24 }}>
        {[0, 1, 2].map((index) => <div key={index} className="skeleton" style={{ height: 330, borderRadius: 18 }} />)}
      </div>
    </div>
  );
}
