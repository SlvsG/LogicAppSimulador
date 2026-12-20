import { esc, SYS, ICON, ordenar, keepFocus, type Api } from './common';
import { OPERACIONES, limpiar, calcularConjuntos } from './logic';

type S = Set<string>;
const U = (a: S, b: S) => new Set([...a, ...b]);
const I = (a: S, b: S) => new Set([...a].filter((x) => b.has(x)));
const D = (a: S, b: S) => new Set([...a].filter((x) => !b.has(x)));
const fmt = (s: S) => (s.size ? `{${ordenar(s).join(', ')}}` : '∅');
const COLORS = [SYS.blue, SYS.green, SYS.orange, SYS.purple, SYS.pink, SYS.yellow];
const NOMBRES = ['A', 'B', 'C', 'D', 'E', 'F'];
const nombreConjunto = (i: number) => (i < NOMBRES.length ? NOMBRES[i] : `C${i + 1}`);

/* ================= Ecuación formal (idéntica a EcuacionFormalView) ================= */
function ecuacionTexto(op: string, c: string[]): string {
  const n = c.length;
  switch (op) {
    case 'Unión': return n >= 2 ? `A ∪ B = {x | x ∈ A ∨ x ∈ B} = ${c[0]} ∪ ${c[1]}` : 'A ∪ B = {x | x ∈ A ∨ x ∈ B}';
    case 'Intersección': return n >= 2 ? `A ∩ B = {x | x ∈ A ∧ x ∈ B} = ${c[0]} ∩ ${c[1]}` : 'A ∩ B = {x | x ∈ A ∧ x ∈ B}';
    case 'Diferencia': return n >= 2 ? `A ∖ B = {x | x ∈ A ∧ x ∉ B} = ${c[0]} ∖ ${c[1]}` : 'A ∖ B = {x | x ∈ A ∧ x ∉ B}';
    case 'Complemento': return n >= 1 ? `A' = {x | x ∉ A ∧ x ∈ U} = ${c[0]}'` : "A' = {x | x ∉ A ∧ x ∈ U}";
    case 'Ley de Morgan 1': return n >= 2 ? `¬(A ∪ B) = ¬A ∩ ¬B = ¬(${c[0]} ∪ ${c[1]}) = ¬${c[0]} ∩ ¬${c[1]}` : '¬(A ∪ B) = ¬A ∩ ¬B';
    case 'Ley de Morgan 2': return n >= 2 ? `¬(A ∩ B) = ¬A ∪ ¬B = ¬(${c[0]} ∩ ${c[1]}) = ¬${c[0]} ∪ ¬${c[1]}` : '¬(A ∩ B) = ¬A ∪ ¬B';
    case 'Doble Negación': return n >= 1 ? `¬¬A = A = ¬¬${c[0]} = ${c[0]}` : '¬¬A = A';
    case 'Conmutativa Unión': return n >= 2 ? `A ∪ B = B ∪ A = ${c[0]} ∪ ${c[1]} = ${c[1]} ∪ ${c[0]}` : 'A ∪ B = B ∪ A';
    case 'Conmutativa Intersección': return n >= 2 ? `A ∩ B = B ∩ A = ${c[0]} ∩ ${c[1]} = ${c[1]} ∩ ${c[0]}` : 'A ∩ B = B ∩ A';
    case 'Asociativa Unión': return n >= 3 ? `(A ∪ B) ∪ C = A ∪ (B ∪ C) = (${c[0]} ∪ ${c[1]}) ∪ ${c[2]} = ${c[0]} ∪ (${c[1]} ∪ ${c[2]})` : '(A ∪ B) ∪ C = A ∪ (B ∪ C)';
    case 'Asociativa Intersección': return n >= 3 ? `(A ∩ B) ∩ C = A ∩ (B ∩ C) = (${c[0]} ∩ ${c[1]}) ∩ ${c[2]} = ${c[0]} ∩ (${c[1]} ∩ ${c[2]})` : '(A ∩ B) ∩ C = A ∩ (B ∩ C)';
    case 'Idempotencia Unión': return n >= 1 ? `A ∪ A = A = ${c[0]} ∪ ${c[0]} = ${c[0]}` : 'A ∪ A = A';
    case 'Idempotencia Intersección': return n >= 1 ? `A ∩ A = A = ${c[0]} ∩ ${c[0]} = ${c[0]}` : 'A ∩ A = A';
    case 'Contradicción': return n >= 1 ? `A ∩ ¬A = ∅ = ${c[0]} ∩ ¬${c[0]} = ∅` : 'A ∩ ¬A = ∅';
    case 'Distributiva Unión': return n >= 3 ? `A ∪ (B ∩ C) = (A ∪ B) ∩ (A ∪ C) = ${c[0]} ∪ (${c[1]} ∩ ${c[2]}) = (${c[0]} ∪ ${c[1]}) ∩ (${c[0]} ∪ ${c[2]})` : 'A ∪ (B ∩ C) = (A ∪ B) ∩ (A ∪ C)';
    case 'Distributiva Intersección': return n >= 3 ? `A ∩ (B ∪ C) = (A ∩ B) ∪ (A ∩ C) = ${c[0]} ∩ (${c[1]} ∪ ${c[2]}) = (${c[0]} ∩ ${c[1]}) ∪ (${c[0]} ∩ ${c[2]})` : 'A ∩ (B ∪ C) = (A ∩ B) ∪ (A ∩ C)';
    default: return op;
  }
}

