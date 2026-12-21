import { errorMessage, useBackend } from "../../data/backend";
import { resetDemo } from "../../data/demoBackend";
import type { Theme } from "../../data/types";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import type { AccountState } from "./useAccount";
import "./account.css";

const themes: { id: Theme; label: string; text: string }[] = [
  { id: "dark", label: "Dark", text: "Easy on the eyes, great at night." },
  { id: "bright", label: "Light", text: "Crisp and bright for daytime." },
];

// Appearance, keyboard shortcuts and (in the demo) a reset.
export default function SettingsPage({ account }: { account: AccountState }) {
  const backend = useBackend();
  const ui = useUi();

  async function changeTheme(theme: Theme) {
    try {
      await account.setTheme(theme);
    } catch (err) {
      ui.toast(errorMessage(err, "Your appearance couldn't be saved."), "bad");
    }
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
        </div>
      </header>

      <section className="card card-pad settings-section animate-in">
        <h2>Appearance</h2>
        <div className="theme-options" role="radiogroup" aria-label="Appearance">
          {themes.map((theme) => (
            <button key={theme.id} type="button" role="radio" aria-checked={account.theme === theme.id}
              className={`theme-option theme-preview-${theme.id}`} onClick={() => void changeTheme(theme.id)}>
              <span className="theme-swatch" aria-hidden="true"><span /><span /><span /></span>
              <strong>{theme.label}</strong>
              <small className="muted">{theme.text}</small>
              {account.theme === theme.id && <span className="theme-check"><Icon name="check" size={14} /></span>}
            </button>
          ))}
        </div>
      </section>

      <section className="card card-pad settings-section animate-in">
        <h2>Keyboard shortcuts</h2>
        <dl className="shortcuts">
          <div><dt><kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd></dt><dd>Quick search: jump to a vehicle, page or action</dd></div>
          <div><dt><kbd>N</kbd></dt><dd>Add a vehicle</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Close a dialog or menu</dd></div>
        </dl>
      </section>

      {backend.kind === "demo" && (
        <section className="card card-pad settings-section animate-in">
          <h2>Demo garage</h2>
          <p className="muted">The demo keeps everything in this browser. Reset it to start again with the sample vehicles.</p>
          <div className="form-actions">
            <button type="button" className="btn btn-danger" onClick={() => void reset()}><Icon name="history" /> Reset demo</button>
          </div>
        </section>
      )}
    </div>
  );
}
