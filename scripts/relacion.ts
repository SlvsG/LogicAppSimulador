import { esc, ICON, SYS, type Api } from './common';
import { primos, cubrir, GRAY } from './booleana';

/* ===== Modelo (port de relacion.swift) ===== */
type CType = 'input' | 'output' | 'and' | 'or' | 'not';
type Comp = { id: number; type: CType; name: string; x: number; y: number; conn: number[]; value: boolean };
let UID = 1;
const mk = (type: CType, name: string, x: number, y: number, value = false): Comp => ({ id: UID++, type, name, x, y, conn: [], value });

function evalComps(cs: Comp[]): boolean {
  cs.forEach((c) => { if (c.type !== 'input') c.value = false; });
  const order: number[] = [], seen = new Set<number>();
  const visit = (id: number) => { if (seen.has(id)) return; seen.add(id); const c = cs.find((x) => x.id === id); if (c) c.conn.forEach(visit); order.push(id); };
  cs.forEach((c) => visit(c.id));
  let out = false;
  for (const id of order) {
    const c = cs.find((x) => x.id === id); if (!c) continue;
    const ins = c.conn.map((i) => cs.find((x) => x.id === i)?.value).filter((v) => v !== undefined) as boolean[];
    switch (c.type) {
      case 'not': { const i = cs.find((x) => x.id === c.conn[0]); if (c.conn.length && i) c.value = !i.value; break; }
      case 'and': c.value = ins.length > 0 && ins.every(Boolean); break;
      case 'or': c.value = ins.includes(true); break;
      case 'output': { const i = cs.find((x) => x.id === c.conn[0]); if (c.conn.length && i) { c.value = i.value; out = i.value; } break; }
    }
  }
  return out;
}
function computeMinterms(cs: Comp[], names: string[]): Set<number> {
  const n = names.length, res = new Set<number>(); if (n < 1 || n > 5) return res;
  const w = cs.map((c) => ({ ...c, conn: [...c.conn] }));
  for (let m = 0; m < 1 << n; m++) {
    names.forEach((nm, i) => { const k = w.find((c) => c.name === nm && c.type === 'input'); if (k) k.value = ((m >> (n - 1 - i)) & 1) === 1; });
    if (evalComps(w)) res.add(m);
  }
  return res;
}
function equationString(minterms: Set<number>, names: string[]): string {
  const n = names.length; if (n < 1 || !minterms.size) return 'f = 0'; if (minterms.size === 1 << n) return 'f = 1';
  const arr = [...minterms], { esencial, sup } = cubrir(primos(arr, n), arr);
  const terms = [...esencial, ...sup].map((t) => { const l = t.bits.map((b, i) => (b === null ? null : b === 1 ? names[i] : `${names[i]}'`)).filter(Boolean) as string[]; return l.length ? l.join('·') : '1'; });
  return 'f = ' + terms.sort().join(' + ');
}
function mintermsFromEquation(eq: string, names: string[]): Set<number> {
  const n = names.length, res = new Set<number>(); if (n < 1) return res;
  let c = eq.replace(/ /g, ''); const i = c.indexOf('f='); if (i >= 0) c = c.slice(i + 2);
  if (!c || c === '0') return res; if (c === '1') { for (let m = 0; m < 1 << n; m++) res.add(m); return res; }
  for (const raw of c.split('+')) {
    const t = raw.replace(/·/g, ''); if (!t || t === '0') continue;
    if (t === '1') { for (let m = 0; m < 1 << n; m++) res.add(m); continue; }
    const fixed: (number | null)[] = Array(n).fill(null); const ch = [...t]; let k = 0;
    while (k < ch.length) {
      const vi = names.indexOf(ch[k]); let nx = k + 1; if (vi < 0) { k = nx; continue; }
      let neg = false; if (nx < ch.length && ch[nx] === "'") { neg = true; nx++; } fixed[vi] = neg ? 0 : 1; k = nx;
    }
    if (!fixed.some((f) => f !== null)) continue;
    for (let m = 0; m < 1 << n; m++) { let ok = true; for (let j = 0; j < n; j++) { const f = fixed[j]; if (f !== null && ((m >> (n - 1 - j)) & 1) !== f) { ok = false; break; } } if (ok) res.add(m); }
  }
  return res;
}
const kdim = (n: number) => (n === 1 ? { r: 1, c: 2, layer: false } : n === 2 ? { r: 2, c: 2, layer: false } : n === 3 ? { r: 2, c: 4, layer: false } : { r: 4, c: 4, layer: n === 5 });
function kminterm(row: number, col: number, layer: number, n: number) {
  if (n === 1) return col; if (n === 2) return (row << 1) | col; if (n === 3) return (row << 2) | GRAY[col];
  const ab = GRAY[row], cd = GRAY[col]; return n === 5 ? (ab << 3) | (cd << 1) | layer : (ab << 2) | cd;
}
const kRow = (r: number, n: number, v: string[]) => {
  if (n === 1) return ''; if (n === 2 || n === 3) return r === 0 ? `${v[0]}'` : v[0];
  const b0 = (GRAY[r] >> 1) & 1, b1 = GRAY[r] & 1; return (b0 ? v[0] : `${v[0]}'`) + (b1 ? v[1] : `${v[1]}'`);
};
const kCol = (c: number, n: number, v: string[]) => {
  if (n === 1) return c === 0 ? `${v[0]}'` : v[0]; if (n === 2) return c === 0 ? `${v[1]}'` : v[1];
  const b0 = (GRAY[c] >> 1) & 1, b1 = GRAY[c] & 1;
  if (n === 3) return (b0 ? v[1] : `${v[1]}'`) + (b1 ? v[2] : `${v[2]}'`);
  return (b0 ? v[2] : `${v[2]}'`) + (b1 ? v[3] : `${v[3]}'`);
};

