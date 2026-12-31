// Spurwerk – Gelände, Felder, Wegsuche. Ein Feld sind rund 3 km.
const W = 240, D = 320, KS = W / 140, KM = 5 / KS, N = W * D, FW = W * 2 + 1, FD = D * 2 + 1;
const DX = [1,1,0,-1,-1,-1,0,1], DZ = [0,1,1,1,0,-1,-1,-1], DL = [1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2,1,Math.SQRT2];
const LAND = 0, SEA = 1, FOREIGN = 2;
const px = lon => (lon - 5.5) * 14 * KS, pz = lat => (55.2 - lat) * 22.24 * KS;
const tileAt = (x, z) => (z | 0) * W + (x | 0), tx = t => t % W, tz = t => (t / W) | 0;
const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < D;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (x, z, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s + 11, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z, s = 0) => { const a = Math.floor(x), b = Math.floor(z); let u = x - a, v = z - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return mix(mix(hash(a, b, s), hash(a + 1, b, s), u), mix(hash(a, b + 1, s), hash(a + 1, b + 1, s), u), v); };
const fbm = (x, z, s = 0) => noise(x, z, s) * .55 + noise(x * 2.1, z * 2.1, s + 1) * .3 + noise(x * 4.3, z * 4.3, s + 2) * .15;
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

const Hf = new Float32Array(FW * FD), landF = new Float32Array(FW * FD), homeF = new Uint8Array(FW * FD);
const kind = new Uint8Array(N), river = new Uint8Array(N), forest = new Uint8Array(N);
const rivX = new Float32Array(N), rivZ = new Float32Array(N), rivY = new Float32Array(N), nodeH = new Float32Array(N);
const riverLines = [], lakes = [];

