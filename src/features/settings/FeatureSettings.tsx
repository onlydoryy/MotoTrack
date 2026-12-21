import type { Preferences } from "../../lib/preferences";
import type { IconName } from "../../components/Icon";
import { SettingsSection, Toggle } from "./controls";

type Feature = "reminders" | "renewals" | "maintenance" | "fuel" | "spending" | "insights" | "mileageChart"
  | "recentActivity" | "documents" | "personalDocuments" | "sharing";

const groups: { title: string; features: { key: Feature; label: string; text: string; icon: IconName }[] }[] = [
  {
    title: "Keeping on top of things",
    features: [
      { key: "reminders", label: "Reminders", text: "The “Needs attention” list in your garage.", icon: "bell" },
      { key: "renewals", label: "Motor tax and NCT", text: "Expiry dates on vehicle cards and overviews.", icon: "shield" },
      { key: "maintenance", label: "Maintenance schedule", text: "Estimates when each job is next due.", icon: "wrench" },
    ],
  },
  {
    title: "Costs and stats",
    features: [
      { key: "insights", label: "Insights", text: "The page with running costs across your garage.", icon: "chart" },
      { key: "spending", label: "Spending totals", text: "Totals in your garage and on each vehicle.", icon: "euro" },
      { key: "fuel", label: "Fuel log", text: "Fill-ups and fuel economy, including in Insights.", icon: "fuel" },
      { key: "mileageChart", label: "Mileage chart", text: "Odometer readings over time.", icon: "gauge" },
      { key: "recentActivity", label: "Recent activity", text: "The latest work on each vehicle's overview.", icon: "history" },
    ],
  },
  {
    title: "Paperwork and people",
    features: [
      { key: "documents", label: "Vehicle documents", text: "The Documents tab on each vehicle.", icon: "folder" },
      { key: "personalDocuments", label: "My documents", text: "Your licence, insurance and other personal papers.", icon: "file" },
      { key: "sharing", label: "Sharing", text: "Vehicles you already share stay shared. New invitations still appear.", icon: "users" },
    ],
  },
];

const allFeatures = groups.flatMap((group) => group.features.map((feature) => feature.key));
const essentials: Feature[] = ["reminders", "renewals", "maintenance", "documents"];
const withOnly = (on: Feature[]) => Object.fromEntries(allFeatures.map((key) => [key, on.includes(key)])) as Partial<Preferences>;

type Props = { prefs: Preferences; onChange: (changes: Partial<Preferences>) => void };

// Switch whole parts of the app on or off.
export default function FeatureSettings({ prefs, onChange }: Props) {
  return (
    <SettingsSection title="Features" text="Turn off anything you don't use. Nothing is deleted, so you can turn it back on any time."
      action={(
        <div className="settings-presets">
          <button type="button" className="btn btn-sm" onClick={() => onChange(withOnly(essentials))}>Just the essentials</button>
          <button type="button" className="btn btn-sm" onClick={() => onChange(withOnly(allFeatures))}>Everything on</button>
        </div>
      )}>
      {groups.map((group) => (
        <div key={group.title} className="setting-list" role="group" aria-label={group.title}>
          <h3>{group.title}</h3>
          {group.features.map(({ key, ...feature }) => (
            <Toggle key={key} {...feature} checked={prefs[key]} onChange={(on) => onChange({ [key]: on })} />
          ))}
        </div>
      ))}
    </SettingsSection>
  );
}
