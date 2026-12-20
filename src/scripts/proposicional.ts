import { esc, ICON, keepFocus, type Api } from './common';

/* ===== Port literal de las funciones auxiliares de LogicaPredicadosView.swift ===== */
const normCorchetes = (e: string) => e.replace(/\[/g, '(').replace(/\]/g, ')');
function quitarParen(expresion: string): string {
  let expr = normCorchetes(expresion);
  while (expr.startsWith('(') && expr.endsWith(')')) {
    let prof = 0, envuelve = true; const ch = [...expr];
    for (let i = 0; i < ch.length; i++) {
      if (ch[i] === '(') prof++;
      else if (ch[i] === ')') { prof--; if (prof === 0 && i !== ch.length - 1) { envuelve = false; break; } }
    }
    if (envuelve && ch.length > 2) expr = ch.slice(1, -1).join(''); else break;
  }
  return expr;
}
function hayOp(e: string, op: string) { let p = 0; for (const ch of e) { if (ch === '(') p++; else if (ch === ')') p--; else if (p === 0 && ch === op) return true; } return false; }
function dividir(e: string, op: string): string[] {
  const partes: string[] = []; let act = '', p = 0;
  for (const ch of e) {
    if (ch === '(') { p++; act += ch; } else if (ch === ')') { p--; act += ch; }
    else if (p === 0 && ch === op) { partes.push(act); act = ''; } else act += ch;
  }
  partes.push(act); return partes;
}
type Con = 'variable' | 'negacion' | 'conjuncion' | 'disyuncion' | 'xor' | 'implicacion' | 'equivalencia';
function conectivo(orig: string): Con {
  const e = quitarParen(orig); if (!e) return 'variable';
  if (hayOp(e, '↔')) return 'equivalencia'; if (hayOp(e, '→')) return 'implicacion'; if (hayOp(e, '⊕')) return 'xor';
  if (hayOp(e, '∨')) return 'disyuncion'; if (hayOp(e, '∧')) return 'conjuncion'; if (e.startsWith('¬')) return 'negacion';
  return 'variable';
}
const agrupar = (e: string) => (conectivo(e) === 'variable' ? e : `(${e})`);
const sinEsp = (s: string) => s.replace(/ /g, '');
function interiorNegGrupo(p: string): string | null {
  const e = normCorchetes(sinEsp(p)); if (!e.startsWith('¬')) return null;
  const resto = e.slice(1); if (!resto.startsWith('(') || !resto.endsWith(')')) return null;
  const limpio = quitarParen(resto); return limpio === resto ? null : limpio;
}
function separarImp(p: string) {
  const e = quitarParen(sinEsp(p)); const partes = dividir(e, '→'); if (partes.length !== 2) return null;
  return { ant: quitarParen(partes[0]), con: quitarParen(partes[1]) };
}
function descDistrib(p: string) {
  const e = quitarParen(sinEsp(p));
  for (const ext of ['∧', '∨']) {
    if (!hayOp(e, ext)) continue; const ops = dividir(e, ext); if (ops.length !== 2) continue;
    const int = ext === '∧' ? '∨' : '∧';
    for (const [ci, ai] of [[0, 1], [1, 0]]) {
      const comp = quitarParen(ops[ci]);
      if (comp !== ops[ci] && hayOp(comp, int)) { const sp = dividir(comp, int); if (sp.length === 2) return { a: ops[ai], b: sp[0], c: sp[1], ext }; }
    }
  }
  return null;
}
function descImpDisy(p: string) {
  const e = quitarParen(sinEsp(p)); if (!hayOp(e, '∨')) return null;
  const o = dividir(e, '∨'); if (o.length !== 2) return null;
  if (o[0].startsWith('¬')) return { a: o[0].slice(1), b: o[1] };
  if (o[1].startsWith('¬')) return { a: o[1].slice(1), b: o[0] };
  return null;
}
const parBin = (e: string) => (['conjuncion', 'disyuncion', 'xor', 'implicacion', 'equivalencia'].includes(conectivo(e)) ? `(${e})` : e);
function elimImp(ex: string): string {
  const e = quitarParen(sinEsp(ex)); if (!e) return e;
  switch (conectivo(e)) {
    case 'equivalencia': { const p = dividir(e, '↔'); if (p.length !== 2) return e; const a = parBin(elimImp(p[0])), b = parBin(elimImp(p[1])); return `(¬${a}∨${b})∧(¬${b}∨${a})`; }
    case 'implicacion': { const p = dividir(e, '→'); if (p.length !== 2) return e; return `¬${parBin(elimImp(p[0]))}∨${parBin(elimImp(p[1]))}`; }
    case 'xor': { const p = dividir(e, '⊕'); if (p.length < 2) return e; let ac = elimImp(p[0]); for (const s of p.slice(1)) { const a = parBin(ac), b = parBin(elimImp(s)); ac = `(${a}∧¬${b})∨(¬${a}∧${b})`; } return ac; }
    case 'disyuncion': return dividir(e, '∨').map((x) => parBin(elimImp(x))).join('∨');
    case 'conjuncion': return dividir(e, '∧').map((x) => parBin(elimImp(x))).join('∧');
    case 'negacion': return `¬${parBin(elimImp(e.slice(1)))}`;
    default: return e;
  }
}
function empujarNeg(ex: string): string {
  const e = quitarParen(sinEsp(ex)); if (!e) return e;
  switch (conectivo(e)) {
    case 'disyuncion': return dividir(e, '∨').map((x) => parBin(empujarNeg(x))).join('∨');
    case 'conjuncion': return dividir(e, '∧').map((x) => parBin(empujarNeg(x))).join('∧');
    case 'negacion': {
      const rl = quitarParen(e.slice(1));
      if (conectivo(rl) === 'negacion' && rl.startsWith('¬')) return empujarNeg(rl.slice(1));
      switch (conectivo(rl)) {
        case 'conjuncion': return dividir(rl, '∧').map((p) => empujarNeg(`¬${parBin(p)}`)).map(parBin).join('∨');
        case 'disyuncion': return dividir(rl, '∨').map((p) => empujarNeg(`¬${parBin(p)}`)).map(parBin).join('∧');
        default: return `¬${rl}`;
      }
    }
    default: return e;
  }
}
function aplanarMismo(e: string, op: string): string[] {
  const out: string[] = [];
  for (const p of dividir(e, op)) { const l = quitarParen(p); if (hayOp(l, op)) out.push(...aplanarMismo(l, op)); else out.push(l); }
  return out;
}
function aplanarTodo(ex: string): string {
  const e = quitarParen(sinEsp(ex)); if (!e) return e;
  switch (conectivo(e)) {
    case 'disyuncion': return aplanarMismo(e, '∨').map((x) => parBin(aplanarTodo(x))).join('∨');
    case 'conjuncion': return aplanarMismo(e, '∧').map((x) => parBin(aplanarTodo(x))).join('∧');
    case 'negacion': return `¬${parBin(aplanarTodo(e.slice(1)))}`;
    default: return e;
  }
}
const compl = (a: string, b: string) => a === `¬${b}` || b === `¬${a}`;
function sustCompl(ex: string): [string, string] | null {
  const e = quitarParen(sinEsp(ex)); const c = conectivo(e);
  if (c !== 'conjuncion' && c !== 'disyuncion') return null;
  const op = c === 'conjuncion' ? '∧' : '∨'; const o = dividir(e, op); if (o.length <= 1) return null;
  for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) if (compl(o[i], o[j])) {
    const k = c === 'disyuncion' ? 'V' : 'F'; const r = [...o]; r.splice(j, 1); r.splice(i, 1); r.push(k);
    return [r.join(op), c === 'disyuncion' ? 'Tercero Excluido (A∨¬A≡V)' : 'Ley de Contradicción (A∧¬A≡F)'];
  }
  return null;
}
function absorber(ex: string): [string, string] | null {
  const e = quitarParen(sinEsp(ex)); if (e === 'V' || e === 'F') return null;
  const c = conectivo(e); if (c !== 'conjuncion' && c !== 'disyuncion') return null;
  if (c === 'disyuncion') {
    const o = dividir(e, '∨'); if (o.length <= 1) return null;
    if (o.every((x) => x === 'V')) return ['V', 'Idempotencia (V∨V≡V)'];
    if (o.includes('V')) return ['V', 'Dominación (V∨X≡V)'];
    if (o.includes('F')) { const r = o.filter((x) => x !== 'F'); return [r.length ? r.join('∨') : 'F', 'Identidad (F∨X≡X)']; }
    return null;
  }
  const o = dividir(e, '∧'); if (o.length <= 1) return null;
  if (o.every((x) => x === 'F')) return ['F', 'Idempotencia (F∧F≡F)'];
  if (o.includes('F')) return ['F', 'Dominación (F∧X≡F)'];
  if (o.includes('V')) { const r = o.filter((x) => x !== 'V'); return [r.length ? r.join('∧') : 'V', 'Identidad (V∧X≡X)']; }
  return null;
}

