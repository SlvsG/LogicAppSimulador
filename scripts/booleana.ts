import { esc, ICON, SYS, keepFocus, type Api } from './common';

/* ===== Analizador (port literal de BooleanExpressionAnalyzer / CircuitAnalyzer) ===== */
type Tok = { k: 'var'; v: string } | { k: 'op'; o: 'and' | 'or' | 'not' | 'xor' | 'nand' | 'nor' } | { k: 'par'; o: '(' | ')' };
const PREC: Record<string, number> = { not: 4, and: 3, nand: 3, or: 2, nor: 2, xor: 2 };
const prep = (e: string) => e.replace(/∧/g, '&').replace(/∨/g, '|').replace(/¬/g, '~').replace(/⊕/g, '^').replace(/⊼/g, '!&').replace(/⊽/g, '!|');
const isOp = (c: string) => '&|~∧∨¬^⊕⊼⊽'.includes(c);
function createToken(s: string): Tok {
  if (s === '&' || s === '∧') return { k: 'op', o: 'and' };
  if (s === '|' || s === '∨') return { k: 'op', o: 'or' };
  if (s === '~' || s === '¬') return { k: 'op', o: 'not' };
  if (s === '^' || s === '⊕') return { k: 'op', o: 'xor' };
  if (s === '!&' || s === '⊼') return { k: 'op', o: 'nand' };
  if (s === '!|' || s === '⊽') return { k: 'op', o: 'nor' };
  if (s === '(') return { k: 'par', o: '(' };
  if (s === ')') return { k: 'par', o: ')' };
  return { k: 'var', v: s };
}
function tokenize(expression: string): Tok[] {
  const t: Tok[] = []; let cur = '';
  for (const ch of expression) {
    if (/\s/.test(ch)) { if (cur) { t.push(createToken(cur)); cur = ''; } continue; }
    if (isOp(ch) || ch === '(' || ch === ')') { if (cur) { t.push(createToken(cur)); cur = ''; } t.push(createToken(ch)); }
    else cur += ch;
  }
  if (cur) t.push(createToken(cur));
  return t;
}
function shunting(tokens: Tok[]): Tok[] {
  const out: Tok[] = [], ops: Tok[] = [];
  for (const tk of tokens) {
    if (tk.k === 'var') out.push(tk);
    else if (tk.k === 'op') {
      const right = tk.o === 'not';
      for (;;) {
        const last = ops[ops.length - 1];
        if (!last || last.k !== 'op') break;
        if (right ? PREC[last.o] > PREC[tk.o] : PREC[last.o] >= PREC[tk.o]) out.push(ops.pop()!); else break;
      }
      ops.push(tk);
    } else if (tk.o === '(') ops.push(tk);
    else {
      for (;;) { const last = ops[ops.length - 1]; if (last && !(last.k === 'par' && last.o === '(')) out.push(ops.pop()!); else break; }
      const last = ops[ops.length - 1];
      if (last && last.k === 'par' && last.o === '(') ops.pop(); else throw new Error('Paréntesis no coincidentes');
    }
  }
  while (ops.length) { const l = ops.pop()!; if (l.k === 'par') throw new Error('Paréntesis no coincidentes'); out.push(l); }
  return out;
}
function evaluarBool(expression: string, vars: Record<string, boolean>): boolean {
  const e = prep(expression);
  if (e === '1') return true; if (e === '0') return false;
  const trimmed = e.trim(); if (trimmed in vars) return vars[trimmed];
  const rpn = shunting(tokenize(e)); const st: boolean[] = [];
  for (const t of rpn) {
    if (t.k === 'var') { st.push(t.v in vars ? vars[t.v] : false); continue; }
    if (t.k !== 'op') throw new Error('Token inválido en la expresión');
    if (t.o === 'not') { const a = st.pop(); if (a === undefined) throw new Error('Expresión inválida'); st.push(!a); continue; }
    const b = st.pop(), a = st.pop(); if (a === undefined || b === undefined) throw new Error('Expresión inválida');
    st.push(t.o === 'and' ? a && b : t.o === 'or' ? a || b : t.o === 'xor' ? a !== b : t.o === 'nand' ? !(a && b) : !(a || b));
  }
  if (st.length !== 1) throw new Error('Expresión inválida');
  return st[0];
}

