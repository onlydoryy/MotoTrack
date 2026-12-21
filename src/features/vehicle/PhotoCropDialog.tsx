import { useRef, useState } from "react";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import { cropImage, photoAspect } from "../../lib/images";

type Props = { source: string; onCancel: () => void; onConfirm: (dataUrl: string) => void };

// Lets someone frame a photo: drag to position, slider or mouse wheel to zoom.
export default function PhotoCropDialog({ source, onCancel, onConfirm }: Props) {
  const ui = useUi();
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

  const clamp = (value: number) => Math.max(0, Math.min(100, value));

  async function confirm() {
    setBusy(true);
    try {
      onConfirm(await cropImage(source, { zoom, x, y }));
    } catch {
      ui.toast("That photo couldn't be processed. Try another one.", "bad");
      setBusy(false);
    }
  }

  return (
    <Modal title="Frame your photo" eyebrow="Photo" description="Drag to reposition. Zoom in to fill the frame." onClose={onCancel} locked={busy}>
      <div
        ref={frame}
        className={`crop-frame ${dragging ? "is-dragging" : ""}`}
        style={{ aspectRatio: photoAspect }}
        onPointerDown={(event) => { setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={(event) => {
          if (!dragging) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          // Moving the photo right reveals more of its left side, so the position moves the other way.
          setX((current) => clamp(current - (event.movementX / bounds.width) * 100 / zoom));
          setY((current) => clamp(current - (event.movementY / bounds.height) * 100 / zoom));
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onWheel={(event) => setZoom((current) => Math.max(1, Math.min(3, current - event.deltaY * 0.0015)))}
      >
        <img src={source} alt="" draggable={false}
          style={{ objectPosition: `${x}% ${y}%`, transform: `scale(${zoom})`, transformOrigin: `${x}% ${y}%` }} />
        <span className="crop-grid" aria-hidden="true" />
        <span className="crop-hint" aria-hidden="true"><Icon name="move" size={14} /> Drag to move</span>
      </div>
      <label className="crop-zoom">
        <Icon name="image" size={14} />
        <input type="range" min="1" max="3" step="0.01" value={zoom} aria-label="Zoom"
          onChange={(event) => setZoom(Number(event.target.value))} />
        <Icon name="image" size={20} />
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={() => void confirm()} disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="check" />} Use photo
        </button>
      </div>
    </Modal>
  );
}