/* ===== Pines y dibujo ===== */
const outOff = (t: CType) => (t === 'input' ? 20 : t === 'and' || t === 'or' ? 30 : t === 'not' ? 27 : 0);
const inOffs = (t: CType): [number, number][] => (t === 'and' || t === 'or' ? [[-28, -10], [-28, 10]] : t === 'not' ? [[-17, 0]] : t === 'output' ? [[-20, 0]] : []);
const outPin = (c: Comp) => ({ x: c.x + outOff(c.type), y: c.y });
const inPin = (c: Comp, i: number) => { const o = inOffs(c.type)[i] || [0, 0]; return { x: c.x + o[0], y: c.y + o[1] }; };
const col = (on: boolean) => (on ? SYS.green : SYS.gray);
function connSvg(a: { x: number; y: number }, b: { x: number; y: number }, on: boolean) {
  const mx = (a.x + b.x) / 2, c = col(on);
  return `<path d="M${a.x} ${a.y} L${mx} ${a.y} L${mx} ${b.y} L${b.x} ${b.y}" fill="none" stroke="${c}" stroke-width="2"/><circle cx="${a.x}" cy="${a.y}" r="3" fill="${c}"/><circle cx="${b.x}" cy="${b.y}" r="3" fill="${c}"/>`;
}
function compSvg(c: Comp, sel: boolean, interactive: boolean): string {
  const d = interactive ? `data-cid="${c.id}"` : '';
  const st = sel ? SYS.yellow : '';
  let g = '';
  if (c.type === 'input' || c.type === 'output') {
    const fill = c.type === 'input' ? (c.value ? SYS.green : SYS.blue) : c.value ? SYS.green : SYS.red;
    g = `<circle r="20" fill="${fill}"/>${sel ? `<circle r="20" fill="none" stroke="${st}" stroke-width="3"/>` : ''}
      <text y="-1" text-anchor="middle" font-size="12" fill="#fff">${esc(c.type === 'input' ? c.name : 'OUT')}</text><text y="12" text-anchor="middle" font-size="11" fill="#fff">${c.value ? 1 : 0}</text>`;
  } else if (c.type === 'and' || c.type === 'or') {
    const w = 60, h = 42, f = c.value ? 'rgba(52,199,89,.3)' : '#fff';
    const path = c.type === 'and' ? `M0 0 L${w - 21} 0 A21 21 0 0 1 ${w - 21} ${h} L0 ${h} Z` : `M0 0 Q${h * 0.35} ${h / 2} 0 ${h} Q${w * 0.65} ${h} ${w} ${h / 2} Q${w * 0.65} 0 0 0 Z`;
    g = `<g transform="translate(-30 -21)"><path d="${path}" fill="${f}" stroke="${sel ? st : c.type === 'and' ? SYS.orange : SYS.purple}" stroke-width="2.5"/></g>
      <text x="${c.type === 'and' ? -6 : 2}" y="4" text-anchor="middle" font-size="11" font-weight="700" fill="#000">${c.value ? 1 : 0}</text>`;
  } else {
    const f = c.value ? 'rgba(52,199,89,.3)' : '#fff', s = sel ? st : SYS.green;
    g = `<g transform="translate(0 -5)"><path d="M-15 -17 L-15 17 L15 0 Z" fill="${f}" stroke="${s}" stroke-width="2.5" stroke-linejoin="round" transform="translate(0 0)"/>
      <circle cx="21" cy="0" r="6" fill="#fff" stroke="${s}" stroke-width="2.5"/><text y="28" text-anchor="middle" font-size="9" font-weight="700" fill="#000">${c.value ? 1 : 0}</text></g>`;
  }
  return `<g ${d} transform="translate(${c.x} ${c.y})" style="${interactive ? 'cursor:grab' : ''}"><rect x="-34" y="-30" width="68" height="62" fill="transparent"/>${g}</g>`;
}

