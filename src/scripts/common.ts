// Utilidades compartidas del simulador (réplica web de LogicApp).
export const esc = (s: string) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

export const SYS = {
  blue: '#007AFF', green: '#34C759', orange: '#FF9500', purple: '#AF52DE',
  pink: '#FF2D55', yellow: '#FFCC00', red: '#FF3B30', teal: '#30B0C7', gray: '#8E8E93',
};

export interface SheetOpts {
  title: string;
  left?: { label: string; onTap: () => void };
  right?: { label: string; onTap: () => void }[];
  body: HTMLElement | string;
}
export interface Api {
  home(): void;
  sheet(o: SheetOpts): { close(): void; setTitle(t: string): void; body: HTMLElement };
  alert(title: string, message: string): void;
  menu(items: { label: string; icon?: string; destructive?: boolean; onTap: () => void }[]): void;
}

/** Iconos estilo SF Symbols (trazos simples). */
export const ICON: Record<string, string> = {
  clock: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  chevDown: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  fn: '<svg viewBox="0 0 24 24" width="1em" height="1em"><text x="12" y="17" text-anchor="middle" font-size="16" font-style="italic" font-weight="600" fill="currentColor" font-family="Georgia,serif">ƒ</text></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  plusCircle: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v10M7 12h10" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  minusCircle: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 12h10" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  zoomIn: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg>',
  zoomOut: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6"/></svg>',
  uturn: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5 12 9v2.5a3.5 3.5 0 1 1-1 2.5"/></svg>',
  undo: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11a8 8 0 1 1 2.3 5.7"/><path d="M4 5v6h6"/></svg>',
  del: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 5h11v14H9l-6-7z"/><path d="m12.5 9 5 6m0-6-5 6"/></svg>',
  stack: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><path d="M12 3 2 8l10 5 10-5z"/><path d="m2 12 10 5 10-5-2-1-8 4-8-4z" opacity=".85"/><path d="m2 16 10 5 10-5-2-1-8 4-8-4z" opacity=".7"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor"><rect x="3" y="12" width="4.5" height="9" rx="1"/><rect x="9.75" y="7" width="4.5" height="14" rx="1"/><rect x="16.5" y="3" width="4.5" height="18" rx="1"/></svg>',
  merge: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-8M5 4c0 6 7 5 7 9M19 4c0 6-7 5-7 9"/><path d="m9 17 3-4 3 4" /></svg>',
  xmark: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="m8 8 8 8m0-8-8 8" stroke="#000" stroke-opacity=".65" stroke-width="2.4" stroke-linecap="round"/></svg>',
  question: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="11" fill="currentColor"/><text x="12" y="17.5" text-anchor="middle" font-size="15" font-weight="800" fill="#000" fill-opacity=".7" font-family="system-ui">?</text></svg>',
  check: '<svg viewBox="0 0 24 24" width="1em" height="1em"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="m7 12.5 3.2 3.2L17 9" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/** Orden natural como ordenarElementosConjunto de la app. */
export function ordenar(items: Iterable<string>): string[] {
  return [...items].sort((a, b) => {
    const na = a.trim() !== '' ? Number(a) : NaN, nb = b.trim() !== '' ? Number(b) : NaN;
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
  });
}

/** Mantiene foco y cursor al volver a pintar. */
export function keepFocus(root: HTMLElement, fn: () => void) {
  const a = document.activeElement as HTMLInputElement | null;
  const id = a && root.contains(a) ? a.getAttribute('data-fid') : null;
  const s = a?.selectionStart ?? null, e = a?.selectionEnd ?? null;
  const sc = root.scrollTop;
  fn();
  root.scrollTop = sc;
  if (id) {
    const n = root.querySelector<HTMLInputElement>(`[data-fid="${id}"]`);
    if (n) { n.focus({ preventScroll: true }); if (s != null && e != null) try { n.setSelectionRange(s, e); } catch { /* */ } }
  }
}