/* ================= Tabla de pertenencia ================= */
function tablaPertenencia(conj: S[], res: S, op: string, uni: S): string {
  const elementos = op === 'Complemento' ? ordenar(uni) : ordenar(conj.reduce((a, s) => U(a, s), new Set<string>()));
  const col = (head: string, cells: string[], w: number) =>
    `<div class="tp-col" style="width:${w}px"><b>${head}</b>${cells.map((c) => `<span>${c}</span>`).join('')}</div>`;
  return `<div class="viz"><h3 class="viz-h">Tabla de Pertenencia</h3><div class="tp-scroll"><div class="tp">
    ${col('Elemento', elementos.map(esc), 70)}
    ${conj.map((s, i) => col(`∈ ${i + 1}`, elementos.map((e) => (s.has(e) ? '✓' : '✗')), 50)).join('')}
    ${col('Resultado', elementos.map((e) => (res.has(e) ? '✓' : '✗')), 70)}
  </div></div></div>`;
}

/* ================= Diagrama de Venn (port de DiagramaVennView) ================= */
function vennSvg(conj: S[], res: S, op: string, uni: S): string {
  const CS = 120, FS = 10, ES = 20, MAXC = 6;
  const unionConj = conj.reduce((a, s) => U(a, s), new Set<string>());
  const dominio = op === 'Complemento' ? U(uni, unionConj) : U(U(uni, unionConj), res);
  const ordered = ordenar(dominio);
  const show = ordered.length > 20 ? ordered.slice(0, 20) : ordered;
  const warn = dominio.size > 20;
  const fuera = show.filter((e) => !conj.some((s) => s.has(e)));
  const total = Math.min(conj.length, MAXC);
  const contiene = (e: string) => conj.map((s, i) => (s.has(e) ? i : -1)).filter((i) => i >= 0);
  const ang = (i: number) => i * ((2 * Math.PI) / total) - Math.PI / 2;
  const avg = (idxs: number[]) => {
    const as = idxs.map(ang);
    return Math.atan2(as.reduce((s, a) => s + Math.sin(a), 0) / as.length, as.reduce((s, a) => s + Math.cos(a), 0) / as.length);
  };
  const polar = (a: number, d: number) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d });
  const enCirculo = (e: string, grupo: string[], d: number) => {
    const idx = grupo.indexOf(e); if (idx < 0) return { x: 0, y: 0 };
    return polar((idx / Math.max(grupo.length, 1)) * 2 * Math.PI, d);
  };
  const posUnion = (idxs: number[]) => polar(avg(idxs), CS * 0.4);
  const clave = (e: string, enRes: boolean): string => {
    const sc = contiene(e);
    if (enRes) {
      if (op === 'Unión' && sc.length > 0) return `union-${sc.join('_')}`;
      if (op === 'Intersección') return sc.length === conj.length ? 'interseccion-total' : `union-${sc.join('_')}`;
      if (op === 'Diferencia' && sc.length === 1 && sc[0] === 0) return 'diferencia';
      if (op === 'Complemento') return 'complemento';
    }
    return sc.length === 0 ? 'fuera' : `miembros-${sc.join('_')}`;
  };
  const grupos: Record<string, string[]> = {};
  show.forEach((e) => { const k = clave(e, res.has(e)); (grupos[k] ||= []).push(e); });
  const ancla = (e: string, enRes: boolean) => {
    const sc = contiene(e);
    if (enRes) {
      if (op === 'Unión' && sc.length > 0) return posUnion(sc);
      if (op === 'Intersección') return sc.length === conj.length ? { x: 0, y: 0 } : posUnion(sc);
      if (op === 'Diferencia' && sc.length === 1 && sc[0] === 0) return polar(-Math.PI / 2, CS * 0.4);
      if (op === 'Complemento') return enCirculo(e, ordenar(res), CS * 0.95);
    }
    if (!sc.length) return enCirculo(e, fuera, CS * 0.95);
    if (sc.length > 1) return polar(avg(sc), CS * 0.2);
    return polar(ang(sc[0]), CS * 0.6);
  };
  const jitter = (e: string, enRes: boolean) => {
    const k = clave(e, enRes);
    if (k === 'fuera' || k === 'complemento') return { x: 0, y: 0 };
    const g = grupos[k] || [e]; const idx = g.indexOf(e);
    if (idx < 0 || g.length <= 1) return { x: 0, y: 0 };
    const anillo = Math.floor(idx / 6), pos = idx % 6, enEste = Math.min(6, g.length - anillo * 6);
    return polar((pos / Math.max(enEste, 1)) * 2 * Math.PI, (anillo + 1) * 15);
  };
  const elemento = (e: string, x: number, y: number, dest: boolean, enConj: boolean) => {
    const size = enConj ? ES : ES * 0.8;
    const fill = dest ? SYS.red : enConj ? 'rgba(0,122,255,.7)' : 'rgba(142,142,147,.7)';
    return `<g><circle cx="${x}" cy="${y}" r="${size / 2}" fill="${fill}" stroke="#fff" stroke-width="1"/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="${FS}" font-weight="700" fill="#fff">${esc(e)}</text></g>`;
  };
  const circOff = (i: number) => (total > 1 ? polar(ang(i), (CS / 2) * 0.8) : { x: 0, y: 0 });
  const labOff = (i: number) => (total > 1 ? polar(ang(i), (CS / 2) * 0.8 + CS / 2 + 15) : { x: 0, y: -CS / 2 - 20 });
  let s = `<rect x="${-CS * 1.1}" y="${-CS * 1.1}" width="${CS * 2.2}" height="${CS * 2.2}" rx="8" fill="rgba(142,142,147,.08)" stroke="rgba(142,142,147,.4)"/>`;
  if (op === 'Contradicción') {
    const c1 = CS * 0.95, setA = conj[0] || new Set<string>();
    const compA = D(uni, setA);
    const dA = ordenar(setA);
    const dC = ordenar(show.filter((e) => compA.has(e)));
    s += `<circle r="${c1 / 2}" fill="${COLORS[0]}26" stroke="${COLORS[0]}" stroke-width="2.5"/>`;
    s += `<circle r="${(CS * 1.9) / 2}" fill="none" stroke="${SYS.red}" stroke-width="2" stroke-dasharray="6 4"/>`;
    dA.forEach((e) => { const p = enCirculo(e, dA, c1 * 0.32); s += elemento(e, p.x, p.y, false, true); });
    dC.forEach((e) => { const p = enCirculo(e, dC, CS * 1.05); s += elemento(e, p.x, p.y, false, false); });
    s += `<circle cx="0" cy="${c1 / 2 + 4}" r="12" fill="#fff"/><text x="0" y="${c1 / 2 + 4 + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="${SYS.red}">∅</text>`;
    s += `<text x="0" y="${-c1 / 2 - 20 + 4}" text-anchor="middle" font-size="${FS + 2}" font-weight="700" fill="${COLORS[0]}">A</text>`;
    s += `<text x="0" y="${(CS * 1.9) / 2 + 16 + 4}" text-anchor="middle" font-size="${FS + 2}" font-weight="700" fill="${SYS.red}">¬A</text>`;
  } else {
    for (let i = 0; i < total; i++) {
      const o = circOff(i), col = COLORS[i % 6];
      s += `<circle cx="${o.x}" cy="${o.y}" r="${CS / 2}" fill="${col}26" stroke="${col}" stroke-width="2.5"/>`;
    }
    show.forEach((e) => {
      const enRes = res.has(e), enConj = conj.some((x) => x.has(e));
      const a = ancla(e, enRes), j = jitter(e, enRes);
      s += elemento(e, a.x + j.x, a.y + j.y, enRes, enConj);
    });
    for (let i = 0; i < total; i++) {
      const o = labOff(i);
      s += `<text x="${o.x}" y="${o.y + 4}" text-anchor="middle" font-size="${FS + 2}" font-weight="700" fill="${COLORS[i % 6]}">${i < 6 ? NOMBRES[i] : 'C' + (i + 1)}</text>`;
    }
  }
  if (res.size === 0 && op !== 'Contradicción')
    s += `<circle r="14" fill="#fff"/><text y="6" text-anchor="middle" font-size="${FS * 1.8}" font-weight="700" fill="${SYS.red}">∅</text>`;
  const legend = conj.map((_, i) => `<span class="lg"><i style="background:${COLORS[i % 6]}"></i>${nombreConjunto(i)} (Conjunto ${i + 1})</span>`).join('') +
    (res.size ? `<span class="lg"><i style="background:${SYS.red}"></i>Resultado</span>` : '');
  return `<div class="viz venn"><h3 class="viz-h">Diagrama de Venn</h3>${warn ? `<p class="warn">Mostrando 20 de ${dominio.size} elementos</p>` : ''}
    <svg viewBox="-165 -150 330 300" class="venn-svg" role="img" aria-label="Diagrama de Venn">${s}</svg>
    <div class="legend">${legend}</div></div>`;
}

