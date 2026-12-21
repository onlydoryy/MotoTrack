import { createContext, useContext } from "react";

export type ToastTone = "good" | "bad" | "info";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  // Styles the confirm button as destructive.
  danger?: boolean;
};

export type PromptOptions = {
  title: string;
  message?: string;
  label: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  maxLength?: number;
  // Returns an error message, or "" when the value is acceptable.
  validate?: (value: string) => string;
};

export type Ui = {
  toast: (message: string, tone?: ToastTone) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  prompt: (options: PromptOptions) => Promise<string | null>;
};

export const UiContext = createContext<Ui | null>(null);

// Access toasts and in-app dialogs from any component under <UiProvider>.
export function useUi() {
  const ui = useContext(UiContext);
  if (!ui) throw new Error("useUi must be used inside <UiProvider>.");
  return ui;
}
