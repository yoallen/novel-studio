// Where the window starts: loads the fonts and styles, reads Mosaic & Ink's Sounding Board switch, then draws App.
import { createRoot } from 'react-dom/client';
import '@fontsource/literata/400.css';
import '@fontsource/literata/400-italic.css';
import '@fontsource/literata/600.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/libre-caslon-text/400.css';
import '@fontsource/libre-caslon-text/400-italic.css';
import '@fontsource/libre-caslon-text/700.css';
import '@fontsource/libre-caslon-display/400.css';
import '@fontsource/just-another-hand/400.css';
import './theme.css';
import { BRAND } from '../brand';
import { SOUNDING_BOARD_SWITCH, setSoundingBoard } from '../edition';
import { api } from './api';
import { applyBinding, readBinding } from './bindings';

document.title = BRAND.name;

try {
  const t = localStorage.getItem('novel-studio-theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch { /* per-viewer convenience only */ }
applyBinding(readBinding());

// Mosaic & Ink reads its Sounding Board switch before any screen loads, so every screen, the guide and
// the field teaching are read for it. Turning the switch reloads the window.
async function start() {
  if (SOUNDING_BOARD_SWITCH && api.hasToken()) {
    try { setSoundingBoard((await api.get('/api/sounding-board')).on === true); } catch { /* stays off */ }
  }
  const { App } = await import('./App');
  createRoot(document.getElementById('root')!).render(<App />);
}
void start();
