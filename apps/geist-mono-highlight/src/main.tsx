import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./index.css";
import App from "./App";

/* 自托管 COLRv1 字体：用 BASE_URL 拼路径，保证 dev (/geist-mono-highlight/)
   与生产 (https://li.yishan.app/geist-mono-highlight/) 都能正确解析。 */
const base = import.meta.env.BASE_URL;
const fontFaces = `
@font-face {
  font-family: "Geist Mono Highlight";
  src: url("${base}fonts/GeistMonoHighlight.woff2") format("woff2");
  font-display: swap;
}
@font-face {
  font-family: "Geist Mono Highlight Blend";
  src: url("${base}fonts/GeistMonoHighlight-Blend.woff2") format("woff2") tech(color-COLRv1),
       url("${base}fonts/GeistMonoHighlight.woff2") format("woff2");
  font-display: swap;
}
`;

if (!document.getElementById("gmh-font-faces")) {
  const style = document.createElement("style");
  style.id = "gmh-font-faces";
  style.textContent = fontFaces;
  document.head.appendChild(style);
}

const container = document.getElementById("root");

if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
      <Analytics />
    </StrictMode>,
  );
}
