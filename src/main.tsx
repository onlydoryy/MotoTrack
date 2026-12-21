// Entry point: global styles, app-wide UI services and the sign-in gate.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import UiProvider from "./components/UiProvider";
import AuthGate from "./app/AuthGate";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <UiProvider>
      <AuthGate />
    </UiProvider>
  </StrictMode>,
);
