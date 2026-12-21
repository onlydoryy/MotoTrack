import { errorMessage, useBackend } from "../../data/backend";
import { resetDemo } from "../../data/demoBackend";
import { defaultPreferences, usePreferences } from "../../lib/preferences";
import type { Preferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import type { AccountState } from "../account/useAccount";
import AppearanceSettings from "./AppearanceSettings";
import FeatureSettings from "./FeatureSettings";
import ReminderSettings from "./ReminderSettings";
import UnitSettings from "./UnitSettings";
import { SettingsSection, Toggle } from "./controls";
import "./settings.css";

// Everything a person can switch on, off or adjust. Changes apply and save straight away.
export default function SettingsPage({ account }: { account: AccountState }) {
  const backend = useBackend();
  const ui = useUi();
  const prefs = usePreferences();

  // Runs a save and explains what happened if it fails (the change is undone).
  async function saving(work: Promise<void>) {
    try {
      await work;
      return true;
    } catch (err) {
      ui.toast(errorMessage(err, "Your settings couldn't be saved."), "bad");
      return false;
    }
  }
  const change = (changes: Partial<Preferences>) => void saving(account.updatePreferences(changes));

  async function restoreDefaults() {
    const ok = await ui.confirm({
      title: "Restore default settings?", message: "Every switch and choice on this page goes back to how it started. Your vehicles and records aren't affected.",
      confirmLabel: "Restore defaults",
    });
    if (ok && await saving(account.updatePreferences(defaultPreferences))) ui.toast("Default settings restored.");
  }

  async function reset() {
    const ok = await ui.confirm({
      title: "Reset the demo?", message: "Everything you've changed in the demo will be deleted and the sample garage restored.",
      confirmLabel: "Reset demo", danger: true,
    });
    if (!ok) return;
    await resetDemo();
    window.location.reload();
  }

  return (
    <div className="page page-narrow account-page">
      <header className="page-header animate-in">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Settings</h1>
          <p className="muted">{backend.kind === "demo" ? "Changes save automatically in this browser." : "Changes save automatically and follow you to your other devices."}</p>
        </div>
      </header>

      <FeatureSettings prefs={prefs} onChange={change} />
      <AppearanceSettings theme={account.theme} prefs={prefs} onChange={change} onTheme={(theme) => void saving(account.setTheme(theme))} />
      <ReminderSettings prefs={prefs} onChange={change} />
      <UnitSettings prefs={prefs} onChange={change} />

      <SettingsSection title="Keyboard shortcuts">
        <div className="setting-list">
          <Toggle label="Single-key shortcuts" text="Turn off if you press them by accident. Ctrl K always works." checked={prefs.shortcuts}
            onChange={(shortcuts) => change({ shortcuts })} />
        </div>
        <dl className="shortcuts">
          <div><dt><kbd>Ctrl</kbd> <kbd>K</kbd>{prefs.shortcuts && <> or <kbd>/</kbd></>}</dt><dd>Quick search: jump to a vehicle, page or action</dd></div>
          {prefs.shortcuts && <div><dt><kbd>N</kbd></dt><dd>Add a vehicle</dd></div>}
          <div><dt><kbd>Esc</kbd></dt><dd>Close a dialog or menu</dd></div>
        </dl>
      </SettingsSection>

      <SettingsSection title="Start again">
        <div className="settings-reset">
          <button type="button" className="btn" onClick={() => void restoreDefaults()}><Icon name="sliders" /> Restore default settings</button>
          {backend.kind === "demo" && (
            <button type="button" className="btn btn-danger" onClick={() => void reset()}><Icon name="history" /> Reset demo garage</button>
          )}
        </div>
      </SettingsSection>
    </div>
  );
}
