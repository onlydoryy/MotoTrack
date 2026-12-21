import type { Preferences } from "../../lib/preferences";
import { Choice, SettingsSection } from "./controls";

type Props = { prefs: Preferences; onChange: (changes: Partial<Preferences>) => void };

export default function UnitSettings({ prefs, onChange }: Props) {
  return (
    <SettingsSection title="Units and formats">
      <div className="setting-list">
        <Choice label="Distance" text="Existing readings are converted for you." value={prefs.distance} onChange={(distance) => onChange({ distance })}
          options={[{ value: "km", label: "Kilometres" }, { value: "mi", label: "Miles" }]} />
        {prefs.fuel && (
          <Choice label="Fuel economy" value={prefs.economy} onChange={(economy) => onChange({ economy })}
            options={[{ value: "l100", label: "L/100 km" }, { value: "mpg", label: "mpg" }, { value: "kml", label: "km/L" }]} />
        )}
        <Choice label="Currency" text="Changes the symbol only. Amounts aren't converted." value={prefs.currency} onChange={(currency) => onChange({ currency })}
          options={[{ value: "EUR", label: "€ Euro" }, { value: "GBP", label: "£ Pound" }]} />
        <Choice label="Dates" value={prefs.dateFormat} onChange={(dateFormat) => onChange({ dateFormat })}
          options={[{ value: "text", label: "14 Mar 2026" }, { value: "numeric", label: "14/03/2026" }, { value: "iso", label: "2026-03-14" }]} />
      </div>
    </SettingsSection>
  );
}
