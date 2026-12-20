// Lógica pura de LogicApp (sin DOM): conjuntos, expresiones, Quine–McCluskey y Karnaugh.

export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/* ====================== CONJUNTOS ====================== */
export const OPERACIONES = [
  'Unión', 'Intersección', 'Diferencia', 'Complemento',
  'Ley de Morgan 1', 'Ley de Morgan 2', 'Doble Negación',
  'Conmutativa Unión', 'Conmutativa Intersección',
  'Asociativa Unión', 'Asociativa Intersección',
  'Idempotencia Unión', 'Idempotencia Intersección',
  'Contradicción', 'Distributiva Unión', 'Distributiva Intersección',
];

export const limpiar = (t: string) =>
  new Set(t.split(',').map((x) => x.trim()).filter((x) => x.length));

const U = (a: Set<string>, b: Set<string>) => new Set([...a, ...b]);
const I = (a: Set<string>, b: Set<string>) => new Set([...a].filter((x) => b.has(x)));
const D = (a: Set<string>, b: Set<string>) => new Set([...a].filter((x) => !b.has(x)));

export function ordenar(s: Set<string>): string[] {
  const arr = [...s];
  const num = arr.every((x) => x !== '' && !isNaN(Number(x)));
  return num ? arr.sort((a, b) => Number(a) - Number(b)) : arr.sort((a, b) => a.localeCompare(b, 'es'));
}
export const fmt = (s: Set<string>) => (s.size ? `{${ordenar(s).join(', ')}}` : '∅');

export function calcularConjuntos(op: string, textos: string[], universo: string) {
  const sets = textos.map(limpiar);
  const uni = limpiar(universo);
  const E = new Set<string>();
  const n = sets.length;
  const c = (i: number) => `C${i + 1}`;
  const all = (sym: string) => sets.map((_, i) => c(i)).join(` ${sym} `);
  let r: Set<string> = E;
  let label = '';
  if (!n) return { r: E, label: '' };
  switch (op) {
    case 'Unión': r = sets.reduce((a, b) => U(a, b), new Set<string>()); label = all('∪'); break;
    case 'Intersección': r = sets.reduce((a, b) => I(a, b), sets[0]); label = all('∩'); break;
    case 'Diferencia': r = n >= 2 ? D(sets[0], sets[1]) : E; label = 'C1 − C2'; break;
    case 'Complemento': r = D(uni, sets[0]); label = 'C1ᶜ'; break;
    case 'Ley de Morgan 1': r = n >= 2 ? D(uni, U(sets[0], sets[1])) : E; label = '(C1 ∪ C2)ᶜ'; break;
    case 'Ley de Morgan 2': r = n >= 2 ? D(uni, I(sets[0], sets[1])) : E; label = '(C1 ∩ C2)ᶜ'; break;
    case 'Doble Negación': r = D(uni, D(uni, sets[0])); label = '(C1ᶜ)ᶜ'; break;
    case 'Conmutativa Unión': r = n >= 2 ? U(sets[1], sets[0]) : sets[0]; label = 'C2 ∪ C1'; break;
    case 'Conmutativa Intersección': r = n >= 2 ? I(sets[1], sets[0]) : sets[0]; label = 'C2 ∩ C1'; break;
    case 'Asociativa Unión':
      r = n >= 3 ? U(U(sets[0], sets[1]), sets[2]) : n >= 2 ? U(sets[0], sets[1]) : sets[0];
      label = n >= 3 ? '(C1 ∪ C2) ∪ C3' : 'C1 ∪ C2'; break;
    case 'Asociativa Intersección':
      r = n >= 3 ? I(I(sets[0], sets[1]), sets[2]) : n >= 2 ? I(sets[0], sets[1]) : sets[0];
      label = n >= 3 ? '(C1 ∩ C2) ∩ C3' : 'C1 ∩ C2'; break;
    case 'Idempotencia Unión': r = U(sets[0], sets[0]); label = 'C1 ∪ C1'; break;
    case 'Idempotencia Intersección': r = I(sets[0], sets[0]); label = 'C1 ∩ C1'; break;
    case 'Contradicción':
      r = sets.reduce((acc, s) => U(acc, I(s, D(uni, s))), new Set<string>()); label = 'C ∩ Cᶜ'; break;
    case 'Distributiva Unión':
      r = n >= 3 ? U(sets[0], I(sets[1], sets[2])) : E; label = 'C1 ∪ (C2 ∩ C3)'; break;
    case 'Distributiva Intersección':
      r = n >= 3 ? I(sets[0], U(sets[1], sets[2])) : E; label = 'C1 ∩ (C2 ∪ C3)'; break;
  }
  return { r, label };
}