export function mountRel(view: HTMLElement, api: Api) {
  const st = {
    mode: 'circuit' as 'karnaugh' | 'equation' | 'circuit',
    vars: ['A', 'B', 'C'], minterms: new Set<number>(), layer: 0, eq: 'f = ', comps: [] as Comp[], out: false,
    sel: null as number | null, start: null as number | null, scale: 1,
  };
  UID = 1;
  const names = () => st.vars;
  const byId = (id: number) => st.comps.find((c) => c.id === id);
  function refresh() {
    st.out = evalComps(st.comps); st.minterms = computeMinterms(st.comps, names()); st.eq = equationString(st.minterms, names());
  }
  function findPos(px: number, py: number) {
    let x = px, y = py, att = 0, r = 0;
    while (st.comps.some((c) => Math.abs(c.x - x) < 60 && Math.abs(c.y - y) < 60) && att < 20) { att++; r += 60; const a = att * 0.5; x = px + r * Math.cos(a); y = py + r * Math.sin(a); }
    return { x, y };
  }
  function addVariable() {
    if (st.vars.length >= 5) return;
    const L = String.fromCharCode(65 + st.vars.length); st.vars.push(L);
    if (!st.comps.some((c) => c.name === L && c.type === 'input')) st.comps.push(mk('input', L, 100, 100 + (st.vars.length - 1) * 100));
    st.layer = 0; refresh();
  }
  function removeVariable() {
    if (st.vars.length <= 1) return; const nm = st.vars.pop()!;
    const i = st.comps.findIndex((c) => c.name === nm && c.type === 'input');
    if (i >= 0) { const id = st.comps[i].id; st.comps.splice(i, 1); st.comps.forEach((c) => (c.conn = c.conn.filter((x) => x !== id))); }
    st.layer = 0; refresh();
  }
  function connect(a: number, b: number) { const t = byId(b); if (t && !t.conn.includes(a)) t.conn.push(a); }
  function rebuild() {
    const n = st.vars.length, nm = st.vars;
    st.comps = st.comps.filter((c) => c.type === 'input');
    st.vars.forEach((v, i) => { if (!st.comps.some((c) => c.name === v && c.type === 'input')) st.comps.push(mk('input', v, 100, 100 + i * 100)); });
    if (!st.minterms.size) { st.comps.push(mk('output', 'OUT', 350, 250)); refresh(); return; }
    const first = st.comps.find((c) => c.type === 'input');
    if (st.minterms.size === 1 << n && first) {
      const nt = mk('not', `NOT_${first.name}`, 220, first.y + 60); st.comps.push(nt); connect(first.id, nt.id);
      const or = mk('or', 'OR_1', 380, first.y + 30); st.comps.push(or); connect(first.id, or.id); connect(nt.id, or.id);
      const out = mk('output', 'OUT', 560, first.y + 30); st.comps.push(out); connect(or.id, out.id); refresh(); return;
    }
    const arr = [...st.minterms], { esencial, sup } = cubrir(primos(arr, n), arr), terms = [...esencial, ...sup];
    const notCache: Record<string, number> = {}, termOuts: number[] = []; let maxCol = 260;
    terms.forEach((term, ti) => {
      const lits = term.bits.map((b, i) => (b !== null ? i : -1)).filter((i) => i >= 0); if (!lits.length) return;
      const ids: number[] = [];
      for (const i of lits) {
        const inp = st.comps.find((c) => c.name === nm[i] && c.type === 'input'); if (!inp) continue;
        if (term.bits[i] === 0) {
          if (notCache[nm[i]] !== undefined) ids.push(notCache[nm[i]]);
          else { const ng = mk('not', `NOT_${nm[i]}`, 200, inp.y); st.comps.push(ng); connect(inp.id, ng.id); notCache[nm[i]] = ng.id; ids.push(ng.id); }
        } else ids.push(inp.id);
      }
      if (!ids.length) return; let cur = ids[0], column = 320;
      for (const nx of ids.slice(1)) { const ag = mk('and', `AND_${ti + 1}_${column}`, column, ti * 120 + 180); st.comps.push(ag); connect(cur, ag.id); connect(nx, ag.id); cur = ag.id; column += 120; }
      maxCol = Math.max(maxCol, column); termOuts.push(cur);
    });
    if (!termOuts.length) { st.comps.push(mk('output', 'OUT', 350, 250)); refresh(); return; }
    let cur = termOuts[0]; const orCol = maxCol + 120; let orY = 180, oi = 0;
    for (const nx of termOuts.slice(1)) { oi++; const og = mk('or', `OR_${oi}`, orCol, orY); st.comps.push(og); connect(cur, og.id); connect(nx, og.id); cur = og.id; orY += 120; }
    const out = mk('output', 'OUT', orCol + 120, 250); st.comps.push(out); connect(cur, out.id); refresh();
  }
  function addGate(type: CType) {
    if (type === 'input') {
      const pend = st.vars.find((v) => !st.comps.some((c) => c.name === v && c.type === 'input'));
      if (pend) { const p = findPos(150, 150); st.comps.push(mk('input', pend, p.x, p.y)); refresh(); return; }
      addVariable(); return;
    }
    const cnt = (t: CType) => st.comps.filter((c) => c.type === t).length + 1;
    const [name, bx, by] = type === 'output' ? ['OUT', 800, 225] : type === 'and' ? [`AND${cnt('and')}`, 400, 150] : type === 'or' ? [`OR${cnt('or')}`, 600, 225] : [`NOT${cnt('not')}`, 400, 300];
    const p = findPos(bx as number, by as number); const c = mk(type, name as string, p.x, p.y); st.comps.push(c); st.sel = c.id; refresh();
  }
  const upd = () => { st.out = evalComps(st.comps); st.minterms = computeMinterms(st.comps, names()); st.eq = equationString(st.minterms, names()); };

  /* ----- vistas ----- */
  const chips = () => `<div class="vcc"><span>Variables:</span>${st.vars.map((v) => `<b class="vc">${esc(v)}</b>`).join('')}<i class="sp"></i>
    <button class="rb ${st.vars.length > 1 ? 'red' : 'gray'}" data-a="rmv" ${st.vars.length <= 1 ? 'disabled' : ''} aria-label="Quitar variable">${ICON.minusCircle}</button>
    <button class="rb ${st.vars.length < 5 ? 'green' : 'gray'}" data-a="addv" ${st.vars.length >= 5 ? 'disabled' : ''} aria-label="Agregar variable">${ICON.plusCircle}</button></div>`;
  function kgrid(editable: boolean, cell: number, head: number) {
    const n = st.vars.length, d = kdim(n), layer = d.layer ? st.layer : 0, v = st.vars;
    let h = `<div class="kg2" style="grid-template-columns:${cell}px repeat(${d.c},${cell}px)"><span style="height:${head}px"></span>${Array.from({ length: d.c }, (_, c) => `<span class="kh" style="height:${head}px">${esc(kCol(c, n, v))}</span>`).join('')}`;
    for (let r = 0; r < d.r; r++) {
      h += `<span class="kh" style="height:${cell}px">${esc(kRow(r, n, v))}</span>`;
      for (let c = 0; c < d.c; c++) {
        const m = kminterm(r, c, layer, n), on = st.minterms.has(m);
        h += editable ? `<button class="kcell2 ${on ? 'on' : ''}" style="height:${cell}px" data-km="${m}">${on ? 1 : 0}</button>` : `<span class="kcell3 ${on ? 'on' : ''}" style="height:${cell}px">${on ? 1 : 0}</span>`;
      }
    }
    return h + '</div>';
  }
  const editorK = () => `<div class="card pad"><h3 class="ed-h">Editor de Mapa de Karnaugh</h3>${chips()}
    ${kdim(st.vars.length).layer ? `<div class="a-seg two"><button data-layer="0" aria-selected="${st.layer === 0}">${st.vars[4]} = 0</button><button data-layer="1" aria-selected="${st.layer === 1}">${st.vars[4]} = 1</button></div>` : ''}
    <div class="kscroll">${kgrid(true, 60, 30)}</div>
    <div class="bordered"><button data-a="all0">Todos 0</button><button data-a="all1">Todos 1</button></div></div>`;
  const editorE = () => `<div class="card pad"><h3 class="ed-h">Editor de Ecuación</h3>
    <div class="eq-row"><span class="eq-f">f =</span><input class="a-in mono" data-fid="eq" value="${esc(st.eq)}" placeholder="A·B + A'·C" autocomplete="off" spellcheck="false" autocapitalize="none"></div>
    <div class="symrow">${[...st.vars, '(', ')', "'", '+', '·', '0', '1'].map((s) => `<button class="sy" data-sy="${esc(s)}">${esc(s)}</button>`).join('')}<button class="sy del" data-sy="__del" aria-label="Borrar">${ICON.del}</button></div></div>`;
  const PAL: { t: CType; label: string; color: string; icon: string }[] = [
    { t: 'input', label: 'Entrada', color: SYS.blue, icon: '●' }, { t: 'output', label: 'Salida', color: SYS.red, icon: '●' },
    { t: 'and', label: 'AND', color: SYS.orange, icon: '▢' }, { t: 'or', label: 'OR', color: SYS.purple, icon: '▢' }, { t: 'not', label: 'NOT', color: SYS.green, icon: '①' }];
  const editorC = () => `<div class="card pad"><h3 class="ed-h">Editor de Circuito</h3>
    <div class="zrow"><button data-a="zin" aria-label="Acercar">${ICON.zoomIn}</button><button data-a="zout" aria-label="Alejar">${ICON.zoomOut}</button><button data-a="zreset" aria-label="Restablecer vista">${ICON.uturn}</button></div>
    <p class="cap3">Arrastra una compuerta para moverla · Desliza con 1 dedo el fondo para recorrer el lienzo, 2 dedos para zoom</p>
    <p class="cap3">Toca una compuerta y luego otra para conectarlas (se resalta en amarillo mientras esperas el destino) · Doble toque en una entrada para cambiar su valor</p>
    <div class="canvas-box" id="canvas-box"><div class="canvas-sizer" id="canvas-sizer"></div></div>
    <div class="palette">${PAL.map((p) => `<button class="pal-b" style="background:${p.color}" data-add="${p.t}"><span class="pi">${p.icon}</span><small>${p.label}</small></button>`).join('')}</div></div>`;

  function canvasDims() {
    const mx = Math.max(0, ...st.comps.map((c) => c.x)) + 200, my = Math.max(0, ...st.comps.map((c) => c.y)) + 200;
    return { w: Math.max(330, Math.max(1500, mx)), h: Math.max(400, Math.max(1000, my)) };
  }
  function canvasInner(): string {
    const { w, h } = canvasDims();
    let g = `<defs><pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(142,142,147,.2)" stroke-width="1"/></pattern></defs><rect width="${w}" height="${h}" fill="#fff"/><rect width="${w}" height="${h}" fill="url(#gp)" data-bg="1"/>`;
    st.comps.forEach((c) => c.conn.forEach((id, i) => { const a = byId(id); if (a) g += connSvg(outPin(a), inPin(c, i), a.value); }));
    st.comps.forEach((c) => (g += compSvg(c, st.sel === c.id, true)));
    return g;
  }
  function drawCanvas() {
    const svg = view.querySelector<SVGSVGElement>('#canvas-svg'); if (!svg) return;
    const { w, h } = canvasDims(); svg.setAttribute('width', String(w)); svg.setAttribute('height', String(h)); svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = canvasInner(); svg.style.transform = `scale(${st.scale})`;
    const sz = view.querySelector<HTMLElement>('#canvas-sizer'); if (sz) { sz.style.width = w + 'px'; sz.style.height = h + 'px'; }
    drawMini();
  }
  function drawMini() {
    const m = view.querySelector<SVGSVGElement>('#mini-svg'); if (!m) return;
    if (!st.comps.length) { m.innerHTML = ''; return; }
    const xs = st.comps.map((c) => c.x), ys = st.comps.map((c) => c.y);
    const minX = Math.min(...xs) - 40, maxX = Math.max(...xs) + 40, minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + 40;
    m.setAttribute('viewBox', `${minX} ${minY} ${Math.max(maxX - minX, 1)} ${Math.max(maxY - minY, 1)}`);
    let g = ''; st.comps.forEach((c) => c.conn.forEach((id, i) => { const a = byId(id); if (a) g += connSvg(outPin(a), inPin(c, i), a.value); }));
    st.comps.forEach((c) => (g += compSvg(c, false, false))); m.innerHTML = g;
  }
  function renderAll() {
    const box = view.querySelector<HTMLElement>('#canvas-box'); const sl = box?.scrollLeft ?? 0, stp = box?.scrollTop ?? 0;
    const sc = view.scrollTop;
    const focused = (document.activeElement as HTMLElement | null)?.dataset?.fid;
    view.innerHTML = `<div class="a-page rel">
      <div class="r-nav"><button class="a-back" data-act="home" aria-label="Volver">‹</button><span class="r-title">Simulador Lógico</span><button class="r-reset" data-a="reset">${ICON.undo}<span>Reiniciar</span></button></div>
      <h1 class="r-h1">Simulador de Circuitos Lógicos</h1><p class="r-sub">Diseña circuitos digitales y visualiza sus representaciones</p>
      <div class="a-seg three" role="tablist">${([['karnaugh', 'Mapa K'], ['equation', 'Ecuación'], ['circuit', 'Circuito']] as const).map(([k, l]) => `<button role="tab" data-mode="${k}" aria-selected="${st.mode === k}">${l}</button>`).join('')}</div>
      ${st.mode === 'karnaugh' ? editorK() : st.mode === 'equation' ? editorE() : editorC()}
      <div class="card pad"><div class="mini-t">Vista Previa del Circuito</div><div class="mini"><svg id="mini-svg" preserveAspectRatio="xMidYMid meet"></svg></div></div>
      <h3 class="rep-h">Representaciones</h3>
      <div class="card pad"><div class="rep-t"><span>Mapa de Karnaugh</span>${st.vars.length === 5 ? `<small>${st.vars[4]} = ${st.layer}</small>` : ''}</div><div class="kscroll">${kgrid(false, 40, 20)}</div></div>
      <div class="card pad"><div class="rep-t"><span>Ecuación Booleana</span></div><div class="eq-show mono">${esc(st.eq)}</div></div>
      <div class="card pad salida"><b>Salida:</b><span class="o ${st.out ? 'on' : 'off'}">${st.out ? 1 : 0}</span></div></div>`;
    const nb = view.querySelector<HTMLElement>('#canvas-box');
    if (nb) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'canvas-svg'; svg.classList.add('csvg');
      nb.querySelector('#canvas-sizer')!.appendChild(svg); drawCanvas(); nb.scrollLeft = sl; nb.scrollTop = stp; bindCanvas(svg, nb);
    } else drawMini();
    drawMini(); view.scrollTop = sc;
    if (focused === 'eq') { const i = view.querySelector<HTMLInputElement>('[data-fid="eq"]'); if (i) { i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); } }
  }

  /* ----- lienzo: arrastrar, tocar, doble toque, menú contextual ----- */
  function bindCanvas(svg: SVGSVGElement, box: HTMLElement) {
    let drag: { id: number | null; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null;
    let lastTap = { id: -1, t: 0 }, timer: number | undefined, press: number | undefined; let downBg = false;
    const k = () => svg.getScreenCTM()?.a || 1;
    const handleTap = (c: Comp) => {
      if (st.start !== null) {
        if (st.start === c.id) { st.start = null; st.sel = null; drawCanvas(); return; }
        const a = byId(st.start)!;
        if (valid(a, c)) { c.conn.push(a.id); st.start = null; st.sel = null; upd(); renderAll(); return; }
        drawCanvas(); return;
      }
      st.sel = c.id; st.start = c.id; drawCanvas();
    };
    const valid = (from: Comp, to: Comp) => {
      if (to.type === 'input') return false;
      const vis = new Set<number>(), q = [to.id]; let cyc = false;
      while (q.length) { const cur = q.shift()!; if (cur === from.id) { cyc = true; break; } if (!vis.has(cur)) { vis.add(cur); const cc = byId(cur); if (cc) q.push(...cc.conn); } }
      if (cyc) return false;
      if (to.type === 'and' || to.type === 'or') return to.conn.length < 2;
      if (to.type === 'not' || to.type === 'output') return to.conn.length === 0;
      return true;
    };
    const menuFor = (c: Comp) => { if (c.type === 'input' || c.type === 'output') return; api.menu([{ label: 'Eliminar', icon: ICON.trash, destructive: true, onTap: () => { st.comps = st.comps.filter((x) => x.id !== c.id); st.comps.forEach((x) => (x.conn = x.conn.filter((i) => i !== c.id))); if (st.sel === c.id) st.sel = null; if (st.start === c.id) st.start = null; upd(); renderAll(); } }]); };
    svg.addEventListener('contextmenu', (e) => { const g = (e.target as Element).closest('[data-cid]'); if (g) { e.preventDefault(); const c = byId(Number(g.getAttribute('data-cid'))); if (c) menuFor(c); } });
    svg.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const g = (e.target as Element).closest('[data-cid]'); const id = g ? Number(g.getAttribute('data-cid')) : null; const c = id ? byId(id) : null;
      downBg = !c;
      if (!c) { drag = { id: null, sx: e.clientX, sy: e.clientY, ox: 0, oy: 0, moved: false }; return; }
      drag = { id: c.id, sx: e.clientX, sy: e.clientY, ox: c.x, oy: c.y, moved: false }; svg.setPointerCapture(e.pointerId);
      press = window.setTimeout(() => { if (drag && !drag.moved) { drag = null; menuFor(c); } }, 550);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || drag.id === null) return;
      const dx = (e.clientX - drag.sx) / k() / st.scale, dy = (e.clientY - drag.sy) / k() / st.scale;
      if (!drag.moved && Math.hypot(dx, dy) * k() * st.scale < 3) return;
      if (!drag.moved) { drag.moved = true; clearTimeout(press); }
      const c = byId(drag.id)!, { w, h } = canvasDims(), mg = 30;
      c.x = Math.min(Math.max(drag.ox + dx, mg), Math.max(w - mg, mg)); c.y = Math.min(Math.max(drag.oy + dy, mg), Math.max(h - mg, mg)); drawCanvas();
    });
    const up = () => {
      clearTimeout(press); if (!drag) return; const d = drag; drag = null;
      if (d.id === null) { if (Math.hypot(0, 0) === 0 && !d.moved) { /* toque en el fondo */ } return; }
      if (d.moved) { upd(); renderAllLight(); return; }
      const c = byId(d.id); if (!c) return; const now = Date.now();
      if (lastTap.id === c.id && now - lastTap.t < 320) {
        clearTimeout(timer); lastTap = { id: -1, t: 0 };
        if (c.type === 'input') { c.value = !c.value; upd(); renderAll(); }
        return;
      }
      lastTap = { id: c.id, t: now }; timer = window.setTimeout(() => handleTap(c), 260);
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', () => { clearTimeout(press); drag = null; });
    svg.addEventListener('click', () => { if (downBg) { downBg = false; st.sel = null; st.start = null; drawCanvas(); } });
    box.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); st.scale = Math.min(3, Math.max(0.5, st.scale + (e.deltaY < 0 ? 0.2 : -0.2))); drawCanvas(); } }, { passive: false });
    // zoom con dos dedos
    const pts = new Map<number, { x: number; y: number }>(); let d0 = 0, s0 = 1;
    box.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); s0 = st.scale; } });
    box.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2 && d0) { const [a, b] = [...pts.values()]; st.scale = Math.min(3, Math.max(0.5, s0 * (Math.hypot(a.x - b.x, a.y - b.y) / d0))); drawCanvas(); } });
    const rm = (e: PointerEvent) => { pts.delete(e.pointerId); d0 = 0; }; box.addEventListener('pointerup', rm); box.addEventListener('pointercancel', rm);
  }
  function renderAllLight() { const sc = view.querySelector<HTMLElement>('#canvas-box'); const l = sc?.scrollLeft ?? 0, t = sc?.scrollTop ?? 0; renderAll(); const n = view.querySelector<HTMLElement>('#canvas-box'); if (n) { n.scrollLeft = l; n.scrollTop = t; } }

  /* ----- eventos ----- */
  view.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-mode],[data-km],[data-layer],[data-sy],[data-add]'); if (!b) return;
    if (b.dataset.mode) { st.mode = b.dataset.mode as any; renderAll(); return; }
    if (b.dataset.km) { const m = Number(b.dataset.km); if (st.minterms.has(m)) st.minterms.delete(m); else st.minterms.add(m); st.eq = equationString(st.minterms, names()); rebuild(); renderAll(); return; }
    if (b.dataset.layer) { st.layer = Number(b.dataset.layer); renderAll(); return; }
    if (b.dataset.sy) {
      st.eq = b.dataset.sy === '__del' ? st.eq.slice(0, -1) : st.eq + b.dataset.sy;
      st.minterms = mintermsFromEquation(st.eq, names()); rebuild(); renderAll(); return;
    }
    if (b.dataset.add) { addGate(b.dataset.add as CType); renderAll(); return; }
    switch (b.dataset.a) {
      case 'rmv': removeVariable(); renderAll(); break; case 'addv': addVariable(); renderAll(); break;
      case 'all0': st.minterms = new Set(); st.eq = equationString(st.minterms, names()); rebuild(); renderAll(); break;
      case 'all1': st.minterms = new Set(Array.from({ length: 1 << st.vars.length }, (_, i) => i)); st.eq = equationString(st.minterms, names()); rebuild(); renderAll(); break;
      case 'zin': st.scale = Math.min(st.scale + 0.2, 3); drawCanvas(); break; case 'zout': st.scale = Math.max(st.scale - 0.2, 0.5); drawCanvas(); break;
      case 'zreset': st.scale = 1; drawCanvas(); { const b2 = view.querySelector<HTMLElement>('#canvas-box'); if (b2) { b2.scrollLeft = 0; b2.scrollTop = 0; } } break;
      case 'reset': st.comps = []; st.vars = ['A', 'B', 'C']; st.minterms = new Set(); st.eq = 'f = '; st.out = false; st.layer = 0; st.scale = 1; st.sel = null; st.start = null; renderAll(); break;
    }
  });
  view.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.fid === 'eq') { st.eq = t.value; st.minterms = mintermsFromEquation(st.eq, names()); rebuild(); renderAll(); }
  });
  // menú contextual "Agregar 5" en la paleta
  let pr: number | undefined;
  view.addEventListener('pointerdown', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-add]'); if (!b) return; pr = window.setTimeout(() => { pr = undefined; (b as any)._long = true; api.menu([{ label: 'Agregar 5', icon: ICON.plus, onTap: () => { for (let i = 0; i < 5; i++) addGate(b.dataset.add as CType); renderAll(); } }]); }, 550); });
  const cancelPr = () => { if (pr) clearTimeout(pr); };
  view.addEventListener('pointerup', cancelPr); view.addEventListener('pointerleave', cancelPr);
  view.addEventListener('contextmenu', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-add]'); if (b) { e.preventDefault(); api.menu([{ label: 'Agregar 5', icon: ICON.plus, onTap: () => { for (let i = 0; i < 5; i++) addGate(b.dataset.add as CType); renderAll(); } }]); } });
  view.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-add]'); if (b && (b as any)._long) { (b as any)._long = false; e.stopImmediatePropagation(); } }, true);

  renderAll();
}
