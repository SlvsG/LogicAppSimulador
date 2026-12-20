import questions from './questions.json';
import { esc, ICON, type Api, type SheetOpts } from './common';
import { mountConjuntos } from './conjuntos';
import { mountProp } from './proposicional';
import { mountBool } from './booleana';
import { mountRel } from './relacion';

const glass = document.getElementById('sim-glass') as HTMLElement | null;
const scaler = document.getElementById('sim-scale') as HTMLElement | null;
const view0 = document.getElementById('sim-view') as HTMLElement | null;
const layer = document.getElementById('sim-layer') as HTMLElement | null;

if (glass && scaler && view0 && layer) {
  let view: HTMLElement = view0;
  const fit = () => (scaler.style.transform = `scale(${glass.clientWidth / 390})`);
  new ResizeObserver(fit).observe(glass);
  fit();

  /* ---------- API compartida: hojas, alertas y menús ---------- */
  const api: Api = {
    home: () => go('home'),
    sheet(o: SheetOpts) {
      const el = document.createElement('div'); el.className = 'a-sheet';
      el.innerHTML = `<div class="sh-bar"><span class="sh-l"></span><b class="sh-t"></b><span class="sh-r"></span></div><div class="sh-body"></div>`;
      const $l = el.querySelector<HTMLElement>('.sh-l')!, $r = el.querySelector<HTMLElement>('.sh-r')!, $t = el.querySelector<HTMLElement>('.sh-t')!, $b = el.querySelector<HTMLElement>('.sh-body')!;
      $t.textContent = o.title;
      if (o.left) { const b = document.createElement('button'); b.textContent = o.left.label; b.onclick = o.left.onTap; $l.appendChild(b); }
      (o.right || []).forEach((r) => { const b = document.createElement('button'); b.textContent = r.label; b.onclick = r.onTap; $r.appendChild(b); });
      if (typeof o.body === 'string') $b.innerHTML = o.body; else $b.appendChild(o.body);
      const dim = document.createElement('div'); dim.className = 'a-dim'; layer.appendChild(dim); layer.appendChild(el);
      requestAnimationFrame(() => el.classList.add('open'));
      return { close: () => { dim.remove(); el.remove(); }, setTitle: (t: string) => ($t.textContent = t), body: $b };
    },
    alert(title: string, message: string) {
      layer.querySelector('.a-alert-wrap')?.remove();
      const w = document.createElement('div'); w.className = 'a-alert-wrap';
      w.innerHTML = `<div class="a-alert" role="alertdialog" aria-modal="true"><div class="al-b"><h4>${esc(title)}</h4><p>${esc(message)}</p></div><button class="al-ok">OK</button></div>`;
      layer.appendChild(w);
      const ok = w.querySelector<HTMLElement>('.al-ok')!; ok.focus({ preventScroll: true });
      ok.onclick = () => { w.remove(); (view.querySelector('input[data-fid]') as HTMLElement | null)?.focus({ preventScroll: true }); };
    },
    menu(items) {
      layer.querySelector('.a-menu-wrap')?.remove();
      const w = document.createElement('div'); w.className = 'a-menu-wrap';
      w.innerHTML = `<div class="a-ctx" role="menu">${items.map((it, i) => `<button role="menuitem" data-i="${i}" class="${it.destructive ? 'dst' : ''}"><span>${esc(it.label)}</span><i>${it.icon || ''}</i></button>`).join('')}</div>`;
      layer.appendChild(w);
      w.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); w.remove(); if (b) items[Number(b.dataset.i)].onTap(); });
    },
  };

  /* ---------- Menú principal (ContentView) ---------- */
  let timer = 0; let pieces: { x: number; y: number; ang: number; speed: number; dx: number; dy: number }[] = [];
  let puntaje = 0, preguntaActual: any = null, mostrarJuego = false;
  let anim = 0, last = 0;
  const W = 390, H = 850;
  function setupPieces() {
    if (pieces.length) return;
    for (let i = 0; i < 8; i++) {
      let dx = Math.random() * 2 - 1, dy = Math.random() * 2 - 1; const m = Math.hypot(dx, dy) || 1;
      pieces.push({ x: 50 + Math.random() * (W - 100), y: 50 + Math.random() * (H - 100), ang: 0, speed: 0.5 + Math.random() * 1.5, dx: dx / m, dy: dy / m });
    }
  }
  function stepPieces(t: number) {
    anim = requestAnimationFrame(stepPieces);
    if (!view.querySelector('.home-pieces')) return;
    if (t - last < 20) return; last = t;
    pieces.forEach((p, i) => {
      p.x += p.speed * p.dx; p.y += p.speed * p.dy;
      if (p.x < 30 || p.x > W - 30) p.dx *= -1; if (p.y < 30 || p.y > H - 30) p.dy *= -1;
      p.ang += p.speed; if (p.ang > 360) p.ang -= 360;
      const el = view.querySelector<HTMLElement>(`.mp[data-i="${i}"]`);
      if (el) el.style.transform = `translate(${p.x - 20}px, ${p.y - 20}px) rotate(${p.ang}deg)`;
    });
  }
  function viewHome() {
    view.className = 'sim-view is-home';
    setupPieces();
    view.innerHTML = `<div class="home-bg"></div>
      <div class="home-pieces" aria-hidden="true">${pieces.map((_, i) => `<img class="mp" data-i="${i}" src="/img/pieza.webp" alt="" width="40" height="40">`).join('')}</div>
      <div class="home-main">
        <div class="home-top"><button class="home-q" data-a="inst" aria-label="Instructivo">${ICON.question}</button></div>
        <div class="home-gap"></div>
        <h1 class="home-title">LogicApp</h1>
        <div class="home-grid">
          ${[['conjuntos', ICON.stack, 'Lógica de Conjuntos', '#007AFF'], ['proposicional', ICON.fn, 'Lógica Proposicional', '#34C759'], ['booleana', ICON.chart, 'Lógica Booleana', '#FF9500'], ['relacion', ICON.merge, 'Relación', '#FF3B30']]
            .map(([k, ic, t, c], i) => `<button class="mcard" style="--c:${c};animation-delay:${i * 0.15}s" data-go="${k}"><span class="mi">${ic}</span><span class="mt">${t}</span></button>`).join('')}
        </div>
        <div class="home-gap"></div>
        <button class="home-tec" data-a="info" aria-label="Información del alumno"><img src="/img/tec.png" alt="" width="60" height="60"></button>
      </div>`;
    view.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go!)));
    view.querySelector('[data-a="inst"]')!.addEventListener('click', () => overlay('inst'));
    view.querySelector('[data-a="info"]')!.addEventListener('click', () => overlay('info'));
    pieces.forEach((p, i) => { const el = view.querySelector<HTMLElement>(`.mp[data-i="${i}"]`); if (el) el.style.transform = `translate(${p.x - 20}px, ${p.y - 20}px) rotate(${p.ang}deg)`; });
    if (mostrarJuego) overlay('game');
  }

  /* ---------- Capas del menú: instructivo, información, juego ---------- */
  function overlay(kind: 'inst' | 'info' | 'game') {
    layer!.querySelector('.home-ov')?.remove();
    const o = document.createElement('div'); o.className = 'home-ov ' + kind; layer!.appendChild(o); scaler!.dataset.overlay = 'dark';
    const close = () => { o.remove(); delete scaler!.dataset.overlay; if (kind === 'game') { mostrarJuego = false; sel = null; mostrar = false; } };
    let sel: number | null = null, mostrar = false;
    const X = `<button class="ov-x" aria-label="Cerrar">${ICON.xmark}</button>`;
    if (kind === 'info') {
      o.innerHTML = `<div class="ov-dim" data-c></div><div class="ov-panel narrow"><div class="ov-xr">${X}</div><div class="ov-in"><h2>Información del Alumno</h2>
        ${[['Nombre:', 'Carlos Angel Selvas Gomez'], ['Número de control:', '19270181'], ['Carrera:', 'Ingeniería en sistemas computacionales'], ['Asesor:', 'Roberto Cruz Gordillo']].map(([a, b]) => `<div class="ov-r"><b>${a}</b><span>${b}</span></div>`).join('')}</div></div>`;
    } else if (kind === 'inst') {
      const sec = (t: string, ls: [string, boolean?][]) => `<div class="ov-sec"><h2>${t}</h2><h4>Cómo usar:</h4>${ls.map(([l, h]) => (h ? `<h4>${esc(l)}</h4>` : `<p>${esc(l)}</p>`)).join('')}</div>`;
      o.innerHTML = `<div class="ov-dim" data-c></div><div class="ov-panel tall"><div class="ov-scroll"><div class="ov-xr">${X}</div>
        ${sec('Lógica de Conjuntos', [['• Ingresa elementos separados por comas (ej: 1, 2, 3)'], ['• Selecciona una operación del menú'], ['• Ejemplos válidos:', true], [' - Unión: 1, 2, 3 ∪ 2, 3, 4 = {1, 2, 3, 4}'], [' - Intersección: 1, 2 ∩ 2, 3 = {2}']])}
        ${sec('Lógica Proposicional', [['• Usa conectores lógicos: ∧ (y), ∨ (o), → (implica), ¬ (no)'], ['• Variables proposicionales: P, Q, R, etc.'], ['• Ejemplos válidos:', true], [' - P ∧ Q → R'], [' - ¬(P ∨ Q) ↔ (¬P ∧ ¬Q)'], [' - (P → Q) ∧ (Q → R) → (P → R)']])}
        ${sec('Lógica Booleana', [['• Usa operadores booleanos: & (AND), | (OR), ^ (XOR), ~ (NOT)'], ['• Variables booleanas: A, B, C, etc. o 1/0 para verdadero/falso'], ['• Ejemplos válidos:', true], [' - A & B | C'], [' - ~(A | B) ↔ (~A & ~B) (Ley de De Morgan)'], [' - (A & B) ^ (A | C)'], ['• Las tablas de verdad muestran 1 (verdadero) y 0 (falso)'], ['• Puedes evaluar propiedades como identidad, dominación, etc.']])}
        ${sec('Modo Juego', [['• Agita tu dispositivo para activar el modo juego'], ['• Responde preguntas aleatorias sobre lógica'], ['• Cada respuesta correcta suma 10 puntos'], ['• Si respondes mal, se mostrará la respuesta correcta']])}
      </div></div>`;
    } else {
      const paint = () => {
        const q = preguntaActual;
        o.innerHTML = `<div class="g-wrap"><div class="ov-xr">${X}</div>${q ? `<div class="g-card"><h4>Pregunta sobre ${esc(q.t)}</h4><h3>${esc(q.q)}</h3>
          ${q.o.map((t: string, i: number) => {
            const c = mostrar ? (i === q.c ? 'green' : sel === i ? 'red' : '') : '';
            return `<button class="g-o ${sel === i ? 'sel' : ''} ${c}" data-i="${i}" ${mostrar ? 'disabled' : ''}><span>${esc(t)}</span>${mostrar && i === q.c ? `<i class="gi green">${ICON.check}</i>` : mostrar && sel === i && i !== q.c ? `<i class="gi red">${ICON.xmark}</i>` : ''}</button>`;
          }).join('')}
          ${mostrar ? '<button class="g-next">Siguiente Pregunta</button>' : ''}<h4 class="g-score">Puntaje: ${puntaje}</h4></div>` : ''}</div>`;
        o.querySelector('.ov-x')!.addEventListener('click', close);
        o.querySelectorAll<HTMLElement>('.g-o').forEach((b) => b.addEventListener('click', () => { sel = Number(b.dataset.i); mostrar = true; if (sel === q.c) puntaje += 10; paint(); }));
        o.querySelector('.g-next')?.addEventListener('click', () => { preguntaActual = (questions as any[])[Math.floor(Math.random() * questions.length)]; sel = null; mostrar = false; paint(); });
      };
      paint(); return;
    }
    o.querySelectorAll('[data-c], .ov-x').forEach((e) => e.addEventListener('click', close));
  }
  function shake() {
    document.getElementById('sim')?.classList.remove('shaking'); void document.getElementById('sim')?.offsetWidth; document.getElementById('sim')?.classList.add('shaking');
    setTimeout(() => {
      mostrarJuego = true; if (!preguntaActual) preguntaActual = (questions as any[])[Math.floor(Math.random() * questions.length)];
      if (current !== 'home') go('home'); else overlay('game');
    }, 600);
  }

  /* ---------- Navegación ---------- */
  let current = 'home';
  function go(name: string) {
    current = name; layer!.querySelectorAll('.a-sheet,.a-dim,.a-alert-wrap,.a-menu-wrap,.home-ov').forEach((e) => e.remove());
    const fresh = view.cloneNode(false) as HTMLElement; view.replaceWith(fresh); view = fresh; // elimina oyentes de la pantalla anterior
    view.id = 'sim-view'; view.scrollTop = 0;
    view.className = 'sim-view' + (name === 'home' ? ' is-home' : ' light');
    view.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-act="home"]')) go('home'); });
    const m: Record<string, (v: HTMLElement, a: Api) => void> = { conjuntos: mountConjuntos, proposicional: mountProp, booleana: mountBool, relacion: mountRel };
    if (name === 'home') viewHome(); else m[name](view, api);
    document.querySelectorAll<HTMLElement>('[data-sim-go]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.simGo === name)));
    scaler!.dataset.screen = name === 'home' ? 'home' : name === 'relacion' ? 'grouped' : 'light'; delete scaler!.dataset.overlay;
  }
  document.querySelectorAll<HTMLElement>('[data-sim-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.simGo!)));
  document.querySelector('[data-sim-shake]')?.addEventListener('click', shake);
  document.querySelector('[data-sim-help]')?.addEventListener('click', () => { if (current !== 'home') go('home'); overlay('inst'); });
  anim = requestAnimationFrame(stepPieces);
  go('home');
}