/* ====================== EXPRESIONES ====================== */
export type Ast =
  | { t: 'var'; n: string }
  | { t: 'const'; v: boolean }
  | { t: 'not'; a: Ast }
  | { t: 'bin'; op: 'and' | 'or' | 'xor' | 'imp' | 'iff'; a: Ast; b: Ast };

type Tok = string; // 'and' 'or' 'xor' 'not' 'imp' 'iff' '(' ')' '0' '1' 'v:X'

function tokenize(src: string): Tok[] {
  const s = src.replace(/\s+/g, '');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (s.startsWith('<->', i) || s.startsWith('<=>', i)) { out.push('iff'); i += 3; continue; }
    if (s.startsWith('->', i) || s.startsWith('=>', i)) { out.push('imp'); i += 2; continue; }
    if (c === '∧' || c === '&') out.push('and');
    else if (c === '∨' || c === '|') out.push('or');
    else if (c === '⊕' || c === '^') out.push('xor');
    else if (c === '¬' || c === '~' || c === '!') out.push('not');
    else if (c === '→') out.push('imp');
    else if (c === '↔') out.push('iff');
    else if (c === '(' || c === ')') out.push(c);
    else if (c === '0' || c === '1') out.push(c);
    else if (/[A-Za-z]/.test(c)) out.push('v:' + c.toUpperCase());
    else throw new Error(`Símbolo no válido: «${c}»`);
    i++;
  }
  return out;
}

export function parse(src: string): Ast {
  if (!src.trim()) throw new Error('Escribe una expresión.');
  const tk = tokenize(src);
  let p = 0;
  const peek = () => tk[p];
  const eat = () => tk[p++];
  const fail = () => { throw new Error('La expresión no es válida. Revisa los paréntesis y los operadores.'); };
  const lvl: Array<[string[], boolean]> = [[['iff'], false], [['imp'], true], [['or'], false], [['xor'], false], [['and'], false]];
  function bin(level: number): Ast {
    if (level >= lvl.length) return un();
    const [ops, right] = lvl[level];
    let left = bin(level + 1);
    while (ops.includes(peek())) {
      const op = eat() as 'and';
      const rhs = right ? bin(level) : bin(level + 1);
      left = { t: 'bin', op, a: left, b: rhs };
    }
    return left;
  }
  function un(): Ast {
    const t = peek();
    if (t === 'not') { eat(); return { t: 'not', a: un() }; }
    if (t === '(') { eat(); const e = bin(0); if (eat() !== ')') fail(); return e; }
    if (t === '0' || t === '1') { eat(); return { t: 'const', v: t === '1' }; }
    if (t && t.startsWith('v:')) { eat(); return { t: 'var', n: t.slice(2) }; }
    return fail() as never;
  }
  const ast = bin(0);
  if (p < tk.length) fail();
  return ast;
}

export function variables(a: Ast, acc = new Set<string>()): string[] {
  if (a.t === 'var') acc.add(a.n);
  else if (a.t === 'not') variables(a.a, acc);
  else if (a.t === 'bin') { variables(a.a, acc); variables(a.b, acc); }
  return [...acc].sort();
}

export function evalAst(a: Ast, env: Record<string, boolean>): boolean {
  switch (a.t) {
    case 'var': return !!env[a.n];
    case 'const': return a.v;
    case 'not': return !evalAst(a.a, env);
    case 'bin': {
      const x = evalAst(a.a, env), y = evalAst(a.b, env);
      return a.op === 'and' ? x && y : a.op === 'or' ? x || y : a.op === 'xor' ? x !== y : a.op === 'imp' ? !x || y : x === y;
    }
  }
}