/* ===== Quine–McCluskey (port) ===== */
export type QT = { bits: (number | null)[]; minterms: Set<number> };
const qkey = (b: (number | null)[]) => b.map((x) => (x === null ? '-' : String(x))).join('');
function combine(a: QT, b: QT): QT | null {
  if (a.bits.length !== b.bits.length) return null; let diff = -1;
  for (let i = 0; i < a.bits.length; i++) if (a.bits[i] !== b.bits[i]) { if (a.bits[i] === null || b.bits[i] === null) return null; if (diff >= 0) return null; diff = i; }
  if (diff < 0) return null; const nb = [...a.bits]; nb[diff] = null; return { bits: nb, minterms: new Set([...a.minterms, ...b.minterms]) };
}
export function primos(minterms: number[], n: number): QT[] {
  if (!minterms.length) return [];
  let cur = new Map<string, QT>();
  for (const m of minterms) {
    const bits = Array.from({ length: n }, (_, p) => (m >> (n - 1 - p)) & 1); const k = qkey(bits);
    const ex = cur.get(k); if (ex) ex.minterms.add(m); else cur.set(k, { bits, minterms: new Set([m]) });
  }
  const pr = new Map<string, QT>();
  for (;;) {
    const comb = new Set<string>(), next = new Map<string, QT>(); const ent = [...cur.values()];
    for (let i = 0; i < ent.length; i++) for (let j = i + 1; j < ent.length; j++) {
      const c = combine(ent[i], ent[j]); if (!c) continue;
      comb.add(qkey(ent[i].bits)); comb.add(qkey(ent[j].bits));
      const ck = qkey(c.bits); const ex = next.get(ck); if (ex) c.minterms.forEach((x) => ex.minterms.add(x)); else next.set(ck, c);
    }
    for (const [k, t] of cur) if (!comb.has(k)) { const ex = pr.get(k); if (ex) t.minterms.forEach((x) => ex.minterms.add(x)); else pr.set(k, t); }
    if (!next.size) break; cur = next;
  }
  return [...pr.values()];
}
export function cubrir(prim: QT[], minterms: number[]) {
  const cov = new Map<number, number[]>();
  prim.forEach((t, idx) => t.minterms.forEach((m) => { if (minterms.includes(m)) { const a = cov.get(m) || []; a.push(idx); cov.set(m, a); } }));
  const esencial = new Set<number>();
  for (const m of minterms) { const i = cov.get(m); if (i && i.length === 1) esencial.add(i[0]); }
  const chosen = new Set(esencial); const covered = new Set<number>();
  chosen.forEach((i) => prim[i].minterms.forEach((x) => covered.add(x)));
  let remaining = new Set(minterms.filter((m) => !covered.has(m))); const sup = new Set<number>();
  while (remaining.size) {
    let best = -1, bc = -1, bl = Infinity;
    prim.forEach((t, idx) => {
      if (chosen.has(idx)) return; const cc = [...t.minterms].filter((x) => remaining.has(x)).length; if (cc <= 0) return;
      const lc = t.bits.filter((b) => b !== null).length;
      if (cc > bc || (cc === bc && lc < bl)) { best = idx; bc = cc; bl = lc; }
    });
    if (best < 0) break; chosen.add(best); sup.add(best); prim[best].minterms.forEach((x) => remaining.delete(x));
  }
  return { esencial: [...esencial].map((i) => prim[i]), sup: [...sup].map((i) => prim[i]) };
}
const exprTerm = (t: QT, names: string[]) => { const l = t.bits.map((b, i) => (b === null ? null : b === 1 ? names[i] : `¬${names[i]}`)).filter(Boolean) as string[]; return l.length ? l.join(' ∧ ') : '1'; };
export const GRAY = [0, 1, 3, 2];
export const kbit = (m: number, n: number, p: number) => (m >> (n - 1 - p)) & 1;
function kpos(m: number, n: number) {
  if (n === 2) return { row: kbit(m, n, 0), col: kbit(m, n, 1), layer: 0 };
  if (n === 3) return { row: kbit(m, n, 0), col: GRAY[(kbit(m, n, 1) << 1) | kbit(m, n, 2)], layer: 0 };
  const ab = (kbit(m, n, 0) << 1) | kbit(m, n, 1), cd = (kbit(m, n, 2) << 1) | kbit(m, n, 3);
  return { row: GRAY[ab], col: GRAY[cd], layer: n === 5 ? kbit(m, n, 4) : 0 };
}