/* ================= Combinación personalizada ================= */
function tokenizar(expr: string, nombres: string[]): string[] | null {
  const chars = [...expr]; const ord = [...nombres].sort((a, b) => b.length - a.length);
  const t: string[] = []; let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    if (c === ' ') { i++; continue; }
    if ('()\'∪∩'.includes(c)) { t.push(c); i++; continue; }
    if (c === '-' || c === '−') { t.push('-'); i++; continue; }
    let ok = false;
    for (const n of ord) {
      if (expr.slice(i, i + n.length) === n) { t.push(n); i += n.length; ok = true; break; }
    }
    if (!ok) return null;
  }
  return t;
}
function evaluar(expr: string, nombres: string[], sets: S[], uni: S): S | null {
  const tk = tokenizar(expr, nombres); if (!tk || !tk.length) return null;
  let pos = 0; const peek = () => tk[pos];
  const prim = (): S | null => {
    const t = peek(); if (t === undefined) return null;
    if (t === '(') { pos++; const r = union(); if (!r || peek() !== ')') return null; pos++; return r; }
    const idx = nombres.indexOf(t); if (idx >= 0) { pos++; return sets[idx]; }
    return null;
  };
  const comp = (): S | null => { let v = prim(); if (!v) return null; while (peek() === "'") { pos++; v = D(uni, v); } return v; };
  const inter = (): S | null => {
    let v = comp(); if (!v) return null;
    while (peek() === '∩' || peek() === '-') { const t = peek(); pos++; const d = comp(); if (!d) return null; v = t === '∩' ? I(v, d) : D(v, d); }
    return v;
  };
  const union = (): S | null => { let v = inter(); if (!v) return null; while (peek() === '∪') { pos++; const d = inter(); if (!d) return null; v = U(v, d); } return v; };
  const r = union(); return r && pos === tk.length ? r : null;
}
const BOTONES = ['∪', '∩', '-', "'", '(', ')', '(DM1)', '(DM2)', '(¬¬)', '∪(c)', '∩(c)', '∪(a)', '∩(a)', '∪(i)', '∩(i)', '∅', '∪(d)', '∩(d)'];
const LEY: Record<string, string> = {
  '(DM1)': 'Ley de Morgan 1', '(DM2)': 'Ley de Morgan 2', '(¬¬)': 'Doble Negación', '∪(c)': 'Conmutativa Unión', '∩(c)': 'Conmutativa Intersección',
  '∪(a)': 'Asociativa Unión', '∩(a)': 'Asociativa Intersección', '∪(i)': 'Idempotencia Unión', '∩(i)': 'Idempotencia Intersección', '∅': 'Contradicción',
  '∪(d)': 'Distributiva Unión', '∩(d)': 'Distributiva Intersección',
};
function snippet(ley: string, n: string[]): string {
  const a = n[0] ?? '', b = n.length > 1 ? n[1] : a, c = n.length > 2 ? n[2] : b;
  switch (ley) {
    case 'Ley de Morgan 1': return `(${a}∪${b})'`; case 'Ley de Morgan 2': return `(${a}∩${b})'`; case 'Doble Negación': return `${a}''`;
    case 'Conmutativa Unión': return `${b}∪${a}`; case 'Conmutativa Intersección': return `${b}∩${a}`;
    case 'Asociativa Unión': return `(${a}∪${b})∪${c}`; case 'Asociativa Intersección': return `(${a}∩${b})∩${c}`;
    case 'Idempotencia Unión': return `${a}∪${a}`; case 'Idempotencia Intersección': return `${a}∩${a}`;
    case 'Contradicción': return `${a}∩${a}'`; case 'Distributiva Unión': return `${a}∪(${b}∩${c})`; case 'Distributiva Intersección': return `${a}∩(${b}∪${c})`;
  }
  return '';
}
const tokenBoton = (e: string, n: string[]) => (LEY[e] ? snippet(LEY[e], n) : e);