/** Filas de verdad. desc=true → empieza por todo verdadero (estilo V/F). */
export function tabla(a: Ast, vars: string[], desc: boolean) {
  const n = vars.length;
  const rows: { env: Record<string, boolean>; val: boolean; idx: number }[] = [];
  for (let k = 0; k < 1 << n; k++) {
    const idx = desc ? (1 << n) - 1 - k : k;
    const env: Record<string, boolean> = {};
    vars.forEach((v, i) => (env[v] = !!(idx & (1 << (n - 1 - i)))));
    rows.push({ env, val: evalAst(a, env), idx });
  }
  return rows;
}

/* ====================== QUINE–McCLUSKEY ====================== */
export function minimizar(minterms: number[], n: number): string[] {
  if (!minterms.length) return [];
  const pad = (m: number) => m.toString(2).padStart(n, '0');
  let cur = new Set(minterms.map(pad));
  const primes = new Set<string>();
  while (cur.size) {
    const next = new Set<string>();
    const used = new Set<string>();
    const arr = [...cur];
    for (let i = 0; i < arr.length; i++)
      for (let j = i + 1; j < arr.length; j++) {
        let diff = -1;
        for (let k = 0; k < n; k++) if (arr[i][k] !== arr[j][k]) { if (diff >= 0) { diff = -2; break; } diff = k; }
        if (diff >= 0) { next.add(arr[i].slice(0, diff) + '-' + arr[i].slice(diff + 1)); used.add(arr[i]); used.add(arr[j]); }
      }
    arr.forEach((x) => !used.has(x) && primes.add(x));
    cur = next;
  }
  const covers = (imp: string, m: number) => [...imp].every((ch, k) => ch === '-' || ch === pad(m)[k]);
  const pr = [...primes];
  const chosen = new Set<string>();
  let left = new Set(minterms);
  minterms.forEach((m) => {
    const c = pr.filter((p) => covers(p, m));
    if (c.length === 1) chosen.add(c[0]);
  });
  chosen.forEach((p) => (left = new Set([...left].filter((m) => !covers(p, m)))));
  while (left.size) {
    let best = pr[0], bc = -1;
    pr.forEach((p) => { const c = [...left].filter((m) => covers(p, m)).length; if (c > bc) { bc = c; best = p; } });
    chosen.add(best);
    left = new Set([...left].filter((m) => !covers(best, m)));
  }
  return [...chosen];
}

export function sop(imps: string[], vars: string[], minterms: number, total: number): string {
  if (!minterms) return '0';
  if (minterms === total) return '1';
  return imps
    .map((p) => [...p].map((ch, i) => (ch === '1' ? vars[i] : ch === '0' ? '~' + vars[i] : '')).filter(Boolean).join(' & '))
    .join(' | ');
}

/* ====================== KARNAUGH ====================== */
const GRAY2 = ['0', '1'];
const GRAY4 = ['00', '01', '11', '10'];

export function karnaughHtml(vars: string[], f: (env: Record<string, boolean>) => boolean): string {
  const n = vars.length;
  if (n < 2 || n > 4) return `<p class="note">El mapa de Karnaugh funciona con 2 a 4 variables. Tu expresión tiene ${n}.</p>`;
  const rv = vars.slice(0, Math.floor(n / 2)), cv = vars.slice(Math.floor(n / 2));
  const rg = rv.length === 1 ? GRAY2 : GRAY4, cg = cv.length === 1 ? GRAY2 : GRAY4;
  const cell = (r: string, c: string) => {
    const env: Record<string, boolean> = {};
    [...r].forEach((b, i) => (env[rv[i]] = b === '1'));
    [...c].forEach((b, i) => (env[cv[i]] = b === '1'));
    return f(env);
  };
  let h = `<div class="kmap" style="--cols:${cg.length}"><div class="kcorner">${rv.join('')}\\${cv.join('')}</div>`;
  cg.forEach((c) => (h += `<div class="khead">${c}</div>`));
  rg.forEach((r) => {
    h += `<div class="khead">${r}</div>`;
    cg.forEach((c) => (h += `<div class="kcell${cell(r, c) ? ' on' : ''}">${cell(r, c) ? 1 : 0}</div>`));
  });
  return h + '</div>';
}
