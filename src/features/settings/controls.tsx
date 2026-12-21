import type { ReactNode } from "react";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";

// One titled card on the Settings page.
export function SettingsSection({ title, text, action, children }: { title: string; text?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card card-pad settings-section animate-in">
      <header>
        <div>
          <h2>{title}</h2>
          {text && <p className="muted">{text}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

type ToggleProps = { label: string; text?: string; icon?: IconName; checked: boolean; onChange: (checked: boolean) => void };

// An on/off switch. The whole row is clickable.
export function Toggle({ label, text, icon, checked, onChange }: ToggleProps) {
  return (
    <label className="setting-row is-toggle">
      {icon && <span className="setting-icon"><Icon name={icon} size={18} /></span>}
      <span className="setting-text">
        <strong>{label}</strong>
        {text && <small className="muted">{text}</small>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

type ChoiceProps<T> = { label: string; text?: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void };

// Pick one of a few options, shown side by side.
export function Choice<T extends string | number>({ label, text, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="setting-row">
      <span className="setting-text">
        <strong>{label}</strong>
        {text && <small className="muted">{text}</small>}
      </span>
      <div className="segmented" role="group" aria-label={label}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
