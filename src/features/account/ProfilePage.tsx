import { useState } from "react";
import type { FormEvent } from "react";
import { errorMessage, useBackend } from "../../data/backend";
import Avatar from "../../components/Avatar";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import { checkFile } from "../../lib/images";
import { plural } from "../../lib/format";
import type { AccountState } from "./useAccount";
import "./account.css";

// Display name and profile picture.
export default function ProfilePage({ account, vehicleCount }: { account: AccountState; vehicleCount: number }) {
  const backend = useBackend();
  const ui = useUi();
  const [name, setName] = useState(account.displayName);
  const [busy, setBusy] = useState(false);

  async function saveName(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await account.setDisplayName(name.trim());
      setName(name.trim());
      ui.toast("Name saved.");
    } catch (err) {
      ui.toast(errorMessage(err, "Your name couldn't be saved."), "bad");
    } finally {
      setBusy(false);
    }
  }

  async function changePhoto(file: File | null) {
    if (file) {
      const problem = checkFile(file, ["image/jpeg", "image/png", "image/webp"], 2 * 1024 * 1024, "a JPG, PNG or WebP up to 2 MB");
      if (problem) { ui.toast(problem, "bad"); return; }
    }
    setBusy(true);
    try {
      await account.setAvatar(file);
      ui.toast(file ? "Profile picture updated." : "Profile picture removed.");
    } catch (err) {
      ui.toast(errorMessage(err, "Your picture couldn't be updated."), "bad");
    } finally {
      setBusy(false);
    }
  }

  const unchanged = name.trim() === account.displayName;

  return (
    <div className="page page-narrow account-page">
      <header className="page-header animate-in">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Profile</h1>
        </div>
      </header>

      <section className="card card-pad profile-card animate-in">
        <div className="profile-photo">
          <Avatar url={account.avatarUrl} initials={account.initials} size="xl" />
          <div>
            <h2>{account.label}</h2>
            <p className="muted">{backend.kind === "demo" ? "Demo account" : account.email} · {plural(vehicleCount, "vehicle")}</p>
            <div className="profile-photo-actions">
              <label className="btn btn-sm file-button">
                <Icon name="camera" size={15} /> {account.avatarUrl ? "Change picture" : "Add picture"}
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || account.avatarLoading}
                  onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void changePhoto(file); }} />
              </label>
              {account.avatarUrl && (
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void changePhoto(null)}>Remove</button>
              )}
            </div>
          </div>
        </div>

        <form className="profile-form" onSubmit={saveName}>
          <label className="field">
            <span>Display name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required autoComplete="nickname"
              placeholder="How you appear to people you share with" />
            <small>Shown to people you share vehicles with.</small>
          </label>
          {backend.kind === "cloud" && (
            <label className="field">
              <span>Email</span>
              <input value={account.email} readOnly />
            </label>
          )}
          <div className="form-actions">
            <button className="btn btn-primary" disabled={busy || !name.trim() || unchanged}>
              {busy ? <span className="spinner" /> : <Icon name="check" />} Save
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