function combinacion(sets: S[], uni: S, expr: string): string {
  const nombres = sets.map((_, i) => nombreConjunto(i));
  const resultado = evaluar(expr, nombres, sets, uni);
  const tk = tokenizar(expr, nombres) || [];
  const pasos: { p: string; r: S }[] = []; let acum = '';
  for (const t of tk) { acum += t; const r = evaluar(acum, nombres, sets, uni); if (r) pasos.push({ p: acum, r }); }
  const interm = resultado ? pasos.slice(0, -1) : pasos;
  const chip = (label: string, color: string, dis: boolean, text: string) =>
    `<button class="cb-chip" style="--c:${color}" data-ins="${esc(text)}" ${dis ? 'data-dis="1"' : ''} aria-label="${esc(label)}">${esc(label)}</button>`;
  const rows = (items: string[], mk: (l: string, i: number) => string) => {
    let h = ''; for (let i = 0; i < items.length; i += 5) h += `<div class="cb-row">${items.slice(i, i + 5).map((l, k) => mk(l, i + k)).join('')}</div>`; return h;
  };
  return `<div class="viz comb"><h3 class="viz-h left">Combinación personalizada</h3>
    <p class="cap">Arma tu propia fórmula tocando los conjuntos y símbolos de abajo, en el orden que quieras: tú eliges a cuál conjunto le aplicas cada operación.</p>
    ${sets.length ? `<div class="cb-sets">${sets.map((s, i) => `<div>${nombres[i]} = ${esc(fmt(s))}</div>`).join('')}</div>` : ''}
    <div class="cb-box${expr ? '' : ' empty'}" data-drop>${expr ? esc(expr) : 'Toca o arrastra aquí los botones de abajo para empezar...'}</div>
    ${sets.length ? `<p class="cap2">Conjuntos (arrástralos hasta la fórmula de arriba):</p>${rows(nombres, (n, i) => chip(n, COLORS[i % 6], false, n))}` : ''}
    <p class="cap2">Símbolos y leyes (arrástralos hasta la fórmula de arriba):</p>
    ${rows(BOTONES, (e, i) => chip(e, COLORS[i % 6], !!LEY[e] && !sets.length, tokenBoton(e, nombres)))}
    <p class="cap2">∪ unión · ∩ intersección · - diferencia · ' complemento · DM1/DM2 = Ley de Morgan 1/2 · (¬¬) = Doble Negación · (c) = Conmutativa · (a) = Asociativa · (i) = Idempotencia · ∅ = Contradicción · (d) = Distributiva</p>
    <div class="cb-actions"><button data-cb="del">${ICON.del} Borrar</button><button class="destructive" data-cb="clear">Limpiar todo</button></div>
    ${!sets.length ? '<p class="cap">Agrega al menos un conjunto arriba para usar esta combinación.</p>' :
      expr ? `${interm.length ? `<div class="pasos"><p class="cap2">Pasos:</p>${interm.map((p) => `<div class="mono-s">${esc(p.p)} = ${esc(fmt(p.r))}</div>`).join('')}</div>` : ''}
      ${resultado ? `<div class="cb-res">Resultado (de esta combinación): ${esc(fmt(resultado))}</div>` : '<p class="cap warn2">Fórmula incompleta o con un error (revisa paréntesis y símbolos).</p>'}` : ''}
    <p class="cap2">Tip: con estos mismos símbolos puedes armar tú mismo cualquier ley, por ejemplo Ley de Morgan como (A ∪ B)' o A' ∩ B'.</p></div>`;
}