/* ===== Modelo de circuito ===== */
type GType = 'input' | 'output' | 'and' | 'or' | 'not' | 'nand' | 'nor' | 'xor' | 'xnor';
type Gate = { type: GType; x: number; y: number; label?: string };
type Circ = { gates: Gate[]; conns: { from: number; to: number }[] };
function generarCircuito(expression: string, nombres: string[]): Circ {
  const gates: Gate[] = [], conns: { from: number; to: number }[] = [];
  const SX = 100, SY = 150, IS = 80, VS = 100, HS = 150;
  nombres.forEach((n, i) => gates.push({ type: 'input', x: SX, y: SY + i * IS, label: n }));
  const rpn = shunting(tokenize(prep(expression)));
  type Node = { v: string } | { g: number };
  const stack: Node[] = []; const info: { type: GType; inputs: Node[] }[] = [];
  for (const t of rpn) {
    if (t.k === 'var') { stack.push({ v: t.v }); continue; }
    if (t.k !== 'op') throw new Error('Token inválido en la expresión');
    if (t.o === 'not') { const a = stack.pop(); if (!a) throw new Error('Expresión inválida'); info.push({ type: 'not', inputs: [a] }); stack.push({ g: info.length - 1 }); }
    else { const b = stack.pop(), a = stack.pop(); if (!a || !b) throw new Error('Expresión inválida'); info.push({ type: t.o as GType, inputs: [a, b] }); stack.push({ g: info.length - 1 }); }
  }
  if (stack.length !== 1) throw new Error('Expresión inválida');
  let outId: number;
  if ('g' in stack[0]) outId = stack[0].g; else { info.push({ type: 'or', inputs: [stack[0]] }); outId = info.length - 1; }
  const idx = new Map<number, number>();
  info.forEach((g, id) => { idx.set(id, gates.length); gates.push({ type: g.type, x: 0, y: 0 }); });
  const level = (id: number): number => { let m = 0; for (const i of info[id].inputs) if ('g' in i) m = Math.max(m, level(i.g) + 1); return m; };
  const levels: number[][] = []; let maxL = 0;
  info.forEach((_, id) => { const l = level(id); maxL = Math.max(maxL, l); while (levels.length <= l) levels.push([]); levels[l].push(id); });
  levels.forEach((ids, l) => ids.forEach((id, k) => { const g = gates[idx.get(id)!]; g.x = SX + (l + 1) * HS; g.y = SY + k * VS; }));
  info.forEach((g, id) => g.inputs.forEach((i) => {
    if ('v' in i) { const ii = nombres.indexOf(i.v); if (ii >= 0) conns.push({ from: ii, to: idx.get(id)! }); }
    else conns.push({ from: idx.get(i.g)!, to: idx.get(id)! });
  }));
  const og = idx.get(outId);
  if (og !== undefined) {
    gates.push({ type: 'output', x: SX + (maxL + 2) * HS, y: SY + ((levels[levels.length - 1] || []).length * VS) / 2, label: 'OUT' });
    conns.push({ from: og, to: gates.length - 1 });
  }
  return { gates, conns };
}
function gateActive(c: Circ, i: number, inputs: boolean[], out: boolean): boolean {
  const g = c.gates[i];
  if (g.type === 'input') { const k = c.gates.slice(0, i).filter((x) => x.type === 'input').length; return k < inputs.length ? inputs[k] : false; }
  if (g.type === 'output') return out;
  const cs = c.conns.filter((x) => x.to === i); if (!cs.length) return false;
  const st = cs.map((x) => gateActive(c, x.from, inputs, out));
  switch (g.type) {
    case 'and': return st.every(Boolean); case 'or': return st.some(Boolean); case 'not': return st.length ? !st[0] : false;
    case 'nand': return !st.every(Boolean); case 'nor': return !st.some(Boolean);
    case 'xor': return st.filter(Boolean).length % 2 === 1; case 'xnor': return st.filter(Boolean).length % 2 === 0;
  }
  return false;
}
function simular(c: Circ, inputs: boolean[]): boolean {
  const gv = new Map<number, boolean>(); let out = false;
  c.gates.forEach((g, i) => { if (g.type === 'input') { const k = c.gates.slice(0, i).filter((x) => x.type === 'input').length; gv.set(i, k < inputs.length ? inputs[k] : false); } });
  c.gates.forEach((g, i) => {
    if (g.type === 'input') return;
    const ins: boolean[] = []; c.conns.forEach((x) => { if (x.to === i && gv.has(x.from)) ins.push(gv.get(x.from)!); });
    switch (g.type) {
      case 'and': gv.set(i, ins.every(Boolean)); break; case 'or': gv.set(i, ins.some(Boolean)); break; case 'not': gv.set(i, !(ins[0] ?? false)); break;
      case 'nand': gv.set(i, !ins.every(Boolean)); break; case 'nor': gv.set(i, !ins.some(Boolean)); break;
      case 'xor': gv.set(i, ins.filter(Boolean).length % 2 === 1); break; case 'xnor': gv.set(i, ins.filter(Boolean).length % 2 === 0); break;
      case 'output': if (ins.length) out = ins[0]; break;
    }
  });
  return out;
}