/* ===== Evaluador (mismo orden de reducción que la app) ===== */
function evalSimple(entrada: string): string {
  let exp = entrada, guard = 0;
  let m: RegExpExecArray | null;
  while ((m = /¬[01()]|¬[∧∨→↔⊕]/.exec(exp)) && guard++ < 500) {
    const lo = m.index, next = exp[lo + 1]; let neg: string;
    if (next === '1') neg = '0'; else if (next === '0') neg = '1';
    else if (next === '(') {
      let bal = 1, end = lo + 2;
      while (bal !== 0 && end < exp.length) { if (exp[end] === '(') bal++; else if (exp[end] === ')') bal--; end++; }
      const sub = exp.slice(lo + 1, end); const ev = evalSimple(sub); neg = ev === '1' ? '0' : '1';
      exp = exp.slice(0, lo) + neg + exp.slice(end); continue;
    } else neg = '0';
    exp = exp.slice(0, lo) + neg + exp.slice(lo + m[0].length);
  }
  guard = 0;
  while ((m = /\([01∧∨→↔⊕¬]+\)/.exec(exp)) && guard++ < 500) exp = exp.slice(0, m.index) + evalSimple(m[0].slice(1, -1)) + exp.slice(m.index + m[0].length);
  const bin = (re: RegExp, f: (a: boolean, b: boolean) => boolean) => {
    let g = 0, mm: RegExpExecArray | null;
    while ((mm = re.exec(exp)) && g++ < 500) exp = exp.slice(0, mm.index) + (f(mm[0][0] === '1', mm[0][2] === '1') ? '1' : '0') + exp.slice(mm.index + 3);
  };
  bin(/[01]∧[01]/, (a, b) => a && b); bin(/[01]∨[01]/, (a, b) => a || b); bin(/[01]⊕[01]/, (a, b) => a !== b);
  bin(/[01]→[01]/, (a, b) => !a || b); bin(/[01]↔[01]/, (a, b) => a === b);
  return exp;
}
function innermost(e: string): [number, number] | null {
  const st: number[] = [];
  for (let i = 0; i < e.length; i++) {
    if (e[i] === '(') st.push(i);
    else if (e[i] === ')') { const s = st.pop(); if (s !== undefined && !e.slice(s + 1, i).includes('(')) return [s, i + 1]; }
  }
  return null;
}
export function evaluarProp(expresion: string, valores: Record<string, boolean>): boolean {
  let e = normCorchetes(sinEsp(expresion));
  for (const [v, val] of Object.entries(valores)) e = e.split(v).join(val ? '1' : '0');
  let r: [number, number] | null, g = 0;
  while ((r = innermost(e)) && g++ < 500) e = e.slice(0, r[0]) + evalSimple(e.slice(r[0] + 1, r[1] - 1)) + e.slice(r[1]);
  return evalSimple(e) === '1';
}
const variablesDe = (p: string) => [...new Set([...p].filter((c) => /\p{L}/u.test(c) && c === c.toUpperCase() && c !== c.toLowerCase()))].sort();
const combos = (n: number) => (n > 0 ? Array.from({ length: 1 << n }, (_, i) => Array.from({ length: n }, (_, k) => (i & (1 << k)) !== 0)) : []);

