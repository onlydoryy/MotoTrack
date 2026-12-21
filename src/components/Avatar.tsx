// A round profile picture, falling back to initials.
export default function Avatar({ url, initials, size = "md" }: { url: string; initials: string; size?: "md" | "lg" | "xl" }) {
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {url ? <img src={url} alt="" /> : initials}
    </span>
  );
}