/* ===== Dibujo de compuertas (formas idénticas a ANDShape, ORShape, ...) ===== */
const IDC: Record<string, string> = { input: SYS.green, output: SYS.red, and: SYS.orange, nand: SYS.orange, or: SYS.purple, nor: SYS.purple, not: SYS.green, xor: SYS.teal, xnor: SYS.teal };
const GW = (t: GType) => (t === 'input' || t === 'output' ? 40 : t === 'not' ? 45 : t === 'and' || t === 'or' ? 60 : 70);
const GH = (t: GType) => (t === 'input' || t === 'output' ? 40 : 50);
const SYM: Record<string, string> = { and: 'AND', or: 'OR', not: 'NOT', nand: 'NAND', nor: 'NOR', xor: 'XOR', xnor: 'XNOR' };
function pathAnd(w: number, h: number) { return `M0 0 L${w - 15} 0 Q${w} ${h / 2} ${w - 15} ${h} L0 ${h} Z`; }
function pathOr(w: number, h: number) { return `M0 0 Q${h * 0.35} ${h / 2} 0 ${h} Q${w * 0.65} ${h} ${w} ${h / 2} Q${w * 0.65} 0 0 0 Z`; }
function pathXorExtra(h: number) { return `M-8 0 Q${-8 + h * 0.35} ${h / 2} -8 ${h}`; }
export function gateSvg(g: Gate, active: boolean): string {
  const w = GW(g.type), h = GH(g.type), x = g.x - w / 2, y = g.y - h / 2, id = IDC[g.type];
  const io = g.type === 'input' || g.type === 'output';
  const fill = io ? (active ? id + '4D' : 'rgba(142,142,147,.1)') : active ? 'rgba(52,199,89,.3)' : '#fff';
  const stroke = io ? (active ? id : '#000') : id;
  const glow = active ? `style="filter:drop-shadow(0 0 8px ${io ? id + '80' : 'rgba(52,199,89,.5)'})"` : '';
  let shape = '';
  const circ = (cx: number, cy: number) => `<circle cx="${cx}" cy="${cy}" r="7" />`;
  const wrap = (d: string, extra = '') => `<g transform="translate(${x} ${y})" ${glow}><path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${extra.replace('<circle', `<circle fill="${fill}" stroke="${stroke}" stroke-width="2"`)}</g>`;
  switch (g.type) {
    case 'and': shape = wrap(pathAnd(w, h)); break;
    case 'or': shape = wrap(pathOr(w, h)); break;
    case 'not': shape = wrap(`M0 0 L${w - 15} ${h / 2} L0 ${h} Z`, circ(w - 13, h / 2)); break;
    case 'nand': shape = wrap(pathAnd(w, h), circ(w - 13, h / 2)); break;
    case 'nor': shape = wrap(pathOr(w, h), circ(w, h / 2)); break;
    case 'xor': shape = wrap(pathOr(w, h) + ' ' + pathXorExtra(h)); break;
    case 'xnor': shape = wrap(pathOr(w, h) + ' ' + pathXorExtra(h), circ(w, h / 2)); break;
    default: shape = `<circle cx="${g.x}" cy="${g.y}" r="20" fill="${fill}" stroke="${stroke}" stroke-width="2" ${glow}/>`;
  }
  let extra = '';
  if (g.type === 'input') extra += `<text x="${g.x}" y="${g.y + 5.5}" text-anchor="middle" font-size="16" font-weight="700" fill="#000">${esc(g.label || '?')}</text><circle cx="${g.x - 25}" cy="${g.y}" r="6" fill="${active ? SYS.green : SYS.gray}"/>`;
  else if (g.type === 'output') extra += `<text x="${g.x}" y="${g.y + 4.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#000">OUT</text><circle cx="${g.x + 25}" cy="${g.y}" r="6" fill="${active ? SYS.red : SYS.gray}"/>`;
  else extra += `<text x="${g.x}" y="${g.y + h / 2 + 19}" text-anchor="middle" font-size="12" font-weight="700" fill="#000">${SYM[g.type]}</text>`;
  const hl = active ? `<rect x="${g.x - (w + 10) / 2}" y="${g.y - (h + 10) / 2}" width="${w + 10}" height="${h + 10}" rx="5" fill="none" stroke="${SYS.yellow}" stroke-width="2"/>` : '';
  return shape + extra + hl;
}
function circuitSvg(c: Circ | null, inputs: boolean[], out: boolean): string {
  if (!c) return `<p class="gray c pad">No se pudo generar el circuito</p>`;
  const W = Math.max(1200, Math.max(...c.gates.map((g) => g.x)) + 150), H = Math.max(800, Math.max(...c.gates.map((g) => g.y)) + 150);
  const sp = (g: Gate) => ({ x: g.x + (g.type === 'input' ? 20 : 35), y: g.y });
  const ep = (g: Gate) => ({ x: g.x - (g.type === 'output' ? 20 : 35), y: g.y });
  let s = '';
  c.conns.forEach((k) => {
    const a = c.gates[k.from], b = c.gates[k.to], on = gateActive(c, k.from, inputs, out);
    const p = sp(a), q = ep(b), mid = (p.y + q.y) / 2, col = on ? SYS.green : SYS.gray;
    s += `<path d="M${p.x} ${p.y} L${p.x + 30} ${p.y} L${p.x + 30} ${mid} L${q.x - 30} ${mid} L${q.x - 30} ${q.y} L${q.x} ${q.y}" fill="none" stroke="${col}" stroke-width="2"/><circle cx="${p.x + 30}" cy="${mid}" r="3" fill="${col}"/><circle cx="${q.x - 30}" cy="${mid}" r="3" fill="${col}"/>`;
  });
  c.gates.forEach((g, i) => (s += gateSvg(g, gateActive(c, i, inputs, out))));
  return `<svg class="bc-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Circuito lógico">${s}</svg>`;
}