function verificar(p: string): [boolean, boolean] {
  const vars = variablesDe(p); if (!vars.length) return [false, false];
  let todosV = true, todosF = true;
  for (const c of combos(vars.length)) {
    const valores = Object.fromEntries(vars.map((v, i) => [v, c[i]]));
    const r = evaluarProp(p, valores); if (!r) todosV = false; if (r) todosF = false;
    if (!todosV && !todosF) break;
  }
  return [todosV, todosF];
}
function detectarTipo(prop: string): string {
  const e = quitarParen(sinEsp(prop)); if (!e) return 'Proposición Compuesta';
  switch (conectivo(e)) {
    case 'equivalencia': return 'Equivalencia Lógica';
    case 'implicacion': { const p = separarImp(e); if (!p) return 'Implicación Simple'; return conectivo(p.ant) !== 'variable' || conectivo(p.con) !== 'variable' ? 'Implicación Compuesta' : 'Implicación Simple'; }
    case 'xor': return dividir(e, '⊕').length > 2 ? 'Disyunción Exclusiva Múltiple' : 'Disyunción Exclusiva';
    case 'disyuncion': { const o = dividir(e, '∨'); if (o.length === 2) { if (descDistrib(e)) return 'Ley Distributiva'; if (descImpDisy(e)) return 'Implicación como Disyunción'; } return o.length > 2 ? 'Disyunción Múltiple' : 'Disyunción'; }
    case 'conjuncion': { const o = dividir(e, '∧'); if (o.length === 2 && descDistrib(e)) return 'Ley Distributiva'; return o.length > 2 ? 'Conjunción Múltiple' : 'Conjunción'; }
    case 'negacion': {
      const interior = e.slice(1); if (interior.startsWith('¬')) return 'Doble Negación';
      const g = interiorNegGrupo(e);
      if (g) { const c = conectivo(g); if (c === 'conjuncion') return 'Ley de De Morgan (Conjunción)'; if (c === 'disyuncion') return 'Ley de De Morgan (Disyunción)'; if (c === 'variable' && g.length === 1) return 'Negación Simple'; return 'Negación Compuesta'; }
      return interior.length === 1 ? 'Negación Simple' : 'Negación Compuesta';
    }
    default: return e.length === 1 && /\p{L}/u.test(e) ? 'Variable Proposicional' : 'Proposición Compuesta';
  }
}
function ecuacion(prop: string, tipo: string): string {
  if (tipo.includes('Tautología')) return `⊨ ${prop} (Tautología)`;
  if (tipo.includes('Contradicción')) return `⊨ ¬(${prop}) (Contradicción)`;
  if (tipo.includes('Ley de De Morgan')) {
    const g = interiorNegGrupo(prop);
    if (g) { const oi = tipo.includes('Disyunción') ? '∨' : '∧'; const p = dividir(g, oi).map(quitarParen); if (p.length === 2) { const oc = oi === '∧' ? '∨' : '∧'; return `¬(${p[0]}${oi}${p[1]}) ≡ (¬${p[0]}${oc}¬${p[1]})`; } }
  } else if (tipo === 'Ley Distributiva') {
    const d = descDistrib(prop); if (d) { const oi = d.ext === '∧' ? '∨' : '∧'; return `${d.a}${d.ext}(${d.b}${oi}${d.c}) ≡ (${d.a}${d.ext}${d.b})${oi}(${d.a}${d.ext}${d.c})`; }
  } else if (tipo === 'Implicación como Disyunción') {
    const d = descImpDisy(prop); if (d) return `${prop} ≡ ${agrupar(d.a)}→${d.b}`;
  } else if (tipo.includes('Implicación')) {
    const p = separarImp(prop); if (p) return `${prop} ≡ ¬${agrupar(p.ant)} ∨ ${agrupar(p.con)}`;
  } else if (tipo.includes('Doble Negación')) { const v = sinEsp(prop).slice(2); return `¬¬${v} ≡ ${v}`; }
  else if (tipo.includes('Disyunción Exclusiva')) {
    const o = dividir(quitarParen(sinEsp(prop)), '⊕').map(quitarParen); if (o.length === 2) return `${o[0]}⊕${o[1]} ≡ (${o[0]}∧¬${o[1]})∨(¬${o[0]}∧${o[1]})`;
  }
  return prop;
}
function demostracion(prop: string, tipo: string): { e: string; r: string }[] {
  const pasos: { e: string; r: string }[] = []; const pl = quitarParen(sinEsp(prop));
  if (tipo.includes('Tautología') || tipo.includes('Contradicción')) {
    let actual = pl; pasos.push({ e: actual, r: 'Original' });
    const add = (nuevo: string, regla: string) => { const n = quitarParen(nuevo); if (n !== actual) { actual = n; pasos.push({ e: actual, r: regla }); } };
    add(elimImp(actual), 'Equivalencia de Implicación/Bicondicional');
    add(empujarNeg(actual), 'Ley de De Morgan / Doble Negación');
    add(aplanarTodo(actual), 'Ley Asociativa/Conmutativa');
    let it = 0, x: [string, string] | null;
    while (it < 12 && (x = sustCompl(actual))) { add(x[0], x[1]); it++; }
    it = 0; while (it < 12 && (x = absorber(actual))) { add(x[0], x[1]); it++; }
    if (actual !== 'V' && actual !== 'F') pasos.push({ e: tipo.includes('Tautología') ? 'V' : 'F', r: 'Verificado por tabla de verdad' });
  } else if (tipo.includes('Ley de De Morgan') && interiorNegGrupo(pl)) {
    const oi = tipo.includes('Disyunción') ? '∨' : '∧'; const p = dividir(interiorNegGrupo(pl)!, oi).map(quitarParen);
    if (p.length === 2) { const oc = oi === '∧' ? '∨' : '∧'; pasos.push({ e: `¬(${p[0]}${oi}${p[1]})`, r: 'Original' }, { e: `¬${p[0]} ${oc} ¬${p[1]}`, r: oi === '∧' ? 'De Morgan (Conjunción)' : 'De Morgan (Disyunción)' }); }
  } else if (tipo === 'Ley Distributiva' && descDistrib(pl)) {
    const d = descDistrib(pl)!; const oi = d.ext === '∧' ? '∨' : '∧';
    pasos.push({ e: `${d.a}${d.ext}(${d.b}${oi}${d.c})`, r: 'Original' }, { e: `(${d.a}${d.ext}${d.b})${oi}(${d.a}${d.ext}${d.c})`, r: 'Ley Distributiva' });
  } else if (tipo === 'Implicación como Disyunción' && descImpDisy(pl)) {
    const d = descImpDisy(pl)!; pasos.push({ e: `¬${d.a}∨${d.b}`, r: 'Original' }, { e: `${agrupar(d.a)}→${d.b}`, r: 'Equivalencia Implicación' });
  } else if (tipo.includes('Implicación') && separarImp(pl)) {
    const p = separarImp(pl)!; pasos.push({ e: `${p.ant}→${p.con}`, r: 'Original' }, { e: `¬${agrupar(p.ant)} ∨ ${p.con}`, r: 'Equivalencia Implicación' });
  } else if (tipo.includes('Doble Negación')) { const v = pl.slice(2); pasos.push({ e: `¬¬${v}`, r: 'Original' }, { e: v, r: 'Doble Negación' }); }
  else if (tipo.includes('Conjunción')) { pasos.push({ e: dividir(pl, '∧').join('∧'), r: 'Original' }, { e: 'Verdadera solo si todas las partes son verdaderas', r: 'Def. Conjunción' }); }
  else if (tipo.includes('Disyunción Exclusiva')) {
    const o = dividir(pl, '⊕').map(quitarParen); pasos.push({ e: o.join('⊕'), r: 'Original' });
    if (o.length === 2) pasos.push({ e: `(${o[0]}∧¬${o[1]})∨(¬${o[0]}∧${o[1]})`, r: 'Equivalencia Disyunción Exclusiva' });
    pasos.push({ e: 'Verdadera solo cuando un número impar de partes son verdaderas (para 2: valores diferentes)', r: 'Def. Disyunción Exclusiva' });
  } else if (tipo.includes('Disyunción')) { pasos.push({ e: dividir(pl, '∨').join('∨'), r: 'Original' }, { e: 'Falsa solo si todas las partes son falsas', r: 'Def. Disyunción' }); }
  else if (tipo === 'Equivalencia Lógica') { pasos.push({ e: dividir(pl, '↔').join('↔'), r: 'Original' }, { e: 'Verdadera cuando ambos lados tienen el mismo valor', r: 'Def. Equivalencia' }); }
  else if (tipo.includes('Negación')) { const s = pl.slice(1); pasos.push({ e: `¬${s}`, r: 'Original' }, { e: `Invierte el valor de verdad de ${s}`, r: 'Def. Negación' }); }
  if (!pasos.length) pasos.push({ e: prop, r: 'Proposición atómica' });
  return pasos;
}

