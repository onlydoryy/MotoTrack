import type { Preferences } from "../../lib/preferences";
import { Choice, SettingsSection, Toggle } from "./controls";

type Props = { prefs: Preferences; onChange: (changes: Partial<Preferences>) => void };

// Which reminders appear and how early. Kinds whose feature is switched off are left out.
export default function ReminderSettings({ prefs, onChange }: Props) {
  return (
    <SettingsSection title="Reminders" text={prefs.reminders ? "Choose what counts as “Needs attention”." : "The reminders list is off. These still apply to due dates and calendar exports."}>
      <div className="setting-list">
        {prefs.reminders && (
          <>
            {prefs.renewals && <Toggle label="Motor tax" checked={prefs.remindTax} onChange={(remindTax) => onChange({ remindTax })} />}
            {prefs.renewals && <Toggle label="NCT and CVRT" checked={prefs.remindTest} onChange={(remindTest) => onChange({ remindTest })} />}
            {prefs.maintenance && <Toggle label="Maintenance" checked={prefs.remindMaintenance} onChange={(remindMaintenance) => onChange({ remindMaintenance })} />}
            {prefs.personalDocuments && <Toggle label="My documents" text="Such as a licence or insurance policy." checked={prefs.remindDocuments}
              onChange={(remindDocuments) => onChange({ remindDocuments })} />}
          </>
        )}
        <Choice label="Due soon" text="How many days ahead something shows as due soon." value={prefs.reminderDays}
          onChange={(reminderDays) => onChange({ reminderDays })}
          options={([7, 14, 30, 60, 90] as const).map((value) => ({ value, label: String(value) }))} />
        <Choice label="Calendar alert" text="Days' notice from dates you add to your calendar." value={prefs.calendarAlertDays}
          onChange={(calendarAlertDays) => onChange({ calendarAlertDays })}
          options={([1, 3, 7, 14, 30] as const).map((value) => ({ value, label: String(value) }))} />
      </div>
    </SettingsSection>
  );
}
