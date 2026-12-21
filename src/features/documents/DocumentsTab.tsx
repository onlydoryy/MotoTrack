import { useState } from "react";
import type { ChangeEvent, CSSProperties, DragEvent } from "react";
import type { DocumentFolder, Vehicle, VehicleDocument } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { errorMessage, useBackend } from "../../data/backend";
import { checkFile } from "../../lib/images";
import { formatDate, plural, todayIso } from "../../lib/format";
import Icon from "../../components/Icon";
import EmptyState from "../../components/EmptyState";
import { useUi } from "../../components/ui";
import "./documents.css";

const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const maxBytes = 10 * 1024 * 1024;

// A folder id of null means "Unfiled", which also catches documents whose folder was removed.
function folderOf(doc: VehicleDocument, folders: DocumentFolder[]) {
  return doc.folderId && folders.some((folder) => folder.id === doc.folderId) ? doc.folderId : null;
}

function fileIcon(name: string) {
  return /\.pdf$/i.test(name) ? "PDF" : /\.(jpe?g|png|webp)$/i.test(name) ? "IMG" : "DOC";
}

// Paperwork for one vehicle, organised in folders. Files can be dropped straight onto the page.
export default function DocumentsTab({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const backend = useBackend();
  const ui = useUi();
  const [folderId, setFolderId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const folders = vehicle.documentFolders;
  const current = folderId && folders.some((folder) => folder.id === folderId) ? folderId : null;
  const visible = vehicle.documents.filter((doc) => folderOf(doc, folders) === current);
  const countIn = (id: string | null) => vehicle.documents.filter((doc) => folderOf(doc, folders) === id).length;

  async function addFiles(files: File[]) {
    if (!files.length) return;
    const problem = files.map((file) => checkFile(file, allowedTypes, maxBytes, "a PDF, JPG, PNG or WebP")).find(Boolean);
    if (problem) { ui.toast(problem, "bad"); return; }
    const added: VehicleDocument[] = files.map((file) => ({
      id: crypto.randomUUID(), name: file.name, dateAdded: todayIso(), folderId: current, file,
    }));
    if (await garage.save({ ...vehicle, documents: [...added, ...vehicle.documents] })) {
      ui.toast(`${plural(files.length, "document")} uploaded.`);
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    void addFiles(files);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  }

  const validName = (except?: string) => (name: string) => {
    if (name.length > 70) return "Keep folder names to 70 characters or fewer.";
    if (folders.some((folder) => folder.id !== except && folder.name.toLowerCase() === name.toLowerCase())) return "There's already a folder with that name.";
    return "";
  };

  async function createFolder() {
    const name = await ui.prompt({
      title: "New folder", label: "Folder name", confirmLabel: "Create folder", maxLength: 70,
      placeholder: vehicle.type === "Motorcycle" ? "e.g. Insurance" : "e.g. NCT reports", validate: validName(),
    });
    if (!name) return;
    const folder = { id: crypto.randomUUID(), name };
    if (await garage.save({ ...vehicle, documentFolders: [...folders, folder] })) setFolderId(folder.id);
  }

  async function renameFolder(folder: DocumentFolder) {
    const name = await ui.prompt({
      title: "Rename folder", label: "Folder name", initialValue: folder.name, confirmLabel: "Rename", maxLength: 70, validate: validName(folder.id),
    });
    if (!name || name === folder.name) return;
    void garage.save({ ...vehicle, documentFolders: folders.map((item) => item.id === folder.id ? { ...item, name } : item) });
  }

  async function deleteFolder(folder: DocumentFolder) {
    const count = countIn(folder.id);
    const ok = await ui.confirm({
      title: `Delete “${folder.name}”?`,
      message: count ? `Its ${plural(count, "document")} will move to Unfiled. No documents are deleted.` : "The folder is empty.",
      confirmLabel: "Delete folder", danger: true,
    });
    if (!ok) return;
    if (await garage.save({
      ...vehicle,
      documentFolders: folders.filter((item) => item.id !== folder.id),
      documents: vehicle.documents.map((doc) => doc.folderId === folder.id ? { ...doc, folderId: null } : doc),
    })) setFolderId(null);
  }

  function move(doc: VehicleDocument, target: string | null) {
    void garage.save({ ...vehicle, documents: vehicle.documents.map((item) => item.id === doc.id ? { ...item, folderId: target } : item) });
  }

  async function remove(doc: VehicleDocument) {
    const ok = await ui.confirm({ title: `Delete ${doc.name}?`, message: "The file will be deleted permanently.", confirmLabel: "Delete", danger: true });
    if (ok && await garage.save({ ...vehicle, documents: vehicle.documents.filter((item) => item.id !== doc.id) })) ui.toast("Document deleted.");
  }

  async function download(doc: VehicleDocument) {
    try {
      await backend.downloadDocument(doc);
    } catch (err) {
      ui.toast(errorMessage(err, "The file couldn't be downloaded."), "bad");
    }
  }

  const currentFolder = folders.find((folder) => folder.id === current);

  return (
    <div className={`documents ${dragging ? "is-dragging" : ""}`}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDragging(true); } }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
      onDrop={onDrop}>
      <aside className="folder-list card" aria-label="Folders">
        <button type="button" className="folder" aria-current={current === null ? "true" : undefined} onClick={() => setFolderId(null)}>
          <Icon name="file" /> <span>Unfiled</span> <small>{countIn(null)}</small>
        </button>
        {folders.map((folder) => (
          <button key={folder.id} type="button" className="folder" aria-current={current === folder.id ? "true" : undefined} onClick={() => setFolderId(folder.id)}>
            <Icon name="folder" /> <span>{folder.name}</span> <small>{countIn(folder.id)}</small>
          </button>
        ))}
        <button type="button" className="btn btn-ghost btn-sm folder-new" onClick={() => void createFolder()} disabled={garage.busy}>
          <Icon name="folderPlus" size={16} /> New folder
        </button>
      </aside>

      <section className="document-panel card card-pad">
        <header className="section-header">
          <div>
            <h2>{currentFolder?.name ?? "Unfiled"}</h2>
            <small className="muted">{plural(visible.length, "document")}</small>
          </div>
          <div className="section-actions">
            {currentFolder && (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void renameFolder(currentFolder)}><Icon name="pencil" size={15} /> Rename</button>
                <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={() => void deleteFolder(currentFolder)}><Icon name="trash" size={15} /> Delete</button>
              </>
            )}
            <label className="btn btn-primary btn-sm file-button">
              <Icon name="upload" size={16} /> Upload
              <input type="file" multiple accept={allowedTypes.join(",")} onChange={onPick} disabled={garage.busy} />
            </label>
          </div>
        </header>

        {visible.length ? (
          <ul className="document-list stagger">
            {visible.map((doc, index) => (
              <li key={doc.id} className="document-row" style={{ "--i": index } as CSSProperties}>
                <span className={`file-badge file-${fileIcon(doc.name).toLowerCase()}`}>{fileIcon(doc.name)}</span>
                <span className="document-name">
                  <strong title={doc.name}>{doc.name}</strong>
                  <small className="muted">Added {formatDate(doc.dateAdded)}{!doc.storagePath && !doc.file ? " · file not stored" : ""}</small>
                </span>
                <span className="document-actions">
                  {folders.length > 0 && (
                    <select className="input input-sm" value={folderOf(doc, folders) ?? ""} aria-label={`Move ${doc.name}`}
                      onChange={(event) => move(doc, event.target.value || null)}>
                      <option value="">Unfiled</option>
                      {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                    </select>
                  )}
                  {doc.storagePath && (
                    <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => void download(doc)} aria-label={`Download ${doc.name}`} title="Download">
                      <Icon name="download" size={16} />
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-icon btn-sm danger-text" onClick={() => void remove(doc)} aria-label={`Delete ${doc.name}`} title="Delete">
                    <Icon name="trash" size={16} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <label className="drop-zone file-button">
            <Icon name="upload" size={28} />
            <strong>Drop files here or click to upload</strong>
            <small className="muted">PDF, JPG, PNG or WebP · up to 10 MB each</small>
            <input type="file" multiple accept={allowedTypes.join(",")} onChange={onPick} disabled={garage.busy} />
          </label>
        )}
      </section>

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <Icon name="upload" size={32} />
          <strong>Drop to upload to {currentFolder?.name ?? "Unfiled"}</strong>
        </div>
      )}
      {!vehicle.documents.length && !folders.length && (
        <div className="documents-hint">
          <EmptyState compact icon="folder" title="Keep paperwork together"
            text="Store the logbook, NCT certificates, insurance and invoices here. Create folders to keep them tidy." />
        </div>
      )}
    </div>
  );
}
