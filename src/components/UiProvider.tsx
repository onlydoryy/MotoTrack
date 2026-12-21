import { useCallback, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Icon from "./Icon";
import Modal from "./Modal";
import { UiContext } from "./ui";
import type { ConfirmOptions, PromptOptions, ToastTone } from "./ui";

type Toast = { id: number; message: string; tone: ToastTone };
type PendingConfirm = ConfirmOptions & { resolve: (ok: boolean) => void };
type PendingPrompt = PromptOptions & { resolve: (value: string | null) => void };

const toastIcon = { good: "check", bad: "alert", info: "info" } as const;

// Provides toasts and in-app confirm/prompt dialogs to the whole app (see useUi).
export default function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [promptState, setPromptState] = useState<PendingPrompt | null>(null);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);

  const toast = useCallback((message: string, tone: ToastTone = "good") => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-3), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), tone === "bad" ? 6000 : 3500);
  }, [dismiss]);

  const confirm = useCallback((options: ConfirmOptions) =>
    new Promise<boolean>((resolve) => setConfirmState({ ...options, resolve })), []);

  const prompt = useCallback((options: PromptOptions) =>
    new Promise<string | null>((resolve) => setPromptState({ ...options, resolve })), []);

  const value = useMemo(() => ({ toast, confirm, prompt }), [toast, confirm, prompt]);

  return (
    <UiContext.Provider value={value}>
      {children}

      <div className="toasts" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => (
          <div key={item.id} className={`toast tone-${item.tone}`} role={item.tone === "bad" ? "alert" : "status"}>
            <Icon name={toastIcon[item.tone]} />
            <span>{item.message}</span>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Dismiss" onClick={() => dismiss(item.id)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>

      {confirmState && (
        <Modal
          size="sm"
          title={confirmState.title}
          onClose={() => { confirmState.resolve(false); setConfirmState(null); }}
        >
          {confirmState.message && <p className="dialog-message">{confirmState.message}</p>}
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => { confirmState.resolve(false); setConfirmState(null); }}>
              {confirmState.cancelLabel ?? "Cancel"}
            </button>
            <button
              type="button"
              data-autofocus
              className={`btn ${confirmState.danger ? "btn-danger" : "btn-primary"}`}
              onClick={() => { confirmState.resolve(true); setConfirmState(null); }}
            >
              {confirmState.confirmLabel ?? "Confirm"}
            </button>
          </div>
        </Modal>
      )}

      {promptState && <PromptDialog state={promptState} onDone={(result) => { promptState.resolve(result); setPromptState(null); }} />}
    </UiContext.Provider>
  );
}

// A small form dialog that asks for one line of text, with optional validation.
function PromptDialog({ state, onDone }: { state: PendingPrompt; onDone: (value: string | null) => void }) {
  const [value, setValue] = useState(state.initialValue ?? "");
  const [error, setError] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = value.trim();
    const problem = !trimmed ? "Please enter a value." : state.validate?.(trimmed) ?? "";
    if (problem) { setError(problem); return; }
    onDone(trimmed);
  }

  return (
    <Modal size="sm" title={state.title} description={state.message} onClose={() => onDone(null)}>
      <form className="dialog-form" onSubmit={submit} noValidate>
        <label className="field">
          <span>{state.label}</span>
          <input
            data-autofocus
            value={value}
            maxLength={state.maxLength}
            placeholder={state.placeholder}
            onChange={(event) => { setValue(event.target.value); setError(""); }}
            aria-invalid={Boolean(error)}
          />
          {error && <small className="field-error">{error}</small>}
        </label>
        <div className="form-actions">
          <button type="button" className="btn" onClick={() => onDone(null)}>Cancel</button>
          <button type="submit" className="btn btn-primary">{state.confirmLabel ?? "Save"}</button>
        </div>
      </form>
    </Modal>
  );
}