/* ================= Vista principal ================= */
export function mountConjuntos(view: HTMLElement, api: Api) {
  const st = {
    tipo: 'Numérico' as 'Numérico' | 'Alfabético',
    num: ['3, 4, 5', '5, 6, 7'], alf: ['a, b, c', 'b, c, d'],
    uniNum: '1, 2, 3, 4, 5, 6, 7, 8, 9, 10', uniAlf: 'a, b, c, d, e, f, g, h',
    op: 'Intersección', resNum: new Set<string>(), resAlf: new Set<string>(),
    showUni: false, hist: [] as string[], expr: '',
  };
  const sets = () => (st.tipo === 'Numérico' ? st.num : st.alf);
  const uniTxt = () => (st.tipo === 'Numérico' ? st.uniNum : st.uniAlf);
  const res = () => (st.tipo === 'Numérico' ? st.resNum : st.resAlf);

  function calcular() {
    const lista = sets();
    if (!lista.length) { if (st.tipo === 'Numérico') st.resNum = new Set(); else st.resAlf = new Set(); return; }
    const { r } = calcularConjuntos(st.op, lista, uniTxt());
    if (st.tipo === 'Numérico') st.resNum = r; else st.resAlf = r;
    const str = lista.map((s, i) => `${i + 1}=${s}`).join(', ');
    const entrada = `[${st.tipo === 'Numérico' ? 'Num' : 'Alf'}] ${st.op}: ${str} → ${fmt(r)}`;
    if (!st.hist.includes(entrada)) st.hist.push(entrada);
  }
  function resultados(): string {
    const lista = sets(), r = res(), ss = lista.map(limpiar);
    let h = `<p>${st.tipo}: ${esc(fmt(r))}</p>`;
    if (st.op === 'Intersección' && lista.length >= 2) {
      for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) {
        const x = I(ss[i], ss[j]);
        h += x.size ? `<p>C${i + 1} ∩ C${j + 1} = ${esc(fmt(x))}</p>` : `<p class="gray">C${i + 1} ∩ C${j + 1} = ∅</p>`;
      }
      if (lista.length > 2) { const t = ss.reduce((a, s) => I(a, s), ss[0]); h += `<p class="${t.size ? '' : 'gray'}" style="font-weight:700">Intersección total = ${esc(fmt(t))}</p>`; }
    }
    if (st.op === 'Contradicción') {
      const u = limpiar(uniTxt());
      ss.forEach((s, i) => { const c = I(s, D(u, s)); h += `<p class="${c.size ? 'red' : 'gray'}">C${i + 1} ∩ ¬C${i + 1} = ${esc(fmt(c))}</p>`; });
    }
    return h;
  }
  function render() {
    keepFocus(view, () => {
      const lista = sets(), ss = lista.map(limpiar), u = limpiar(uniTxt());
      view.innerHTML = `<div class="a-page">
        <button class="a-back" data-act="home" aria-label="Volver">‹</button>
        <h1 class="a-large">Lógica de Conjuntos</h1>
        <div class="a-hdr"><button class="a-ico" data-a="hist" aria-label="Historial">${ICON.clock}</button><button class="a-ico" data-a="uni" aria-label="Universo">${ICON.globe}</button></div>
        ${st.showUni ? `<div class="a-card-g"><label class="uni-l">${st.tipo === 'Numérico' ? 'Universo Numérico:' : 'Universo Alfabético:'}
          <input class="a-in" data-fid="uni" value="${esc(uniTxt())}" placeholder="${st.tipo === 'Numérico' ? 'Ej. 1, 2, 3' : 'Ej. a, b, c'}"></label>
          <button class="a-link" data-a="aplicar">Aplicar</button></div>` : ''}
        <div class="a-seg" role="tablist">${['Numérico', 'Alfabético'].map((t) => `<button role="tab" data-tipo="${t}" aria-selected="${st.tipo === t}">${t}</button>`).join('')}</div>
        ${lista.map((v, i) => `<div class="a-row"><input class="a-in" data-fid="s${i}" data-i="${i}" value="${esc(v)}" placeholder="Conjunto ${i + 1}" autocomplete="off">
          ${lista.length > 1 ? `<button class="a-trash" data-del="${i}" aria-label="Eliminar conjunto ${i + 1}">${ICON.trash}</button>` : ''}</div>`).join('')}
        <button class="a-add" data-a="add">${ICON.plus}<span>Agregar Conjunto</span></button>
        <div class="a-menu"><span>${esc(st.op)}</span><i>${ICON.chevDown}</i>
          <select aria-label="Operación" data-a="op">${OPERACIONES.map((o) => `<option${o === st.op ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
        <button class="a-btn red" data-a="borrar">Borrar</button>
        <div class="a-results"><h3>Resultados</h3>${resultados()}</div>
        ${tablaPertenencia(ss, res(), st.op, u)}
        ${vennSvg(ss, res(), st.op, u)}
        <div class="viz"><h3 class="viz-h">Ecuación Formal</h3><div class="mono-box">${esc(ecuacionTexto(st.op, lista))}</div></div>
        ${combinacion(ss, u, st.expr)}
      </div>`;
    });
  }

  /* historial (sheet) */
  function abrirHistorial() {
    let edit = false;
    const body = document.createElement('div');
    const sh = api.sheet({
      title: `Historial (${st.hist.length})`,
      left: { label: 'Cerrar', onTap: () => sh.close() },
      right: [
        { label: 'Editar', onTap: () => { edit = !edit; paint(); } },
        { label: 'Borrar', onTap: () => { st.hist = []; paint(); } },
      ],
      body,
    });
    function paint() {
      sh.setTitle(`Historial (${st.hist.length})`);
      body.innerHTML = `<ul class="a-list">${[...st.hist].reverse().map((h, k) =>
        `<li>${edit ? `<button class="del-minus" data-k="${st.hist.length - 1 - k}" aria-label="Eliminar">${ICON.minusCircle}</button>` : ''}<span>${esc(h)}</span></li>`).join('')}</ul>`;
      body.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.addEventListener('click', () => { st.hist.splice(Number(b.dataset.k), 1); paint(); }));
    }
    paint();
  }

  /* eventos */
  view.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const b = t.closest<HTMLElement>('[data-a],[data-tipo],[data-del],[data-cb]');
    if (!b) return;
    if (b.dataset.tipo) { st.tipo = b.dataset.tipo as any; calcular(); render(); return; }
    if (b.dataset.del != null) { sets().splice(Number(b.dataset.del), 1); calcular(); render(); return; }
    if (b.dataset.cb === 'del') { const a = [...st.expr]; a.pop(); st.expr = a.join(''); render(); return; }
    if (b.dataset.cb === 'clear') { st.expr = ''; render(); return; }
    switch (b.dataset.a) {
      case 'hist': abrirHistorial(); break;
      case 'uni': st.showUni = !st.showUni; render(); break;
      case 'aplicar': (document.activeElement as HTMLElement)?.blur(); calcular(); render(); break;
      case 'add': sets().push(''); render(); break;
      case 'borrar': if (st.tipo === 'Numérico') { st.num = ['', '']; st.resNum = new Set(); } else { st.alf = ['', '']; st.resAlf = new Set(); } st.op = 'Unión'; calcular(); render(); break;
    }
  });
  view.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.i != null) { sets()[Number(t.dataset.i)] = t.value; calcular(); render(); }
    else if (t.dataset.fid === 'uni') { if (st.tipo === 'Numérico') st.uniNum = t.value; else st.uniAlf = t.value; }
  });
  view.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement;
    if (t.dataset.a === 'op') { st.op = t.value; calcular(); render(); }
  });

  /* arrastrar o tocar los botones de la combinación */
  let drag: { text: string; x: number; y: number; ghost?: HTMLElement; el: HTMLElement } | null = null;
  const scale = () => { const s = document.getElementById('sim-scale'); return s ? s.getBoundingClientRect().width / 390 : 1; };
  view.addEventListener('pointerdown', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.cb-chip');
    if (!c || c.dataset.dis) return;
    drag = { text: c.dataset.ins || '', x: e.clientX, y: e.clientY, el: c };
    c.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      const g = document.createElement('div');
      g.className = 'cb-ghost'; g.textContent = drag.el.textContent; g.style.cssText = `--c:${drag.el.style.getPropertyValue('--c')};font-size:${14 * scale()}px;`;
      document.body.appendChild(g); drag.ghost = g;
    }
    if (drag.ghost) { drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px'; }
  });
  const end = (e: PointerEvent) => {
    if (!drag) return;
    const d = drag; drag = null; d.ghost?.remove();
    if (d.ghost) {
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
      if (over) { st.expr += d.text; render(); }
    } else { st.expr += d.text; render(); }
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', () => { drag?.ghost?.remove(); drag = null; });

  calcular(); render();
}