/* ===== Vista ===== */
const SIMBOLOS = ['∧', '∨', '⊕', '→', '↔', '¬', '(', ')', '[', ']', 'P', 'Q', 'R', 'S', 'T'];
export function mountProp(view: HTMLElement, api: Api) {
  const st = { prop: '(P ∧ Q) → R', tipo: '', simbolos: false, hist: [] as string[] };
  function analizar() {
    if (!st.prop) { st.tipo = ''; return; }
    const [t, c] = verificar(st.prop);
    st.tipo = t ? 'Tautología' : c ? 'Contradicción' : detectarTipo(st.prop);
    const entrada = `${st.prop} → ${st.tipo}`; if (!st.hist.includes(entrada)) st.hist.push(entrada);
  }
  const tipoFmt = () => (st.tipo.includes('Tautología') ? '🔍 Es una Tautología (siempre V)' : st.tipo.includes('Contradicción') ? '🔍 Es una Contradicción (siempre F)' : `🔍 ${st.tipo}`);
  function tabla(): string {
    const vars = variablesDe(st.prop);
    if (!vars.length) return `<div class="viz"><h3 class="viz-h">Tabla de Verdad</h3><p class="gray c">Ingrese una proposición válida</p></div>`;
    const n = vars.length, w = Math.max(150, st.prop.length * 10);
    const color = st.tipo.includes('Tautología') ? SY.green : st.tipo.includes('Contradicción') ? SY.red : 'inherit';
    const rows = Array.from({ length: 1 << n }, (_, i) => {
      const vals = Object.fromEntries(vars.map((v, k) => [v, (i & (1 << (n - 1 - k))) === 0]));
      const fin = evaluarProp(st.prop, vals);
      return `<tr class="${i % 2 ? 'o' : 'e'}">${vars.map((v) => `<td>${vals[v] ? 'V' : 'F'}</td>`).join('')}<td class="fin" style="min-width:${w}px;color:${color}">${fin ? 'V' : 'F'}</td></tr>`;
    }).join('');
    return `<div class="viz"><h3 class="viz-h">Tabla de Verdad</h3><div class="tt2"><table><thead><tr>${vars.map((v) => `<th>${v}</th>`).join('')}<th style="min-width:${w}px">${esc(st.prop)}</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }
  const SY = { green: '#34C759', red: '#FF3B30' };
  function teorema(): string {
    if (!st.prop) return `<div class="viz"><h3 class="viz-h">Teorema y Demostración</h3><p class="gray c">Ingrese una proposición para ver el teorema</p></div>`;
    const teo = st.tipo.includes('Tautología') ? `⊨ ${st.prop} (Tautología: siempre verdadera)` : st.tipo.includes('Contradicción') ? `⊨ ¬(${st.prop}) (Contradicción: siempre falsa)` : ecuacion(st.prop, st.tipo);
    return `<div class="viz"><h3 class="viz-h">Teorema y Demostración</h3>
      <h4 class="blue-h">Teorema:</h4><div class="mono-box blue">${esc(teo)}</div>
      <h4 class="green-h">Demostración:</h4><div class="mono-box green">${demostracion(st.prop, st.tipo).map((p) => `<div class="paso"><div>${esc(p.e)}</div><small>/${esc(p.r)}</small></div>`).join('')}</div></div>`;
  }
  function render() {
    keepFocus(view, () => {
      const bg = st.tipo.includes('Tautología') ? 'rgba(52,199,89,.2)' : st.tipo.includes('Contradicción') ? 'rgba(255,59,48,.2)' : 'rgba(0,122,255,.2)';
      const eqBg = st.tipo.includes('Tautología') ? 'rgba(52,199,89,.1)' : st.tipo.includes('Contradicción') ? 'rgba(255,59,48,.1)' : 'rgba(0,122,255,.1)';
      view.innerHTML = `<div class="a-page">
        <button class="a-back" data-act="home" aria-label="Volver">‹</button>
        <h1 class="a-large">Lógica Proposicional</h1>
        <div class="a-hdr3"><button class="a-ico" data-a="hist" aria-label="Historial">${ICON.clock}</button><b>Lógica Proposicional</b><button class="a-ico" data-a="sim" aria-label="Símbolos">${ICON.fn}</button></div>
        <input class="a-in" data-fid="p" value="${esc(st.prop)}" placeholder="Ej: (P ∧ Q) → R" autocomplete="off" spellcheck="false" autocapitalize="off">
        ${st.simbolos ? `<div class="symkb">${SIMBOLOS.map((s) => `<button data-s="${s}">${s}</button>`).join('')}</div>` : ''}
        ${st.tipo ? `<div class="p-res" style="background:${bg}">${esc(tipoFmt())}</div>` : ''}
        <button class="a-btn red" data-a="limpiar">Limpiar</button>
        <div class="p-viz">${tabla()}
          <div class="viz"><h3 class="viz-h">Representación Formal</h3><div class="mono-box" style="background:${eqBg}">${esc(ecuacion(st.prop, st.tipo))}</div></div>
          ${teorema()}</div></div>`;
    });
  }
  function abrirHistorial() {
    let edit = false; const body = document.createElement('div');
    const sh = api.sheet({ title: 'Historial', left: { label: 'Cerrar', onTap: () => sh.close() },
      right: [{ label: 'Editar', onTap: () => { edit = !edit; paint(); } }, { label: 'Borrar', onTap: () => { st.hist = []; paint(); } }], body });
    function paint() {
      body.innerHTML = `<ul class="a-list">${[...st.hist].reverse().map((h, k) => `<li>${edit ? `<button class="del-minus" data-k="${st.hist.length - 1 - k}" aria-label="Eliminar">${ICON.minusCircle}</button>` : ''}<span>${esc(h)}</span></li>`).join('')}</ul>`;
      body.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.addEventListener('click', () => { st.hist.splice(Number(b.dataset.k), 1); paint(); }));
    }
    paint();
  }
  view.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a],[data-s]'); if (!b) return;
    if (b.dataset.s) { st.prop += b.dataset.s; analizar(); render(); return; }
    if (b.dataset.a === 'hist') abrirHistorial();
    else if (b.dataset.a === 'sim') { st.simbolos = !st.simbolos; render(); }
    else if (b.dataset.a === 'limpiar') { st.prop = ''; st.tipo = ''; render(); }
  });
  view.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.dataset.fid === 'p') { st.prop = t.value; analizar(); render(); } });
  analizar(); render();
}
