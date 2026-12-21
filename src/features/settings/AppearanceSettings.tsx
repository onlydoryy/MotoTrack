import { accents } from "../../lib/preferences";
import type { Preferences } from "../../lib/preferences";
import type { Theme } from "../../data/types";
import Icon from "../../components/Icon";
import { Choice, SettingsSection, Toggle } from "./controls";

type ThemeChoice = Theme | "system";

const themes: { id: ThemeChoice; label: string; text: string }[] = [
  { id: "dark", label: "Dark", text: "Easy on the eyes at night." },
  { id: "bright", label: "Light", text: "Crisp and bright for daytime." },
  { id: "system", label: "Match device", text: "Follows your phone or computer." },
];

type Props = {
  theme: Theme;
  prefs: Preferences;
  onTheme: (theme: Theme) => void;
  onChange: (changes: Partial<Preferences>) => void;
};

export default function AppearanceSettings({ theme, prefs, onTheme, onChange }: Props) {
  const selected: ThemeChoice = prefs.followSystem ? "system" : theme;
  return (
    <SettingsSection title="Appearance">
      <div className="theme-options" role="radiogroup" aria-label="Theme">
        {themes.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={selected === option.id}
            className={`theme-option theme-preview-${option.id}`}
            onClick={() => option.id === "system" ? onChange({ followSystem: true }) : onTheme(option.id)}>
            <span className="theme-swatch" aria-hidden="true"><span /><span /><span /></span>
            <strong>{option.label}</strong>
            <small className="muted">{option.text}</small>
            {selected === option.id && <span className="theme-check"><Icon name="check" size={14} /></span>}
          </button>
        ))}
      </div>

      <div className="setting-list">
        <div className="setting-row">
          <span className="setting-text"><strong>Accent colour</strong></span>
          <div className="accent-options" role="radiogroup" aria-label="Accent colour">
            {accents.map((accent) => (
              <button key={accent} type="button" role="radio" aria-checked={prefs.accent === accent} data-swatch={accent}
                aria-label={accent[0].toUpperCase() + accent.slice(1)} title={accent[0].toUpperCase() + accent.slice(1)}
                onClick={() => onChange({ accent })}>
                {prefs.accent === accent && <Icon name="check" size={15} />}
              </button>
            ))}
          </div>
        </div>
        <Choice label="Text size" value={prefs.textSize} onChange={(textSize) => onChange({ textSize })}
          options={[{ value: "small", label: "Small" }, { value: "normal", label: "Normal" }, { value: "large", label: "Large" }]} />
        <Choice label="Garage layout" text="Compact fits more vehicles on screen." value={prefs.garageLayout}
          onChange={(garageLayout) => onChange({ garageLayout })}
          options={[{ value: "cards", label: "Photo cards" }, { value: "compact", label: "Compact" }]} />
        <Toggle label="Animations" text="Movement when pages and menus open." checked={prefs.animations}
          onChange={(animations) => onChange({ animations })} />
      </div>
    </SettingsSection>
  );
}
