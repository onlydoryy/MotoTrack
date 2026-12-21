import { useState } from "react";
import type { CSSProperties } from "react";
import type { ServiceRecord } from "../../data/types";
import { formatCurrency, formatDate, formatMileage } from "../../lib/format";
import Icon from "../../components/Icon";
import { recordItems } from "../../data/types";

type Props = { record: ServiceRecord; onEdit: () => void; onDelete: () => void; style?: CSSProperties };

// A compact history entry that expands to show every job, notes and receipt photos.
export default function ServiceRecordCard({ record, onEdit, onDelete, style }: Props) {
  const [open, setOpen] = useState(false);
  const items = recordItems(record);
  const receipts = record.receipts ?? [];
  const repair = record.kind === "Repair";

  return (
    <article className={`record-card ${open ? "is-open" : ""} ${repair ? "is-repair" : ""}`} style={style}>
      <button type="button" className="record-summary" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="record-icon"><Icon name={repair ? "wrench" : "cog"} /></span>
        <span className="record-main">
          <strong>{repair ? items[0] : items.slice(0, 3).join(" · ")}{!repair && items.length > 3 ? ` +${items.length - 3}` : ""}</strong>
          <small className="muted">
            {formatDate(record.date)} · {formatMileage(record.mileage)}{record.garage ? ` · ${record.garage}` : ""}
          </small>
        </span>
        <span className="record-side">
          {record.cost > 0 && <strong>{formatCurrency(record.cost)}</strong>}
          {receipts.length > 0 && <span className="muted record-receipts"><Icon name="receipt" size={14} />{receipts.length}</span>}
        </span>
        <Icon name="chevronDown" className="record-chevron" />
      </button>

      {open && (
        <div className="record-details animate-in">
          <ul className="record-items">
            {items.map((item, index) => <li key={`${item}-${index}`}><Icon name="check" size={14} />{item}</li>)}
          </ul>
          {record.notes && <p className="record-notes pre-wrap">{record.notes}</p>}
          {receipts.length > 0 && (
            <div className="record-receipt-grid">
              {receipts.map((receipt) => (
                <a key={receipt.id} href={receipt.image} target="_blank" rel="noreferrer" className="receipt-thumb">
                  <img src={receipt.image} alt={receipt.name} loading="lazy" />
                </a>
              ))}
            </div>
          )}
          <div className="record-actions">
            <span className="chip">{repair ? "Repair" : "Service"}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}><Icon name="pencil" size={15} /> Edit</button>
            <button type="button" className="btn btn-ghost btn-sm danger-text" onClick={onDelete}><Icon name="trash" size={15} /> Delete</button>
          </div>
        </div>
      )}
    </article>
  );
}
