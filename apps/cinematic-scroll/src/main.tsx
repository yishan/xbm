import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist";
import "./index.css";
import App from "./App";

const root = document.getElementById("root") ?? document.body.appendChild(document.createElement("div"));

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
