// Bindings: the color of the book cloth around the page. A binding changes only the cloth (the frame, Views and
// the Story Strip); headings, ink and every status color keep their meaning. It belongs to this computer.

export type BindingKey = 'amethyst' | 'emerald' | 'sapphire' | 'ruby' | 'midnight';
export const BINDINGS: { key: BindingKey; name: string; line: string; cloth: string }[] = [
  { key: 'amethyst', name: 'Amethyst', line: 'the original purple cloth', cloth: '#522876' },
  { key: 'emerald', name: 'Emerald', line: 'a deep green', cloth: '#1d5a43' },
  { key: 'sapphire', name: 'Sapphire', line: 'a deep blue', cloth: '#1e4479' },
  { key: 'ruby', name: 'Ruby', line: 'a deep red', cloth: '#8a1240' },
  { key: 'midnight', name: 'Midnight', line: 'a blue so dark it is nearly black, quiet at night', cloth: '#22263f' },
];
const STORE = 'novel-studio-binding';

export function readBinding(): BindingKey {
  try { const b = localStorage.getItem(STORE); if (BINDINGS.some((x) => x.key === b)) return b as BindingKey; } catch { /* per-computer convenience */ }
  return 'amethyst';
}
export function applyBinding(b: BindingKey) {
  if (b === 'amethyst') delete document.documentElement.dataset.binding; else document.documentElement.dataset.binding = b;
}
export function setBinding(b: BindingKey) {
  try { if (b === 'amethyst') localStorage.removeItem(STORE); else localStorage.setItem(STORE, b); } catch { /* per-computer convenience */ }
  applyBinding(b);
}
