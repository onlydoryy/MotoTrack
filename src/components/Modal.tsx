import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Icon from "./Icon";

type Props = {
  title: ReactNode;
  eyebrow?: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
  // Prevents closing (Escape or backdrop) while something is saving.
  locked?: boolean;
};

// An accessible dialog built on the native <dialog> element, which traps focus and handles Escape.
export default function Modal({ title, eyebrow, description, onClose, children, size = "md", locked = false }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  const isLocked = useRef(locked);

  useEffect(() => {
    close.current = onClose;
    isLocked.current = locked;
  });

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    element.showModal();
    document.body.classList.add("has-modal");
    // showModal() focuses the first button (often Close). Focus the element marked
    // data-autofocus instead, or the dialog itself so Enter can't close it by accident.
    (element.querySelector<HTMLElement>("[data-autofocus]") ?? element).focus();
    return () => {
      element.close();
      if (!document.querySelector("dialog[open]")) document.body.classList.remove("has-modal");
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={`modal modal-${size}`}
      tabIndex={-1}
      aria-labelledby="modal-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!isLocked.current) close.current();
      }}
      onMouseDown={(event) => {
        // A press on the dialog element itself (not its content) is a press on the backdrop.
        if (event.target === event.currentTarget && !isLocked.current) close.current();
      }}
    >
      <div className="modal-body">
        <header className="modal-header">
          <div>
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2 id="modal-title">{title}</h2>
            {description && <p className="muted">{description}</p>}
          </div>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => !locked && onClose()} aria-label="Close" disabled={locked}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
