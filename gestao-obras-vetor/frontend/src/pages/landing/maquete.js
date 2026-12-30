// Curva S: avanço previsto e realizado da obra de exemplo, em %, por semana.
const logistica = (x) => 1 / (1 + Math.exp(-(x - 20) / 5.2));
export const previsto = (semana) => 100 * (logistica(semana) - logistica(0)) / (logistica(40) - logistica(0));
export const realizado = (semana) => Math.max(0, previsto(semana) - 9 * Math.exp(-(((semana - 18) / 5) ** 2)));

// Maquete em perspectiva, desenhada em SVG. Cada peça sabe em que % de avanço entra (at) e sai (until).
// O cálculo reproduz o do layout aprovado do site: mudar um número aqui muda o desenho.
function montarMaquete() {
  let jib;
  const C = [-32, -44, 24], A = 0.64, B = 0.768, S = 1300, H = 3.4, T = 0.42, LN = '#2f73ad';
  const pr = (x, y, z) => { const a = x - C[0], b = y - C[1], k = a * A + b * B; return [(a * B - b * A) / k * S, (C[2] - z) / k * S, S / k]; };
  const P = (p) => { const r = pr(p[0], p[1], p[2]); return r[0].toFixed(1) + ' ' + r[1].toFixed(1); };
  const q = (...p) => 'M' + p.map(P).join('L') + 'Z', l = (...p) => 'M' + p.map(P).join('L');
  const F = (x, y, z, a, h) => q([x, y, z], [x + a, y, z], [x + a, y, z + h], [x, y, z + h]);
  const W = (x, y, z, b, h) => q([x, y, z], [x, y + b, z], [x, y + b, z + h], [x, y, z + h]);
  const U = (x, y, z, a, b) => q([x, y, z], [x + a, y, z], [x + a, y + b, z], [x, y + b, z]);
  const out = [], plans = [];
  const add = (d, f, at = -1, until = 999, k = 'none', w = 0, x) => out.push({ d, f, k, w, at, until, ...x });
  const box = (x, y, z, a, b, h, c, at, until, k = LN, w = 0.8, o) => { add(W(x, y, z, b, h), c[2], at, until, k, w, o); add(F(x, y, z, a, h), c[1], at, until, k, w, o); add(U(x, y, z + h, a, b), c[0], at, until, k, w, o); };
  const CON = ['#f3f9fd', '#dbeaf4', '#a3c3db'], WHT = ['#ffffff', '#f4fafd', '#b4d0e5'], NAV = ['#1d56a6', '#0b3f8c', '#052766'], CYA = ['#7fe3f5', '#00c4e7', '#0091bd'], COR = ['#c6dae8', '#b2ccdf', '#7ea8c9'];
  const circ = (x, y, r) => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0z`;
  const hull = (pts) => { const s = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (v) => { const h = []; v.forEach((p) => { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); }); h.pop(); return h; }; return half(s).concat(half(s.reverse())); };
  const poly = (h) => 'M' + h.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  const colAt = (k) => 5 + k * 11, slabAt = (k) => 10.5 + k * 11, facAt = (k) => 57 + k * 7, ROOF = 91, LAND = 94;

  // árvores e pessoas
  const trees = (list, at) => {
    const g = { grow: 1 }; let sh = '', tr = '', a = '', b = '', c = '';
    list.forEach(([x, y, s]) => { const [X, Y, m0] = pr(x, y, 0), m = m0 * s; sh += `M${(X - 2.6 * m).toFixed(1)} ${(Y - 0.5 * m).toFixed(1)}a${(1.5 * m).toFixed(1)} ${(0.62 * m).toFixed(1)} -12 1 0 ${(3 * m).toFixed(1)} ${(0.2 * m).toFixed(1)}a${(1.5 * m).toFixed(1)} ${(0.62 * m).toFixed(1)} -12 1 0 ${(-3 * m).toFixed(1)} ${(-0.2 * m).toFixed(1)}z`; tr += `M${X.toFixed(1)} ${Y.toFixed(1)}v${(-2.2 * m).toFixed(1)}`; a += circ(X - 0.75 * m, Y - 2.5 * m, 1.05 * m) + circ(X + 0.7 * m, Y - 2.6 * m, 1.05 * m) + circ(X, Y - 3.5 * m, 1.2 * m); b += circ(X + 0.65 * m, Y - 2.95 * m, 0.8 * m) + circ(X + 0.1 * m, Y - 3.75 * m, 0.92 * m) + circ(X - 0.7 * m, Y - 2.75 * m, 0.66 * m); c += circ(X + 0.4 * m, Y - 4.05 * m, 0.48 * m) + circ(X + 0.95 * m, Y - 3.2 * m, 0.36 * m); });
    add(sh, 'rgba(5,39,102,.13)', at); add(tr, 'none', at, 999, '#3a6d95', 3, g); add(a, '#1b8fa8', at, 999, 'none', 0, g); add(b, '#36b3c4', at, 999, 'none', 0, g); add(c, '#8be0e7', at, 999, 'none', 0, g);
  };
  const crew = (list, at, until, city) => {
    let leg = '', tor = '', hd = '', hat = '', st = '';
    list.forEach(([x, y, z]) => { const [X, Y, m] = pr(x, y, z), n = (v) => (v * m).toFixed(1); leg += `M${(X - 0.2 * m).toFixed(1)} ${Y.toFixed(1)}v${n(-0.85)}h${n(0.4)}v${n(0.85)}h${n(-0.15)}v${n(-0.55)}h${n(-0.1)}v${n(0.55)}z`; tor += `M${(X - 0.27 * m).toFixed(1)} ${(Y - 0.78 * m).toFixed(1)}v${n(-0.5)}q0 ${n(-0.2)} ${n(0.2)} ${n(-0.2)}h${n(0.14)}q${n(0.2)} 0 ${n(0.2)} ${n(0.2)}v${n(0.5)}z`; st += `M${(X - 0.27 * m).toFixed(1)} ${(Y - 1.06 * m).toFixed(1)}h${n(0.54)}`; hd += circ(X, Y - 1.64 * m, 0.16 * m); hat += `M${(X - 0.25 * m).toFixed(1)} ${(Y - 1.7 * m).toFixed(1)}h${n(0.5)}h${n(-0.05)}a${n(0.2)} ${n(0.2)} 0 0 0 ${n(-0.4)} 0z`; });
    add(leg, '#052766', at, until); add(tor, city ? '#0051a3' : '#00a9d0', at, until); if (!city) add(st, 'none', at, until, '#ffffff', 1.6); add(hd, '#c08a6a', at, until); if (!city) add(hat, '#ffffff', at, until, '#052766', 0.9);
  };

  // base da maquete, rua e terreno
  add(U(-5.4, -10.6, -1.9, 52.6, 28.5), 'rgba(0,81,163,.12)');
  add(W(-6, -9.5, -1.5, 28.5, 1.5), '#041d4d'); add(F(-6, -9.5, -1.5, 52.5, 1.5), '#052766'); add(l([-6, 19, -0.35], [-6, -9.5, -0.35], [46.5, -9.5, -0.35]), 'none', -1, 999, '#00c4e7', 2.4);
  add(U(-6, -9.5, 0, 52.5, 28.5), '#d7e8f3');
  add(U(-6, -9.5, 0, 52.5, 5), '#a9c4d8'); { let d = ''; let e = ''; for (let x = -4.6; x < 45; x += 4) { if (x > 9 && x < 16) e += U(x, -7.1, 0, 2.1, 0.22); else d += U(x, -7.1, 0, 2.1, 0.22); } add(d, '#ffffff'); add(e, '#ffffff', -1, LAND); }
  add(U(-6, -4.5, 0, 52.5, 1.3), '#f8fcfe', -1, 999, '#b3cfe2', 0.8);
  { let g = ''; for (let x = -4; x <= 44; x += 4) g += l([x, -3.2, 0], [x, 19, 0]); for (let y = 0; y <= 16; y += 4) g += l([-6, y, 0], [46.5, y, 0]); add(g, 'none', -1, LAND, '#bcd6e7', 0.9); }
  { let d = ''; for (let i = 0; i < 6; i++) d += U(10.4 + i * 0.98, -9.3, 0, 0.52, 4.6); add(d, '#ffffff', LAND); }
  add(U(-6, -3.2, 0, 52.5, 22.2), '#b9e6ea', LAND); add(U(-2.2, -3.2, 0, 44.6, 3.6), '#f3f9fd', LAND, 999, '#cfe1ed', 0.8); add(U(-2.2, 0, 0, 2.6, 16), '#f3f9fd', LAND); { let g = ''; for (let x = -0.6; x < 42; x += 1.6) g += l([x, -3.2, 0], [x, 0, 0]); add(g, 'none', LAND, 999, '#d6e6f0', 0.8); }
  // sombra do prédio, que cresce com a obra
  for (let k = 0; k < 5; k++) { const h = (k + 1) * H, cx = (v) => Math.max(-6, v), cy = (v) => Math.min(19, v), pts = [[0, 0], [26, 0], [26, 15], [0, 15]], all = pts.concat(pts.map(([x, y]) => [cx(x - 0.62 * h), cy(y + 0.34 * h)])); add(poly(hull(all.map(([x, y]) => pr(x, y, 0)))), 'rgba(0,58,140,.2)', slabAt(k), k < 4 ? slabAt(k + 1) : 999); }
  trees([[44.3, 16.5, 1.05], [44.6, 11.5, 0.95]], LAND + 1);

  // grua
  { const cx = 43.6, cy = 5.4, v = 0.8, Z = 26, dx = -0.994, dy = 0.111, J = (r, o, z) => [cx + dx * r + dy * o, cy + dy * r - dx * o, z]; let a = '', b = '';
    box(cx - 2, cy - 2, 0, 4, 4, 0.8, CON, 4, 97);
    for (let z = 0.8; z < Z; z += 1.68) { const n = Math.min(Z, z + 1.68); a += l([cx - v, cy - v, z], [cx + v, cy - v, n]) + l([cx + v, cy - v, z], [cx - v, cy - v, n]) + l([cx - v, cy - v, z], [cx - v, cy + v, n]) + l([cx - v, cy - v, z], [cx + v, cy - v, z]) + l([cx - v, cy - v, z], [cx - v, cy + v, z]); }
    [[-v, -v], [v, -v], [-v, v]].forEach(([i, j]) => { b += l([cx + i, cy + j, 0.8], [cx + i, cy + j, Z]); });
    add(a, 'none', 4, 97, '#4a90c8', 1.2); add(b, 'none', 4, 97, '#0b4d97', 2.6);
    let c = '', d = ''; for (let r = -9; r < 34; r += 1.8) { const n = Math.min(34, r + 1.8), m = (r + n) / 2; c += l(J(r, -0.6, Z), J(m, 0, Z + 1.5), J(n, -0.6, Z)) + l(J(r, 0.6, Z), J(m, 0, Z + 1.5)) + l(J(r, -0.6, Z), J(r, 0.6, Z)); }
    d = l(J(-9, -0.6, Z), J(34, -0.6, Z)) + l(J(-9, 0.6, Z), J(34, 0.6, Z)) + l(J(-8, 0, Z + 1.5), J(33, 0, Z + 1.5));
    add(c, 'none', 4, 97, '#4a90c8', 1.1); add(d, 'none', 4, 97, '#0b4d97', 2.2);
    add(l([cx - v, cy - v, Z], [cx, cy, Z + 4.6], [cx + v, cy - v, Z]) + l([cx, cy, Z + 4.6], J(23, 0, Z + 1.5)) + l([cx, cy, Z + 4.6], J(-7.5, 0, Z + 1.5)), 'none', 4, 97, '#0b4d97', 1.8);
    box(cx + 6.6, cy - 1.9, Z - 2.4, 2, 1.4, 2.6, NAV, 4, 97, '#052766'); box(cx - 1.9, cy - 2, Z - 2.1, 1.7, 1.5, 2, CYA, 4, 97, '#052766'); add(F(cx - 1.65, cy - 2, Z - 1.3, 1.2, 0.95), '#e9fbff', 4, 97);
    jib = (r, z) => { const p = J(r, 0, Z), s = pr(p[0], p[1], p[2]); return { x: s[0], y: s[1], drop: (Z - z) * s[2] }; }; }

  // bloco baixo, atrás da torre
  const cols = (X, Y, z, h, c, at, w = 0.8) => Y.forEach((y) => { let f = '', s = ''; X.forEach((x) => { s += W(x, y, z, w, h); f += F(x, y, z, w, h); }); add(s, c[2], at, 999, LN, 0.8); add(f, c[1], at, 999, LN, 0.8); });
  const rail = (x, y, z, a, b, at, until) => { let g = l([x, y + b, z + 1.1], [x, y, z + 1.1], [x + a, y, z + 1.1]) + l([x, y + b, z + 0.55], [x, y, z + 0.55], [x + a, y, z + 0.55]); for (let i = 0; i <= a; i += 2.65) g += l([x + i, y, z], [x + i, y, z + 1.1]); for (let i = 2.6; i <= b; i += 2.6) g += l([x, y + i, z], [x, y + i, z + 1.1]); add(W(x, y, z, b, 1.1) + F(x, y, z, a, 1.1), 'rgba(0,196,231,.2)', at, until); add(g, 'none', at, until, '#0091bd', 1.1); };
  const slab = (x, y, a, b, z, at) => { add(U(x, y, z, a, b), '#eaf4fa', at, 999, LN, 0.9); add(W(x, y, z - T, b, T), '#a9c8de', at, 999, LN, 0.9); add(F(x, y, z - T, a, T), '#ffffff', at, 999, LN, 0.9); };
  const starters = (X, Y, z, at, until) => { let r = ''; Y.forEach((y) => X.forEach((x) => { [0.1, 0.4, 0.7].forEach((e) => { r += l([x + e, y, z], [x + e, y, z + 1.3]) + l([x, y + e, z], [x, y + e, z + 1.3]); }); })); add(r, 'none', at, until, '#1d5c98', 1.1); };
  { const X = [40.2, 35.6, 31, 26.8], Y = [12, 2.3];
    { let f = '', s = '', t = ''; Y.forEach((y) => X.forEach((x) => { s += W(x - 0.4, y - 0.4, 0, 1.6, 0.5); f += F(x - 0.4, y - 0.4, 0, 1.6, 0.5); t += U(x - 0.4, y - 0.4, 0.5, 1.6, 1.6); })); add(s, CON[2], 1.5, 11, LN, 0.8); add(f, CON[1], 1.5, 11, LN, 0.8); add(t, CON[0], 1.5, 11, LN, 0.8); }
    for (let k = 0; k < 2; k++) { const z = k * H, h = H - T, ca = colAt(k) + 3, sa = slabAt(k) + 3, fa = 60 + k * 7;
      add(F(26.4, 13, z, 15, h) + W(41.4, 2, z, 11, h), 'rgba(0,86,165,.28)', sa); cols(X, Y, z, h, CON, ca);
      if (k) { crew([[30, 5, z], [37.5, 3.6, z]], slabAt(0) + 3, slabAt(1) + 3); starters(X, Y, z, slabAt(0) + 3, colAt(1) + 3); rail(26.6, 1.5, z, 14.9, 0, slabAt(0) + 3, fa); }
      add(F(26.4, 1.95, z, 15, h), 'url(#v-gw)', fa); let m = ''; for (let x = 26.4; x < 41.5; x += k ? 1.67 : 2.5) m += l([x, 1.95, z], [x, 1.95, z + h]); add(F(26.4, 1.95, z + h - 0.6, 15, 0.6), 'rgba(5,39,102,.26)', fa); add(m + l([26.4, 1.95, z + (k ? 0.9 : 2.3)], [41.4, 1.95, z + (k ? 0.9 : 2.3)]), 'none', fa, 999, '#f2fbfe', 1.5);
      slab(26.4, 1.4, 15.2, 12.2, z + H, sa); if (k) { crew([[33, 6, z + H], [31.6, 7.4, z + H]], sa, 62); rail(26.6, 1.5, z + H, 14.9, 0, sa, 80); } }
    const z = 2 * H; box(26.4, 1.3, z - 0.55, 15.3, 0.4, 1.15, NAV, 70, 999, '#052766', 0.8); add(U(26.6, 1.9, z + 0.05, 14.6, 11.2), '#a5dde3', 90); add(U(28.4, 3.4, z + 0.08, 8, 5.4), '#f6fbfe', 90, 999, '#cfe1ed', 0.8);
    cols([36, 29], [8.2, 3.8], z, 2.5, WHT, 90, 0.25); { let g = ''; for (let i = 0; i < 9; i++) g += F(28.7 + i * 0.93, 3.5, z + 2.5, 0.3, 0.25) + U(28.7 + i * 0.93, 3.5, z + 2.75, 0.3, 5.3); add(g, '#ffffff', 90, 999, '#9dc0d8', 0.7); }
    let b = '', c = ''; [[27.4, 2.6], [38.2, 2.7], [39.4, 3], [40.6, 2.6], [39.6, 6.5], [38.4, 9]].forEach(([x, y]) => { const [X1, Y1, m] = pr(x, y, z); b += circ(X1, Y1 - 0.5 * m, 0.66 * m); c += circ(X1 + 0.15 * m, Y1 - 0.75 * m, 0.38 * m); }); add(b, '#1b8fa8', 92); add(c, '#5fcbd6', 92); }

  // torre
  const TX = [24.8, 18.7, 12.6, 6.5, 0.4], TY = [13.8, 7.1, 0.4];
  { let f = '', s = '', t = '', r = ''; TY.forEach((y) => TX.forEach((x) => { s += W(x - 0.5, y - 0.5, 0, 1.8, 0.55); f += F(x - 0.5, y - 0.5, 0, 1.8, 0.55); t += U(x - 0.5, y - 0.5, 0.55, 1.8, 1.8); })); add(s, CON[2], 0.7, 8.5, LN, 0.8); add(f, CON[1], 0.7, 8.5, LN, 0.8); add(t, CON[0], 0.7, 8.5, LN, 0.8); starters(TX, TY, 0.55, 1.8, colAt(0));
    { const y = 9.7, u = 4.2; add(poly(hull([[7.4, 9, 0], [12, 8.8, 0], [12.6, 11.6, 0], [8.2, 12.2, 0], [9.4, 10.2, 1.7], [10.6, 10.4, 1.9]].map((p) => pr(...p)))), '#b9cfdf', -1, u, LN, 0.9); add(l([9.4, 10.2, 1.7], [9.9, 8.9, 0]) + l([10.6, 10.4, 1.9], [12, 8.8, 0]), 'none', -1, u, '#8fb0c8', 0.9);
      box(19.6, y + 1.6, 0, 3.8, 0.7, 0.8, NAV, -1, u, '#052766'); box(19.6, y, 0, 3.8, 0.7, 0.8, NAV, -1, u, '#052766'); box(20.8, y + 0.1, 0.85, 2.8, 2.1, 1.25, CYA, -1, u, '#052766'); box(19.8, y + 0.1, 0.85, 1.3, 1.1, 2.1, CYA, -1, u, '#052766'); add(F(20, y + 0.1, 1.75, 0.9, 1) + W(19.8, y + 0.25, 1.75, 0.8, 1), '#dff8fd', -1, u);
      const bm = l([20, y + 1.6, 1.8], [17.6, y + 1.6, 4.4], [15.6, y + 1.6, 3.5], [14.9, y + 1.6, 1.2]); add(bm, 'none', -1, u, '#052766', 8); add(bm, 'none', -1, u, '#00c4e7', 5.4); add(q([15.4, y + 1.6, 1.3], [14.3, y + 1.6, 1.1], [14.2, y + 1.6, 0.2], [15, y + 1.6, 0]), '#0b3f8c', -1, u, '#052766', 1); }
    crew([[4, 4, 0], [9.6, 2, 0], [16, 4.6, 0], [21.6, 3, 0], [3.4, 10, 0]], 0.7, colAt(0) + 5); }
  for (let k = 0; k < 5; k++) {
    const z = k * H, h = H - T, zt = z + h, ca = colAt(k), sa = slabAt(k), fa = facAt(k), below = k ? slabAt(k - 1) : 4;
    add(U(0, 0, z + 0.02, 26, 15), 'rgba(0,66,150,.16)', sa); add(F(0, 15, z, 26, h) + W(26, 0, z, 15, h), 'rgba(0,86,165,.30)', sa);
    box(10.8, 8.4, z, 5.2, 4.6, h, COR, ca, 999);
    { let g = ''; for (let y = 2.4; y < 15; y += 2.5) for (let x = 2.2; x < 26; x += 2.05) g += l([x, y, z], [x, y, zt]); add(g, 'none', ca + 1.5, k < 4 ? slabAt(k + 1) : 60, '#4f94c8', 0.9); }
    if (k) { starters(TX, TY, z, below, ca); crew([[21.8, 9, z], [8.6, 5.4, z], [3.4, 2.4, z], [15.2, 3, z], [16.4, 3.5, z]], below, sa); box(19.8, 4, z, 2.4, 1.3, 0.9, CON, below, sa); }
    cols(TX, TY, z, h, CON, ca);
    if (k) rail(-0.45, -0.45, z, 26.8, 15.6, below, fa);
    add(U(-0.5, -0.5, zt, 27, 16), 'rgba(127,227,245,.5)', ca + 3, sa, '#00a9d0', 1.4);
    // fachada
    const x0 = k ? 6.2 : 0.9, y0 = k ? 0 : 0.9;
    if (k) {
      add(W(1.8, 1.8, z, 3.4, h), '#0e4c93', fa); add(F(1.8, 1.8, z, 4.4, h), '#2f86c4', fa); add(F(1.8, 1.8, z, 4.4, h) + l([3.3, 1.8, z], [3.3, 1.8, zt]) + l([4.8, 1.8, z], [4.8, 1.8, zt]) + l([1.8, 3.5, z], [1.8, 3.5, zt]), 'none', fa, 999, '#e4f5fb', 1.3);
      add(W(6.2, 0, z, 1.8, h), '#c3daea', fa, 999, LN, 0.6); add(F(0, 5.2, z, 1.8, h), '#eaf4fa', fa, 999, LN, 0.6);
      cols([0.4], [5.6, 0.4], z, h, WHT, fa); cols([5.4], [0.4], z, h, WHT, fa);
      const py = k % 2 ? 0.7 : 0.8, px = k % 2 ? 4.9 : 3, [X1, Y1, m] = pr(px, py, z); add(circ(X1, Y1 - 0.75 * m, 0.48 * m) + circ(X1 + 0.5 * m, Y1 - 0.6 * m, 0.38 * m), '#1b8fa8', LAND); add(circ(X1 + 0.1 * m, Y1 - 0.95 * m, 0.28 * m), '#6fd3dc', LAND);
      add(W(0, 5.2, z, 9.8, h), 'url(#v-gl)', fa);
      { let g = '', d = ''; for (let y = 5.2; y < 15.1; y += 1.633) g += l([0, y, z], [0, y, zt]); g += l([0, 5.2, z + 0.8], [0, 15, z + 0.8]); for (let i = 0; i < 6; i++) if ((i * 3 + k * 2) % 5 === 0) d += W(0, 5.2 + i * 1.633, z + 0.8, 1.633, h - 0.8); add(d, 'rgba(160,225,245,.35)', fa); add(W(0, 5.2, z + h - 0.55, 9.8, 0.55), 'rgba(3,22,66,.34)', fa); add(g, 'none', fa, 999, '#a9d3ea', 1.2); }
    } else {
      add(W(0.9, 0.9, z, 14.1, h), 'url(#v-gl)', fa); { let g = ''; for (let y = 0.9; y < 15; y += 2) g += l([0.9, y, z], [0.9, y, zt]); add(g, 'none', fa, 999, '#a9d3ea', 1.3); }
    }
    add(F(x0, y0, z, 26 - x0, h), 'url(#v-gf)', fa);
    const n = k ? 12 : 10, wd = (26 - x0) / n; let li = '', dk = '', ac = '', mu = '', sh = '';
    for (let i = 0; i < n; i++) { const e = (i * 5 + k * 7) % 13, x = x0 + i * wd; if (e === 3 || e === 8) li += F(x, y0, z + 0.8, wd, h - 0.8); if (e === 5) dk += F(x, y0, z + 0.8, wd, h - 0.8); if (k && (e === 0 || e === 11)) ac += F(x, y0, z + 0.8, wd, h - 0.8); mu += l([x, y0, z], [x, y0, zt]); }
    [[21, 2.9], [24.6, 0.9]].forEach(([b, w]) => { const x1 = b - (17 - z) * 0.55, x2 = b - (17 - zt) * 0.55, c = (v) => Math.max(x0, Math.min(26, v)); sh += q([c(x1), y0, z], [c(x1 + w), y0, z], [c(x2 + w), y0, zt], [c(x2), y0, zt]); });
    add(li, 'rgba(235,251,255,.42)', fa); add(dk, 'rgba(5,39,102,.26)', fa); add(ac, '#00c4e7', fa); if (k) add(F(x0, y0, z, 26 - x0, 0.8), 'rgba(5,39,102,.3)', fa); add(sh, 'rgba(255,255,255,.24)', fa); add(F(x0, y0, zt - 0.55, 26 - x0, 0.55), 'rgba(5,39,102,.3)', fa); add(mu + (k ? l([x0, y0, z + 0.8], [26, y0, z + 0.8]) : l([x0, y0, 2.3], [26, y0, 2.3])), 'none', fa, 999, '#f2fbfe', 1.5);
    if (!k) { cols(TX, [0.4], 0, h, WHT, fa); add(F(13.4, 0.9, 0, 3.6, 2.6), '#e4fafe', fa, 999, '#ffffff', 2); add(l([15.2, 0.9, 0], [15.2, 0.9, 2.6]), 'none', fa, 999, '#0051a3', 1.6); }
    slab(-0.5, -0.5, 27, 16, z + H, sa);
    { let g = ''; for (let x = 1; x < 26; x += 1.25) g += l([x, 0, z + H], [x, 15, z + H]); for (let y = 1; y < 15; y += 1.25) g += l([0, y, z + H], [26, y, z + H]); add(g, 'none', sa, k < 4 ? colAt(k + 1) + 3 : 60, '#8fbbd9', 0.7); }
    if (k) { add(W(-0.45, -0.45, z, 5.6, 1.05) + F(-0.45, -0.45, z, 6.65, 1.05), 'rgba(205,244,252,.6)', fa); add(l([-0.45, 5.2, z + 1.05], [-0.45, -0.45, z + 1.05], [6.2, -0.45, z + 1.05]), 'none', fa, 999, '#ffffff', 2.6); }
    if (k) { [6.2, 25.6].forEach((x) => { add(W(x, -1.4, z - (k === 1 ? 0.4 : 0), 1.1, H + (k === 1 ? 0.4 : 0)), '#b4d0e5', fa); add(F(x, -1.4, z - (k === 1 ? 0.4 : 0), 0.55, H + (k === 1 ? 0.4 : 0)), '#ffffff', fa); }); if (k === 1) { add(F(6.2, -1.4, H - 0.9, 19.95, 0.55), '#ffffff', fa, 999, '#9dc0d8', 0.7); add(U(6.2, -1.4, H - 0.35, 19.95, 0.9), '#dcebf5', fa); } }
  }
  // cobertura
  { const z = 5 * H; crew([[6, 3, z], [15, 6, z], [21, 3.4, z], [4, 9, z]], slabAt(4), 86); rail(-0.45, -0.45, z, 26.8, 15.6, slabAt(4), 86); box(18, 5, z, 3, 2, 1, CON, slabAt(4), 86);
    add(F(-0.5, 15.2, z, 27, 0.8), '#c9deec', 86, 999, LN, 0.7); add(W(26.2, -0.5, z, 15.8, 0.8), '#b4d0e5', 86, 999, LN, 0.7);
    box(8.6, 8.6, z, 8.4, 5, 3.9, WHT, 86, 999); { let g = ''; for (let i = 0; i < 6; i++) g += l([8.6, 9.2, z + 1.4 + i * 0.36], [8.6, 13, z + 1.4 + i * 0.36]); add(g, 'none', 88, 999, '#6fa3c9', 1.1); }
    const V = (pts) => 'M' + pts.map(([u, v]) => P([11.3 + u * 2.9, 8.6, z + 1.3 + v * 2.3])).join('L') + 'Z'; add(V([[0, 1], [0.3, 1], [0.67, 0.35], [0.5, 0]]), '#052766', ROOF); add(V([[1, 1], [0.78, 1], [0.56, 0.62], [0.7, 0.32]]), '#00c4e7', ROOF);
    box(20, 10.4, z, 2, 1.7, 1.2, CON, 88, 999); box(23, 10.4, z, 2, 1.7, 1.2, CON, 88, 999);
    for (let j = 1; j >= 0; j--) for (let i = 6; i >= 0; i--) { const x = 1.6 + i * 3.35, y = 1.3 + j * 3, a = [[x, y, z + 0.35], [x + 3, y, z + 0.35], [x + 3, y + 2, z + 1.35], [x, y + 2, z + 1.35]]; add(q(...a), '#0b3f8c', ROOF, 999, '#d8f3fb', 1.3); let g = ''; [1, 2].forEach((t) => { g += l([x + t, y, z + 0.35], [x + t, y + 2, z + 1.35]); }); add(g + l([x, y + 1, z + 0.85], [x + 3, y + 1, z + 0.85]), 'none', ROOF, 999, '#5ccbe6', 0.8); }
    add(W(-0.5, -0.5, z - 0.05, 16, 0.9), '#b4d0e5', 86, 999, LN, 0.8); add(F(-0.5, -0.5, z - 0.05, 27, 0.9), '#ffffff', 86, 999, LN, 0.8);
    add(U(6.2, -1.4, z + 0.55, 19.95, 1.1), '#ffffff', 88, 999, '#9dc0d8', 0.7); add(F(6.2, -1.4, z - 0.2, 19.95, 0.75), '#ffffff', 88, 999, '#9dc0d8', 0.7); add(W(6.2, -1.4, z - 0.2, 1.1, 0.75), '#b4d0e5', 88); }
  // andaime fachadeiro na lateral
  for (let k = 0; k < 5; k++) { const z = k * H, at = slabAt(k), un = facAt(k); let g = '', d = ''; for (let y = 0; y <= 15; y += 2.5) g += l([-1.6, y, z], [-1.6, y, z + H]) + l([-0.8, y, z], [-0.8, y, z + H]); g += l([-1.6, 0, z + 1], [-1.6, 15, z + 1]) + l([-1.6, 0, z + H / 2 + 0.9], [-1.6, 15, z + H / 2 + 0.9]); for (let y = 0; y < 15; y += 5) d += l([-1.6, y, z], [-1.6, y + 2.5, z + H]) + l([-1.6, y + 5, z], [-1.6, y + 2.5, z + H]); add(W(-1.65, 0, z, 15, H), 'rgba(232,247,252,.5)', at, un); add(U(-1.6, 0, z + H, 0.9, 15), '#cfe3f0', at, un, '#4f94c8', 0.8); add(d, 'none', at, un, '#7fb0d4', 0.9); add(g, 'none', at, un, '#2f73ad', 1.2); }
  // marquise da entrada
  box(12.4, -2.7, 2.95, 5.6, 3.2, 0.28, WHT, 66, 999); add(F(12.4, -2.7, 2.95, 5.6, 0.28), '#00c4e7', 66); add(l([12.7, -2.5, 0], [12.7, -2.5, 2.95]) + l([17.7, -2.5, 0], [17.7, -2.5, 2.95]), 'none', 66, 999, '#0b4d97', 2);

  // canteiro
  { let m = ''; for (let k = 0; k < 5; k++) { let g = ''; const a = k * H, b = (k + 1) * H + 0.7; g += l([22.8, -1.7, a], [22.8, -1.7, b]) + l([23.6, -1.7, a], [23.6, -1.7, b]); for (let z = a; z < b - 0.2; z += 0.85) g += l([22.8, -1.7, z], [23.6, -1.7, Math.min(b, z + 0.85)]) + l([22.8, -1.7, z], [23.6, -1.7, z]); add(g, 'none', k ? slabAt(k - 1) : 5, 88, '#0b4d97', 1.5); } }
  const cab = { s: W(20.8, -2.6, 0.15, 1.6, 2.4), f: F(20.8, -2.6, 0.15, 1.9, 2.4), t: U(20.8, -2.6, 2.55, 1.9, 1.6), g: F(21, -2.6, 1.15, 1.5, 1.1), dy: H * pr(21.7, -2.6, 5)[2] };
  const cut = out.length; // daqui em diante fica na frente do elevador
  box(34.4, -2.6, 0, 6.4, 2.5, 2.6, NAV, -1, 90, '#052766'); add(F(35, -2.6, 0.95, 1.6, 1.1) + F(37.2, -2.6, 0.95, 1.6, 1.1), '#bdeffa', -1, 90); add(F(39.4, -2.6, 0.05, 1, 2.1), '#00c4e7', -1, 90);
  [[29.6, 0], [31.3, 0], [30.4, 0.95]].forEach(([x, z]) => box(x, -1.6, z, 1.5, 1.2, 0.9, CON, 3, 88)); { let g = ''; for (let i = 0; i < 6; i++) g += l([1.4, -1 - i * 0.26, 0.15 + (i % 2) * 0.12], [7.4, -1 - i * 0.26, 0.15 + (i % 2) * 0.12]); add(g, 'none', 1, 60, '#1d5c98', 2); }
  crew([[27.4, -1.4, 0], [10.2, -1.6, 0], [32.8, -2.2, 0]], 2, 90);
  { let g = '', f = '', c = ''; [[-5.8, 14.6], [21, 25]].forEach(([x, w]) => { f += F(x, -3.35, 0, w, 1.7); c += F(x, -3.35, 1.3, w, 0.4); for (let i = 0; i <= w; i += 2.1) g += l([x + i, -3.35, 0], [x + i, -3.35, 1.7]); }); add(f, '#ffffff', -1, 93, LN, 0.8); add(c, '#00c4e7', -1, 93); add(g, 'none', -1, 93, '#9dc0d8', 0.9); }
  // betoneira
  { const x = 11.2, y = -8.5, a = 5, u = 56, o = { slide: 1 }; let wh = '', hu = ''; [x + 1.2, x + 6.2, x + 7.9].forEach((w) => { const [X, Y, m] = pr(w, y, 0.55); wh += circ(X, Y, 0.58 * m); hu += circ(X, Y, 0.24 * m); });
    add(U(x - 1.4, y + 0.5, 0, 10.4, 2.6), 'rgba(5,39,102,.2)', a, u, 'none', 0, o); box(x, y, 0.6, 9, 2.4, 0.45, NAV, a, u, '#052766', 0.8, o); box(x, y, 0.7, 2.1, 2.4, 2.1, CYA, a, u, '#052766', 0.9, o); add(W(x, y + 0.25, 1.65, 1.9, 0.9), '#dff8fd', a, u, '#052766', 0.8, o); add(F(x + 0.35, y, 1.65, 1.2, 0.85), '#dff8fd', a, u, '#052766', 0.8, o);
    const ring = (X, r) => Array.from({ length: 18 }, (_, i) => pr(X, y + 1.2 + r * Math.cos(i / 9 * Math.PI), 2.35 + (X - x - 5) * 0.12 + r * Math.sin(i / 9 * Math.PI))), R = [[2.5, 0.5], [3.4, 1.05], [4.8, 1.32], [6.2, 1.2], [7.6, 0.85], [8.7, 0.5]].map(([e, r]) => ring(x + e, r));
    add(poly(hull(R.flat())), '#f4fafd', a, u, '#052766', 1, o); add([[1, 3], [2, 4]].map(([i, j]) => { const m = R[i], n = R[j]; return poly([m[13], m[12], n[8], n[9]]); }).join(''), '#0051a3', a, u, 'none', 0, o);
    add(wh, '#052766', a, u, 'none', 0, o); add(hu, '#d5e6f2', a, u, 'none', 0, o); }
  // entrega
  trees([[-3.9, 15, 1.1], [-4.2, 9.4, 1.2], [-4, 3.6, 1.1]], LAND + 1);
  crew([[13.4, -1.6, 0], [18.6, -2.2, 0], [19.3, -2, 0], [30, -1.6, 0], [37, -2.3, 0]], LAND + 3, 999, true);
  trees([[43.8, -3.8, 0.8], [35.6, -3.8, 0.8], [27.4, -3.8, 0.8], [21.4, -3.8, 0.8], [8.4, -3.8, 0.8], [2.2, -3.8, 0.8], [-4.2, -3.8, 0.8]], LAND + 2);

  // contorno do que está previsto
  const band = (x, y, a, b, z) => F(x, y, z - T, a, T) + W(x, y, z - T, b, T);
  for (let k = 0; k < 5; k++) { const z = k * H, zt = z + H - T; plans.push({ at: colAt(k), d: TX.map((x) => l([x, 0.4, z], [x, 0.4, zt])).join('') + TY.map((y) => l([0.4, y, z], [0.4, y, zt])).join(''), lite: l([0, 0, z], [0, 0, zt]) + l([26, 0, z], [26, 0, zt]) + l([0, 15, z], [0, 15, zt]) }); plans.push({ at: slabAt(k), d: band(-0.5, -0.5, 27, 16, z + H) + U(-0.5, -0.5, z + H, 27, 16), lite: band(-0.5, -0.5, 27, 16, z + H) + (k === 4 ? U(-0.5, -0.5, z + H, 27, 16) : '') }); let f = ''; for (let x = 6.2; x <= 26.1; x += 1.65) f += l([x, 0, z], [x, 0, zt]); plans.push({ at: facAt(k), fac: 1, d: f + F(6.2, 0, z, 19.8, H - T), lite: '' }); }
  for (let k = 0; k < 2; k++) plans.push({ at: slabAt(k) + 3, d: band(26.4, 1.4, 15.2, 0, (k + 1) * H), lite: band(26.4, 1.4, 15.2, 0, (k + 1) * H) + l([41.6, 1.4, k * H], [41.6, 1.4, (k + 1) * H]) });
  const g2 = (a, b) => { const s = pr(...a), e = pr(...b); return { x1: s[0].toFixed(0), y1: s[1].toFixed(0), x2: e[0].toFixed(0), y2: e[1].toFixed(0) }; };
  let ticks = ''; for (let i = 0; i <= 40; i++) ticks += `M${i * 10} 0V${i % 10 ? 5 : 10}`;
  return { jib, cab, ticks, back: out.slice(0, cut), front: out.slice(cut), fin: out.filter((o) => o.until > 100), plans, gf: g2([8, 0, 17], [21, 0, -2]), gl: g2([0, 4, 17], [0, 15, 0]), gw: g2([27, 2, 7], [41, 2, 0]) };
}

let maquete;
export const obterMaquete = () => { maquete = maquete || montarMaquete(); return maquete; };
