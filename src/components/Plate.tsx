// A registration shown in the style of an Irish number plate.
export default function Plate({ registration, size = "md" }: { registration: string; size?: "sm" | "md" | "lg" }) {
  if (!registration) return <span className={`plate plate-${size} is-empty`}>No registration</span>;
  return (
    <span className={`plate plate-${size}`}>
      <span className="plate-band" aria-hidden="true"><span className="plate-stars">★</span>IRL</span>
      <span className="plate-text">{registration}</span>
    </span>
  );
}