function H(x, z) {
  let fx = clamp(x * 2, 0, FW - 1.001), fz = clamp(z * 2, 0, FD - 1.001); const a = fx | 0, b = fz | 0; fx -= a; fz -= b; const i = b * FW + a;
  return (Hf[i] * (1 - fx) + Hf[i + 1] * fx) * (1 - fz) + (Hf[i + FW] * (1 - fx) + Hf[i + FW + 1] * fx) * fz;
}
function baseHeight(lon, lat) {
  let h = .16 + smooth(52.2, 48.5, lat) * .5, m = 0;
  for (const q of HILLS) { const a = (lon - q[0]) / q[2], b = (lat - q[1]) / q[3], r = a * a + b * b; if (r < 7) m += q[4] * Math.exp(-r * .8); }
  m += smooth(47.92, 47.3, lat) * smooth(9.4, 10.3, lon) * 4.4 + smooth(47.5, 47, lat) * smooth(9.6, 9, lon) * 3;
  const x = px(lon), z = pz(lat), n = fbm(x * .22, z * .22, 5), r = 1 - Math.abs(2 * noise(x * .45, z * .45, 9) - 1);
  return h + (n - .45) * .32 + m * (.35 + .45 * n + .5 * r * r);
}
function genWorld() {
  const L0 = new Float32Array(FW * FD);
  for (let j = 0; j < FD; j++) for (let i = 0; i < FW; i++) {
    const k = j * FW + i, x = i / 2, z = j / 2, lon = x / 14 / KS + 5.5 + (noise(x * .9, z * .9, 3) - .5) * .07, lat = 55.2 - z / 22.24 / KS + (noise(x * .9, z * .9, 4) - .5) * .05;
    const home = inPoly(BORDER, lon, lat) || ISLANDS.some(p => inPoly(p, lon, lat)); homeF[k] = home;
    L0[k] = home || !(SEAS.some(p => inPoly(p, lon, lat))) || FOREIGN_ISLES.some(q => ((lon - q[0]) / q[2]) ** 2 + ((lat - q[1]) / q[3]) ** 2 < 1) ? 1 : 0;
  }
  for (let j = 0; j < FD; j++) for (let i = 0; i < FW; i++) { let s = 0, c = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < FW && v < FD) { s += L0[v * FW + u]; c++; } } landF[j * FW + i] = s / c; }
  for (let j = 0; j < FD; j++) for (let i = 0; i < FW; i++) {
    const k = j * FW + i, l = landF[k], h = baseHeight(i / 2 / 14 / KS + 5.5, 55.2 - j / 2 / 22.24 / KS);
    Hf[k] = l < .5 ? -(.5 - l) * 1.4 - .02 : .08 + h * smooth(.45, 1, l);
  }
  for (let t = 0; t < N; t++) { const k = (tz(t) * 2 + 1) * FW + tx(t) * 2 + 1; kind[t] = landF[k] < .5 ? SEA : homeF[k] ? LAND : FOREIGN; }
  // Seen und Flüsse in das Gelände schneiden
  const near = new Float32Array(FW * FD).fill(99), lev = new Float32Array(FW * FD);
  for (const l of LAKES) { const q = [l[0], l[1], l[2] * KS, l[3] * KS, l[4]], x = px(q[0]), z = pz(q[1]), r = q[4] * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); let y = 9;
    for (let a = 0; a < 6.28; a += .3) { const u = Math.cos(a) * q[2], v = Math.sin(a) * q[3]; y = Math.min(y, H(x + u * c - v * s, z + u * s + v * c)); }
    y = Math.max(.1, y); lakes.push({x, z, rx: q[2], rz: q[3], r, y});
    for (let j = Math.max(0, (z - 13) * 2 | 0); j < Math.min(FD, (z + 13) * 2); j++) for (let i = Math.max(0, (x - 13) * 2 | 0); i < Math.min(FW, (x + 13) * 2); i++) {
      const a = i / 2 - x, b = j / 2 - z, u = (a * c + b * s) / q[2], v = (-a * s + b * c) / q[3], d = Math.max(0, (Math.hypot(u, v) - .95)) * Math.min(q[2], q[3]) + .3, k = j * FW + i; if (d < near[k]) { near[k] = d; lev[k] = y; }
      if (i & 1 && j & 1 && u * u + v * v < .9) { const t = tileAt(i / 2, j / 2); kind[t] = SEA; rivY[t] = y; } }
  }
  for (const [name, nav, down, pts] of RIVERS) {
    const chain = [];
    for (let i = 0; i + 1 < pts.length; i++) { const ax = px(pts[i][0]), az = pz(pts[i][1]), bx = px(pts[i + 1][0]), bz = pz(pts[i + 1][1]), n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
      for (let s = 0; s <= n; s++) { const f = s / n, w = Math.sin(f * Math.PI) * 1.6, x = mix(ax, bx, f) + (noise(ax + s * .3, 7.7, 21) - .5) * w, z = mix(az, bz, f) + (noise(3.3, az + s * .3, 22) - .5) * w; const t = tileAt(x, z); if (chain[chain.length - 1] !== t && chain[chain.length - 2] !== t) chain.push(t); } }
    // Treppenstufen entfernen
    for (let i = 1; i + 1 < chain.length; i++) if (Math.max(Math.abs(tx(chain[i - 1]) - tx(chain[i + 1])), Math.abs(tz(chain[i - 1]) - tz(chain[i + 1]))) < 2) { chain.splice(i, 1); i--; if (i < 0) i = 0; }
    let P = chain.map(t => [tx(t) + .5, tz(t) + .5]);
    for (let r = 0; r < 2; r++) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p);
    let y = P.map(p => Math.max(.05, Math.min(H(p[0], p[1]), H(p[0] + .6, p[1]), H(p[0] - .6, p[1]), H(p[0], p[1] + .6), H(p[0], p[1] - .6))));
    if (down) for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1]);
    chain.forEach((t, i) => { if (river[t]) y[i] = down ? Math.min(y[i], rivY[t]) : rivY[t]; });
    for (let r = 0; r < 4; r++) y = y.map((v, i) => i && i < y.length - 1 ? (y[i - 1] + v * 2 + y[i + 1]) / 4 : v);
    chain.forEach((t, i) => { if (kind[t] === SEA || river[t]) return; river[t] = nav ? 1 : 2; rivX[t] = P[i][0]; rivZ[t] = P[i][1]; rivY[t] = y[i]; });
    const line = []; for (let i = 0; i + 1 < P.length; i++) for (let s = 0; s < 4; s++) { const f = s / 4, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
      const cr = q => .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f); line.push([cr(0), mix(y[i], y[i + 1], f), cr(1)]); }
    riverLines.push({name, nav, line});
    for (const p of line) for (let j = Math.max(0, Math.ceil(p[2] * 2 - 4)); j <= Math.min(FD - 1, p[2] * 2 + 4); j++) for (let i = Math.max(0, Math.ceil(p[0] * 2 - 4)); i <= Math.min(FW - 1, p[0] * 2 + 4); i++) { const d = Math.hypot(i / 2 - p[0], j / 2 - p[2]), k = j * FW + i; if (d < near[k]) { near[k] = d; lev[k] = p[1]; } }
  }
  for (let k = 0; k < near.length; k++) if (near[k] < 2) { const w = 1 - smooth(.66, 2, near[k]); if (landF[k] >= .5) { Hf[k] = near[k] < .3 ? lev[k] - .1 : near[k] < .66 ? lev[k] - .03 : mix(Hf[k], lev[k] + .03, w); } }
  // Rand abfallen lassen, damit die Karte wie ein Modell wirkt
  for (let j = 0; j < FD; j++) for (let i = 0; i < FW; i++) { const e = Math.min(i, j, FW - 1 - i, FD - 1 - j) / 2; if (e < 5) Hf[j * FW + i] = mix(-1, Hf[j * FW + i], smooth(0, 5, e)); }
  for (let t = 0; t < N; t++) { const x = tx(t) + .5, z = tz(t) + .5;
    nodeH[t] = river[t] ? rivY[t] + .3 : H(x, z);
    const h = nodeH[t], f = fbm(x * .16, z * .16, 40) + smooth(.7, 1.6, h) * .2; forest[t] = kind[t] !== SEA && !river[t] && f > .57 && h < 3.4 && h > .1 ? 1 : 0; }
}

// Binärer Heap
class Heap { constructor() { this.k = []; this.v = []; } get size() { return this.k.length; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }
const octile = (a, b) => { const x = Math.abs(tx(a) - tx(b)), z = Math.abs(tz(a) - tz(b)); return Math.max(x, z) + .4142 * Math.min(x, z); };
const turn = (a, b) => { const d = Math.abs(a - b); return d > 4 ? 8 - d : d; };
const step = (t, d) => { const x = tx(t) + DX[d], z = tz(t) + DZ[d]; return x < 0 || z < 0 || x >= W || z >= D ? -1 : z * W + x; };
