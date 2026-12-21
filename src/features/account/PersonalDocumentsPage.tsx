import { useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { errorMessage, useBackend } from "../../data/backend";
import type { PersonalDocumentDraft } from "../../data/backend";
import type { PersonalDocument } from "../../data/types";
import { expiryStatus, relativeDays } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import { checkFile } from "../../lib/images";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";
import EmptyState from "../../components/EmptyState";
import Modal from "../../components/Modal";
import StatusChip from "../../components/StatusChip";
import { useUi } from "../../components/ui";
import "./account.css";

const categories: { name: string; icon: IconName }[] = [
  { name: "Driving licence", icon: "user" },
  { name: "Insurance policy", icon: "shield" },
  { name: "Breakdown cover", icon: "wrench" },
  { name: "Other", icon: "file" },
];
const iconFor = (category: string) => categories.find((item) => item.name === category)?.icon ?? "file";
const emptyDraft: PersonalDocumentDraft = { id: "", category: "Driving licence", title: "", details: "", expiry: "", file: null };

// Licence, insurance and other paperwork that belongs to the person rather than a vehicle.
export default function PersonalDocumentsPage() {
  const backend = useBackend();
  const ui = useUi();
  const [rows, setRows] = useState<PersonalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<(PersonalDocumentDraft & { filename?: string | null }) | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    backend.listPersonalDocuments()
      .then((list) => { if (active) setRows(list); })
      .catch((err) => { if (active) ui.toast(errorMessage(err, "Your documents couldn't be loaded."), "bad"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [backend, ui]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || !draft.title.trim()) return;
    if (draft.file) {
      const problem = checkFile(draft.file, ["application/pdf", "image/jpeg", "image/png"], 2 * 1024 * 1024, "a PDF, JPG or PNG up to 2 MB");
      if (problem) { ui.toast(problem, "bad"); return; }
    }
    setBusy(true);
    try {
      const saved = await backend.savePersonalDocument(draft);
      setRows((current) => draft.id ? current.map((row) => row.id === saved.id ? saved : row) : [saved, ...current]);
      setDraft(null);
      ui.toast("Document saved.");
    } catch (err) {
      ui.toast(errorMessage(err, "The document couldn't be saved."), "bad");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: PersonalDocument) {
    const ok = await ui.confirm({ title: `Delete “${row.title}”?`, message: "The document and its attachment will be deleted.", confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      await backend.deletePersonalDocument(row);
      setRows((current) => current.filter((item) => item.id !== row.id));
      ui.toast("Document deleted.");
    } catch (err) {
      ui.toast(errorMessage(err), "bad");
    }
  }

  async function download(row: PersonalDocument) {
    try {
      await backend.downloadPersonalDocument(row);
    } catch (err) {
      ui.toast(errorMessage(err, "The attachment couldn't be downloaded."), "bad");
    }
  }

  return (
    <div className="page page-narrow account-page">
      <header className="page-header animate-in">
        <div>
          <span className="eyebrow">Account</span>
          <h1>My documents</h1>
          <p className="muted">Your licence, insurance and other personal paperwork, with expiry reminders.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDraft(emptyDraft)} disabled={loading}>
          <Icon name="plus" /> Add document
        </button>
      </header>

      {loading ? (
        <div className="personal-list">{[0, 1].map((index) => <div key={index} className="skeleton" style={{ height: 92 }} />)}</div>
      ) : rows.length ? (
        <div className="personal-list stagger">
          {rows.map((row, index) => {
            const status = expiryStatus(row.expiry ?? "");
            return (
              <article key={row.id} className="personal-doc card" style={{ "--i": index } as CSSProperties}>
                <span className="personal-doc-icon"><Icon name={iconFor(row.category)} /></span>
                <div className="personal-doc-body">
                  <strong>{row.title}</strong>
                  <small className="muted">{row.category}</small>
                  {row.details && <p className="pre-wrap">{row.details}</p>}
                </div>
                <div className="personal-doc-side">
                  {row.expiry && (
                    <>
                      <StatusChip tone={status.tone}>{status.label}</StatusChip>
                      <small className="muted">{formatDate(row.expiry)}{status.daysLeft !== null ? ` · ${relativeDays(status.daysLeft)}` : ""}</small>
                    </>
                  )}
                  <div className="personal-doc-actions">
                    {row.filename && (
                      <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => void download(row)} title={`Download ${row.filename}`} aria-label={`Download ${row.filename}`}>
                        <Icon name="download" size={16} />
                      </button>
                    )}
                    <button type="button" className="btn btn-ghost btn-icon btn-sm" title="Edit" aria-label={`Edit ${row.title}`}
                      onClick={() => setDraft({ ...row, expiry: row.expiry ?? "", file: null })}>
                      <Icon name="pencil" size={16} />
                    </button>
                    <button type="button" className="btn btn-ghost btn-icon btn-sm danger-text" title="Delete" aria-label={`Delete ${row.title}`} onClick={() => void remove(row)}>
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="file" title="No personal documents yet" text="Add your driving licence and insurance so their renewal dates are always to hand."
          action={<button type="button" className="btn btn-primary" onClick={() => setDraft(emptyDraft)}><Icon name="plus" /> Add document</button>} />
      )}

      {draft && (
        <Modal size="md" title={draft.id ? "Edit document" : "Add document"} onClose={() => setDraft(null)} locked={busy}>
          <form onSubmit={save}>
            <fieldset disabled={busy} className="plain-fieldset">
              <div className="category-picker" role="radiogroup" aria-label="Type">
                {categories.map((category) => (
                  <button key={category.name} type="button" role="radio" aria-checked={draft.category === category.name}
                    onClick={() => setDraft({ ...draft, category: category.name })}>
                    <Icon name={category.icon} /> {category.name}
                  </button>
                ))}
              </div>
              <div className="form-grid form-section">
                <label className="field wide">
                  <span>Title</span>
                  <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required maxLength={120}
                    placeholder="e.g. Car insurance – AXA" data-autofocus />
                </label>
                <label className="field">
                  <span>Expiry date</span>
                  <input type="date" value={draft.expiry ?? ""} onChange={(event) => setDraft({ ...draft, expiry: event.target.value })} />
                </label>
                <label className="field">
                  <span>{draft.filename ? "Replace attachment" : "Attachment"}</span>
                  <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(event) => setDraft({ ...draft, file: event.target.files?.[0] ?? null })} />
                  <small>{draft.filename ? `Current: ${draft.filename}` : "PDF, JPG or PNG · up to 2 MB"}</small>
                </label>
                <label className="field wide">
                  <span>Details</span>
                  <textarea value={draft.details} onChange={(event) => setDraft({ ...draft, details: event.target.value })} maxLength={2000}
                    placeholder="Policy number, insurer phone number, licence categories…" />
                </label>
              </div>
              <div className="form-actions">
                <button type="button" className="btn" onClick={() => setDraft(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={!draft.title.trim()}>
                  {busy ? <span className="spinner" /> : <Icon name="check" />} Save document
                </button>
              </div>
            </fieldset>
          </form>
        </Modal>
      )}
    </div>
  );
}
