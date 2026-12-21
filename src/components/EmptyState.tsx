import type { ReactNode } from "react";
import Icon from "./Icon";
import type { IconName } from "./Icon";

type Props = { icon: IconName; title: string; text?: ReactNode; action?: ReactNode; compact?: boolean };

// A friendly placeholder for empty lists and missing content.
export default function EmptyState({ icon, title, text, action, compact = false }: Props) {
  return (
    <div className={`empty-state animate-in ${compact ? "is-compact" : ""}`}>
      <span className="empty-state-icon"><Icon name={icon} size={compact ? 22 : 28} /></span>
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
