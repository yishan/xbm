import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';

import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './index.css';

import App from './App';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Agent 风险地图: #root container not found in index.html');
}

createRoot(container).render(
  <StrictMode>
    <App />
    <Analytics />
  </StrictMode>,
);