/* ===== Vista ===== */
const PALETA = ['A', 'B', 'C', 'D', 'E', '∧', '∨', '¬', '⊕', '⊼', '⊽', '(', ')'];
const TABS = ['Tabla de Verdad', 'Minimización', 'Karnaugh', 'Circuito'];
export function mountBool(view: HTMLElement, api: Api) {
  const st = {
    expr: 'A⊼B', vars: {} as Record<string, boolean>, tab: 0, paleta: false,
    tabla: [] as { inputs: Record<string, boolean>; out: boolean }[], minterms: [] as number[], maxterms: [] as number[], sop: '', pos: '',
    mins: [] as { method: string; expression: string; steps: string[]; theorem: string | null }[],
    kmap: null as null | { vars: string[]; grid: boolean[][]; groups: { cells: { row: number; col: number }[]; prime: boolean; term: string }[] },
    circuit: null as Circ | null, inputs: [] as boolean[], out: false,
  };
  const names = () => Object.keys(st.vars).sort();
  function limpiarTodo() {
    st.tabla = []; st.mins = []; st.kmap = null; st.circuit = null; st.minterms = []; st.maxterms = []; st.sop = ''; st.pos = '';
  }
  function extraerVars() {
    const nv: Record<string, boolean> = {};
    for (const m of st.expr.matchAll(/[A-Za-z]/g)) { const v = m[0].toUpperCase(); nv[v] = st.vars[v] ?? false; }
    st.vars = nv;
  }
  function evaluar() {
    if (!st.expr.trim() || !Object.keys(st.vars).length) { limpiarTodo(); return; }
    try {
      const nm = names(); const n = nm.length;
      st.tabla = Array.from({ length: 1 << n }, (_, i) => {
        const inputs: Record<string, boolean> = {}; nm.forEach((v, k) => (inputs[v] = ((i >> (n - 1 - k)) & 1) === 1));
        return { inputs, out: evaluarBool(st.expr, inputs) };
      });
      st.minterms = st.tabla.map((r, i) => (r.out ? i : -1)).filter((i) => i >= 0);
      st.maxterms = st.tabla.map((r, i) => (!r.out ? i : -1)).filter((i) => i >= 0);
      st.sop = st.minterms.map((m) => nm.map((v, i) => (((m >> (n - 1 - i)) & 1) === 1 ? v : `¬${v}`)).join(' ∧ ')).join(' ∨ ');
      st.pos = st.maxterms.map((m) => `(${nm.map((v, i) => (((m >> (n - 1 - i)) & 1) === 1 ? `¬${v}` : v)).join(' ∨ ')})`).join(' ∧ ');
      minimizar(nm); karnaugh(nm); st.circuit = generarCircuito(st.expr, nm);
      st.inputs = Array(nm.length).fill(false); st.out = simular(st.circuit, st.inputs);
    } catch (e: any) { api.alert('Error', e.message || String(e)); }
  }
  function minimizar(nm: string[]) {
    const r: typeof st.mins = [];
    r.push({ method: 'Suma de Productos (Canónica)', expression: st.sop, steps: [`Minitérminos: ${st.minterms.join(', ')}`], theorem: null });
    r.push({ method: 'Producto de Sumas (Canónica)', expression: st.pos, steps: [`Maxitérminos: ${st.maxterms.join(', ')}`], theorem: null });
    if (st.expr.includes('∧') && st.expr.includes('∨')) {
      let abs = st.expr, ch = false;
      for (const [re, tp] of [[/([A-Z])\s*∨\s*\(\1\s*∧\s*([A-Z])\)/g, '$1'], [/\(([A-Z])\s*∧\s*([A-Z])\)\s*∨\s*\1/g, '$1']] as [RegExp, string][]) {
        const nr = abs.replace(re, tp); if (nr !== abs) { ch = true; abs = nr; }
      }
      if (ch) r.push({ method: 'Teorema de Absorción', expression: abs, steps: ['A ∨ (A ∧ B) = A'], theorem: 'Absorción' });
      let dm = st.expr.replace(/¬\(([A-Z])\s*∧\s*([A-Z])\)/g, '¬$1 ∨ ¬$2'); dm = dm.replace(/¬\(([A-Z])\s*∨\s*([A-Z])\)/g, '¬$1 ∧ ¬$2');
      if (dm !== st.expr) r.push({ method: 'Teorema de De Morgan', expression: dm, steps: ['¬(A ∧ B) = ¬A ∨ ¬B', '¬(A ∨ B) = ¬A ∧ ¬B'], theorem: 'De Morgan' });
    }
    const n = nm.length;
    if (n <= 5 && n >= 1) {
      if (!st.minterms.length) r.push({ method: 'Mapa de Karnaugh', expression: '0', steps: ['No hay minitérminos: la expresión es siempre falsa'], theorem: 'Karnaugh' });
      else if (st.minterms.length === 1 << n) r.push({ method: 'Mapa de Karnaugh', expression: '1', steps: ['Todos los minitérminos están presentes: la expresión es siempre verdadera'], theorem: 'Karnaugh' });
      else {
        const { esencial, sup } = cubrir(primos(st.minterms, n), st.minterms);
        if (esencial.length || sup.length) {
          const et = esencial.map((t) => exprTerm(t, nm)), sp = sup.map((t) => exprTerm(t, nm));
          const steps = [`Implicantes primos esenciales: ${et.join(', ')}`]; if (sp.length) steps.push(`Implicantes adicionales para cubrir el resto: ${sp.join(', ')}`);
          r.push({ method: 'Mapa de Karnaugh', expression: [...et, ...sp].join(' ∨ '), steps, theorem: 'Karnaugh' });
        }
      }
    }
    st.mins = r;
  }
  function karnaugh(nm: string[]) {
    const n = nm.length; if (n < 2 || n > 5) { st.kmap = null; return; }
    const rc = n === 2 || n === 3 ? 2 : 4, cc = n === 2 ? 2 : 4;
    const mt = (row: number, col: number) => {
      if (n === 2) return (row << 1) | col; if (n === 3) return (row << 2) | GRAY[col];
      const ab = GRAY[row], cd = GRAY[col]; return n === 5 ? (ab << 3) | (cd << 1) : (ab << 2) | cd;
    };
    const grid = Array.from({ length: rc }, (_, r) => Array.from({ length: cc }, (_, c) => st.tabla[mt(r, c)].out));
    const groups: NonNullable<typeof st.kmap>['groups'] = [];
    if (st.minterms.length && st.minterms.length < 1 << n) {
      const { esencial, sup } = cubrir(primos(st.minterms, n), st.minterms);
      const cells = (t: QT) => { const res: { row: number; col: number }[] = []; for (let m = 0; m < 1 << n; m++) { let ok = true; for (let i = 0; i < n; i++) { const b = t.bits[i]; if (b !== null && kbit(m, n, i) !== b) { ok = false; break; } } if (!ok) continue; const p = kpos(m, n); if (p.layer === 0) res.push({ row: p.row, col: p.col }); } return res; };
      esencial.forEach((t) => groups.push({ cells: cells(t), prime: true, term: exprTerm(t, nm) }));
      sup.forEach((t) => groups.push({ cells: cells(t), prime: false, term: exprTerm(t, nm) }));
    } else if (st.minterms.length === 1 << n) {
      const all: { row: number; col: number }[] = []; for (let r = 0; r < rc; r++) for (let c = 0; c < cc; c++) all.push({ row: r, col: c });
      groups.push({ cells: all, prime: true, term: '1' });
    }
    st.kmap = { vars: nm, grid, groups };
  }
  function analizar() { extraerVars(); evaluar(); }

  /* ----- pestañas ----- */
  const tTabla = () => {
    if (!st.tabla.length) return `<p class="gray c pad">Genera una tabla de verdad</p>`;
    const nm = Object.keys(st.tabla[0].inputs).sort();
    return `<div class="bt-pad"><h3 class="viz-h left">Tabla de Verdad</h3><div class="tt-s"><table class="bt"><thead><tr>${nm.map((n) => `<th class="bh">${esc(n)}</th>`).join('')}<th class="bs">Salida</th></tr></thead><tbody>
      ${st.tabla.map((r) => `<tr>${nm.map((n) => `<td class="bc">${r.inputs[n] ? 1 : 0}</td>`).join('')}<td class="bo">${r.out ? 1 : 0}</td></tr>`).join('')}</tbody></table></div>
      <h3 class="viz-h left">Minitérminos &amp; Maxitérminos</h3><div class="mm"><div><span class="orange">Minitérminos (1):</span><p>${esc(st.minterms.map((m) => 'm' + m).join(', '))}</p></div><div><span class="purple">Maxitérminos (0):</span><p>${esc(st.maxterms.map((m) => 'M' + m).join(', '))}</p></div></div>
      <h3 class="viz-h left">Formas Canónicas</h3><span class="blue">Suma de Productos:</span><div class="mono-box blue">${esc(st.sop)}</div><span class="green">Producto de Sumas:</span><div class="mono-box green">${esc(st.pos)}</div></div>`;
  };
  const tMin = () => !st.mins.length ? `<p class="gray c pad">No hay resultados de minimización</p>` :
    `<div class="bt-pad">${st.mins.map((m) => `<div class="min-card"><div class="min-h"><b class="blue">${esc(m.method)}</b>${m.theorem ? `<span class="tag">${esc(m.theorem)}</span>` : ''}</div>
      <div class="mono-box blue">${esc(m.expression)}</div>${m.steps.length ? `<details><summary>Mostrar pasos</summary>${m.steps.map((s) => `<p>• ${esc(s)}</p>`).join('')}</details>` : ''}</div>`).join('')}</div>`;
  const tKar = () => {
    const m = st.kmap; if (!m) return `<p class="gray c pad">El mapa de Karnaugh solo está disponible para 2 a 5 variables</p>`;
    const n = m.vars.length, cols = n === 2 ? ['0', '1'] : ['00', '01', '11', '10'], rows = n === 2 || n === 3 ? ['0', '1'] : ['00', '01', '11', '10'];
    const grp = (r: number, c: number) => m.groups.find((g) => g.cells.some((x) => x.row === r && x.col === c));
    return `<div class="bt-pad c"><h3 class="viz-h">Mapa de Karnaugh</h3>${n === 5 ? '<p class="blue sm">Mapa de 5 variables (mostrando primera capa)</p>' : ''}
      <div class="km" style="grid-template-columns:50px repeat(${cols.length},50px)"><span></span>${cols.map((x) => `<span class="kl">${x}</span>`).join('')}
      ${m.grid.map((row, r) => `<span class="kl">${rows[r]}</span>${row.map((v, c) => { const g = grp(r, c); return `<span class="kc ${v ? 'one' : 'zero'}">${v ? 1 : 0}${g ? `<i class="kg ${g.prime ? 'p' : 's'}"></i>` : ''}</span>`; }).join('')}`).join('')}</div>
      ${m.groups.length ? `<div class="left"><p class="sm2">Grupos identificados:</p>${m.groups.map((g) => `<div class="kleg"><i class="dot ${g.prime ? 'p' : 's'}"></i><span class="mono-s">${esc(g.term)}</span></div>`).join('')}</div>` : ''}
      ${n >= 3 ? `<div class="left"><p class="sm2">Codificación:</p>${n === 3 ? `<p>Filas: ${m.vars[0]}</p><p>Columnas: ${m.vars[1]} y ${m.vars[2]}</p>` : `<p>Filas: ${m.vars[0]} y ${m.vars[1]}</p><p>Columnas: ${m.vars[2]} y ${m.vars[3]}</p>${n === 5 ? `<p>Capa: ${m.vars[4]} (0 = primera capa, 1 = segunda capa)</p>` : ''}`}</div>` : ''}</div>`;
  };
  const tCirc = () => `<div class="bc-scroll">${circuitSvg(st.circuit, st.inputs, st.out)}</div>`;

  function render() {
    keepFocus(view, () => {
      const nm = names();
      const keep = view.querySelector<HTMLElement>('.b-content');
      const sx = keep?.scrollLeft ?? 0, sy = keep?.scrollTop ?? 0;
      view.innerHTML = `<div class="a-page b-page">
        <div class="b-top"><button class="a-back" data-act="home" aria-label="Volver">‹</button>
          <div class="b-tools"><button data-a="bolt" aria-label="Simulador de circuito">${ICON.bolt}</button><button data-a="pal" aria-label="Paleta de símbolos">${ICON.fn}</button></div></div>
        <h1 class="a-large">Lógica Booleana</h1>
        <div class="b-expr"><button class="b-trash" data-a="clear" aria-label="Borrar">${ICON.trash}</button>
          <input class="a-in mono" data-fid="e" value="${esc(st.expr)}" placeholder="Ej: A⊼B" autocomplete="off" autocapitalize="none" spellcheck="false"></div>
        ${st.paleta ? `<div class="pal">${PALETA.map((s) => `<button data-s="${s}">${s}</button>`).join('')}</div>` : ''}
        <div class="b-vars">${nm.map((v) => `<span class="vchip">${esc(v)}</span>`).join('')}${nm.length ? `<button class="vm" data-a="rm" aria-label="Quitar variable">${ICON.minus}</button>` : ''}${nm.length < 5 ? `<button class="vp" data-a="add" aria-label="Agregar variable">${ICON.plus}</button>` : ''}</div>
        <div class="a-seg four" role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${i}" aria-selected="${st.tab === i}">${t}</button>`).join('')}</div>
        <div class="b-content">${[tTabla, tMin, tKar, tCirc][st.tab]()}</div></div>`;
      const nc = view.querySelector<HTMLElement>('.b-content'); if (nc) { nc.scrollLeft = sx; nc.scrollTop = sy; }
    });
  }
  function abrirSim() {
    const body = document.createElement('div');
    const paint = () => {
      body.innerHTML = st.circuit ? `<div class="sim-circ">${tCirc()}</div>
        ${st.inputs.map((v, i) => `<div class="ent-row"><span>Entrada ${i + 1}:</span><label class="tg"><span>${v ? 1 : 0}</span><input type="checkbox" data-i="${i}" ${v ? 'checked' : ''}><i></i></label></div>`).join('')}
        <div class="sal"><b>Salida:</b><span class="sv ${st.out ? 'on' : 'off'}">${st.out ? 1 : 0}</span></div>` : '';
      body.querySelectorAll<HTMLInputElement>('input[data-i]').forEach((c) => c.addEventListener('change', () => { st.inputs[Number(c.dataset.i)] = c.checked; st.out = simular(st.circuit!, st.inputs); paint(); }));
    };
    if (st.circuit) { st.inputs = Array(st.inputs.length).fill(false); st.out = simular(st.circuit, st.inputs); }
    const sh = api.sheet({ title: 'Simulador de Circuito', right: [{ label: 'Cerrar', onTap: () => { sh.close(); render(); } }], body });
    paint();
  }
  view.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-s],[data-tab]'); if (!b) return;
    if (b.dataset.tab) { st.tab = Number(b.dataset.tab); render(); return; }
    if (b.dataset.s) { st.expr += b.dataset.s; analizar(); render(); return; }
    switch (b.dataset.a) {
      case 'bolt': abrirSim(); break;
      case 'pal': st.paleta = !st.paleta; render(); break;
      case 'clear': st.expr = ''; st.vars = {}; limpiarTodo(); st.inputs = []; st.out = false; render(); break;
      case 'rm': { const l = names().pop(); if (l) { delete st.vars[l]; evaluar(); render(); } break; }
      case 'add': { if (Object.keys(st.vars).length < 5) { const ex = new Set(Object.keys(st.vars)); for (let a = 65; a < 91; a++) { const L = String.fromCharCode(a); if (!ex.has(L)) { st.vars[L] = false; evaluar(); render(); break; } } } break; }
    }
  });
  view.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.dataset.fid === 'e') { st.expr = t.value; analizar(); render(); } });
  analizar(); render();
}
