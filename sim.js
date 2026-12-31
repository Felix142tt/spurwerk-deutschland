// Spurwerk – Spiellogik: Bau, Linien, Fahrzeuge, Wirtschaft. Kennt weder DOM noch 3D.
const rail = new Uint8Array(N), road = new Uint8Array(N), railO = new Uint8Array(N), roadO = new Uint8Array(N);
const tram = new Uint8Array(N), tramO = new Uint8Array(N), NET = {rail, road, tram}, OWN = {rail: railO, road: roadO, tram: tramO};
const lane = new Uint8Array(N), village = new Uint8Array(N);   // schmale Straßen (langsamer) und Dörfer
const compat = (a, b) => a === b || a !== 'rail' && b !== 'rail' && !!NET[a] && !!NET[b];   // Busse und Bahnen teilen sich die Straße
const parts = s => s.parts || [s.t], plats = s => parts(s).length, slots = s => s.lv * 2 + plats(s) - 1 + (s.m === 'road' || s.m === 'tram' ? 4 : 0), size = s => Math.min(4, s.lv + (plats(s) - 1) * .5);
const urban = new Uint8Array(N), block = new Int16Array(N);
let G = null, stAt = new Map(), netVer = 1, routes = new Map(), occ = new Map();
const EV = {news() {}, money() {}, tiles() {}, stations() {}, cities() {}, over() {}};   // von der Oberfläche belegt
const ME = 1, AI = 2;
const cityR = c => 1.15 + Math.sqrt(c.pop / 1e6) * 3.1;
const dateOf = d => new Date(Date.UTC(G.y0, 2, 1) + d * 864e5), yearNow = () => dateOf(G.day).getUTCFullYear();
const dist2 = (a, b) => Math.hypot(tx(a) - tx(b), tz(a) - tz(b));
const station = id => G.stations.find(s => s.id === id), line = id => G.lines.find(l => l.id === id), model = id => MODELS.find(m => m.id === id);
const euro = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return s + (a >= 1e7 ? (a / 1e6).toFixed(1).replace('.', ',') + ' Mio.' : Math.round(a).toLocaleString('de-DE')) + ' €'; };
const num = v => Math.round(v).toLocaleString('de-DE');

function newGame(o) {
  G = {v: 3, pv: 1, y0: o.year, day: 0, uid: 1, stations: [], lines: [], veh: [], contracts: [], done: {}, news: [], stats: {pax: 0, cargo: 0}, debt: 0, rival: o.rival,
    co: [null, mkCo(o.name, '#d8232a', o.money), mkCo('Nordwind Logistik', '#0e8f7e', 1800000)], cities: [], inds: []};
  [rail, road, tram, railO, roadO, tramO, block, lane, village].forEach(a => a.fill(0)); stAt = new Map();
  G.cities = CITIES.map((c, i) => ({id: i, n: c[0], x: Math.floor(px(c[1])) + .5, z: Math.floor(pz(c[2])) + .5, pop: c[3], got: {}, srv: 0, moved: 0, made: 0, lm: 0, lt: 0}));
  quiet = true; setUrban();
  for (const [k, n, lo, la] of PLANTS) { const sp = findFree(px(lo), pz(la), 13); if (sp < 0) continue; const d = INDUSTRY[k], id = G.inds.length;
    G.inds.push({id, k, n, t: sp, x: tx(sp) + 1, z: tz(sp) + 1, prod: d.prod ? Math.round(d.prod * (.8 + hash(id, 3) * .5)) : 0, stock: {}, made: 0, moved: 0, lm: 0, lt: 0}); block4(sp, id + 1); }
  growStreets(); outRoads(); for (const [a, b] of HIGHWAYS) { const f = n => { const c = G.cities.find(c => c.n === n); return landNear(tileAt(c.x, c.z)); }, p = planTrack('road', f(a), f(b), 0); if (p) applyTrack('road', p, 0); } joinStreets(); landRoads(); { const old = []; for (let t = 0; t < N; t++) if (road[t]) old.push(t); splitRoads(); villages(old); } G.cut = 1; quiet = false;
  G.co[ME].fin = [mkFin(o.year)]; G.co[AI].fin = [mkFin(o.year)]; netVer++; routes.clear();
  for (let i = 0; i < 3; i++) newContract();
}
const mkFin = y => ({y, inc: {}, run: 0, infra: 0, build: 0, buy: 0, int: 0, other: 0});
const mkCo = (n, col, money) => ({n, col, money, loan: Math.min(money, 1000000), max: 5000000, hist: [], fin: []});
const landNear = t => { if (kind[t] === LAND && !river[t]) return t; for (let d = 0; d < 8; d++) { const s = step(t, d); if (s >= 0 && kind[s] === LAND && !river[s] && !block[s]) return s; } return t; };
const free = t => t >= 0 && kind[t] === LAND && !river[t] && !block[t] && !rail[t] && !road[t] && !tram[t] && !stAt.has(t);
const four = t => [t, t + 1, t + W, t + W + 1];
const block4 = (t, v) => four(t).forEach(q => { block[q] = v; });
function findFree(x, z, r) { let best = -1, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = Math.floor(x) + i, b = Math.floor(z) + j; if (a < 1 || b < 1 || a > W - 3 || b > D - 3) continue; const t = b * W + a, d = i * i + j * j; if (d < bd && four(t).every(q => free(q) && !urban[q]) && Math.abs(nodeH[t] - nodeH[t + W + 1]) < .8) { bd = d; best = t; } } return best; }
// Unregelmäßiger Stadtrand; wo Städte aneinanderstoßen, gehört das Feld zur näheren
function setUrban() { urban.fill(0); const near = new Map(); for (const c of G.cities) { const r = cityR(c), R = Math.ceil(r * 1.15); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const x = c.x + i, z = c.z + j; if (!inside(x, z)) continue; const t = tileAt(x, z), q = Math.hypot(i, j) / r; if (q <= .84 + .3 * noise(x * .45, z * .45, 8) && kind[t] === LAND && !river[t] && !block[t] && q < (near.has(t) ? near.get(t) : 9)) { near.set(t, q); urban[t] = c.id + 1; } } } }

// Stadtstraßen: zwei Hauptachsen, die auch Flüsse queren, dazwischen schmale Nebenstraßen mit Lücken
function growStreets() { const ch = [], can = t => kind[t] === LAND && !block[t] && !rail[t] && !(stAt.has(t) && !compat('road', stAt.get(t).m));
  const link = (a, b, d, small) => { if (road[a] >> d & 1) return; if (small) { if (!road[a]) lane[a] = 1; if (!road[b]) lane[b] = 1; } road[a] |= 1 << d; road[b] |= 1 << ((d + 4) % 8); ch.push(a, b); };
  for (const c of G.cities) { const n0 = ch.length, R = Math.ceil(cityR(c)) + 1, cx = Math.floor(c.x), cz = Math.floor(c.z);
    for (const [d, o] of [[0, 0], [2, 0], ...[0, 2].flatMap(d => Array.from({length: R}, (_, i) => i + 1).filter(i => !(i % 2)).flatMap(i => [[d, i], [d, -i]]))]) { let last = -1, gap = [];
      for (let i = -R; i <= R; i++) { const x = cx + (d ? o : i), z = cz + (d ? i : o); if (!inside(x, z)) continue; const t = z * W + x;
        if (urban[t] === c.id + 1 && can(t)) { if (last >= 0 && (!gap.length || !o) && !(o && hash(t, d, 12) < .13)) { const l = [last, ...gap, t]; for (let k = 0; k + 1 < l.length; k++) link(l[k], l[k + 1], d, o); } last = t; gap = []; }
        else if (last >= 0 && river[t] && can(t) && gap.length < 3) gap.push(t); else { last = -1; gap = []; } } }
    // Kleine Orte ohne passende Reihe bekommen wenigstens eine Dorfstraße
    if (ch.length === n0) { const own = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (inside(cx + i, cz + j)) { const t = (cz + j) * W + cx + i; if (urban[t] === c.id + 1 && can(t)) own.push(t); } if (!own.some(t => road[t])) for (const t of own) for (const d of [0, 2]) { const s = step(t, d); if (own.includes(s)) link(t, s, d); }
      if (ch.length === n0 && !own.some(t => road[t])) for (const t of own) for (const d of [0, 2, 4, 6]) { const s = step(t, d); if (s >= 0 && !river[s] && can(s)) link(t, s, d); } } }
  return ch; }

// Ausfallstraßen: in jede Himmelsrichtung führt eine Straße ein Stück aus der Stadt hinaus
const OUT = 3;
function outRoads() { const ch = [], ok = t => t >= 0 && kind[t] === LAND && !river[t] && !block[t] && !rail[t] && !stAt.has(t);
  for (const c of G.cities) { const R = Math.ceil(cityR(c)) + 1, own = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (inside(c.x + i, c.z + j)) { const t = tileAt(c.x + i, c.z + j); if (urban[t] === c.id + 1 && road[t] && !river[t] && !block[t]) own.push(t); }
    for (const d of [0, 2, 4, 6]) { let best = null, bs = -1e9;
      for (const a of own) { const l = [a]; let n = 0, t = a, hit = false; while (n < OUT) { const s = step(t, d); if (s < 0 || Math.abs(nodeH[s] - nodeH[t]) > 1.2) break; const con = road[t] >> d & 1; if (!con && !ok(s)) break; if (urban[s] === c.id + 1 && l.length > 1 + R || !con && urban[s] !== c.id + 1 && (urban[s] || [0, 1, 2, 3, 4, 5, 6, 7].some(e => { const q = step(s, e); return q >= 0 && q !== t && road[q] && urban[q] !== c.id + 1; }))) break; l.push(s); if (urban[s] !== c.id + 1) n++; t = s; if (urban[s] && urban[s] !== c.id + 1 && road[s]) { hit = true; break; } }
        if (!n) continue; const u = tx(a) + .5 - c.x, v = tz(a) + .5 - c.z, side = Math.abs(u * DZ[d]) + Math.abs(v * DX[d]), fresh = l.slice(1).filter((s, i) => !(road[l[i]] >> d & 1)).length, s = (hit ? OUT : n) * 10 - side * 2 - fresh * 1.5; if (s > bs) { bs = s; best = l; } }
      if (best) for (let k = 0; k + 1 < best.length; k++) { const a = best[k], b = best[k + 1]; if (road[a] >> d & 1) continue; road[a] |= 1 << d; road[b] |= 1 << ((d + 4) % 8); ch.push(a, b); } } }
  return ch; }

// Landstraßen: schmale, gewundene Straßen zwischen benachbarten Städten (Gabriel-Nachbarn)
function landRoads() { const C = G.cities, E = []; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) { const a = C[i], b = C[j], q = (a.x - b.x) ** 2 + (a.z - b.z) ** 2; if (q > 48 * 48 || HIGHWAYS.some(h => h.includes(a.n) && h.includes(b.n)) || C.some(c => c !== a && c !== b && (c.x - a.x) ** 2 + (c.z - a.z) ** 2 + (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < q)) continue; E.push([q, a, b]); }
  E.sort((a, b) => a[0] - b[0]); const at = c => { let r = -1, bd = 1e9; const t = tileAt(c.x, c.z); if (road[t] && !river[t]) return t; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (inside(c.x + i, c.z + j)) { const s = tileAt(c.x + i, c.z + j), d = i * i + j * j; if (road[s] && !river[s] && d < bd) { bd = d; r = s; } } return r < 0 ? landNear(t) : r; };
  for (const [, a, b] of E) { const p = planTrack('road', at(a), at(b), 0, 2); if (!p) continue; const fresh = p.tiles.filter(t => !road[t]); for (const t of fresh) lane[t] = 1; applyTrack('road', p, 0); } }
// Zum Spielbeginn ist keine Stadt mit einer anderen verbunden: Jedes Straßenfeld gehört zur nächsten Stadt, an der Grenze entsteht eine Lücke
function splitRoads() { const own = new Int16Array(N).fill(-1), clear = t => { if (roadO[t]) return; for (let d = 0; d < 8; d++) if (road[t] >> d & 1) road[step(t, d)] &= ~(1 << (d + 4) % 8); road[t] = 0; lane[t] = 0; };
  const spread = () => { own.fill(-1); const q = []; for (let t = 0; t < N; t++) if (road[t] && urban[t]) { own[t] = urban[t] - 1; q.push(t); } for (let i = 0; i < q.length; i++) for (let d = 0; d < 8; d++) if (road[q[i]] >> d & 1) { const s = step(q[i], d); if (own[s] < 0) { own[s] = own[q[i]]; q.push(s); } } };
  spread(); const gap = new Set(); for (let t = 0; t < N; t++) for (let d = 0; d < 8; d++) if (road[t] >> d & 1) { const s = step(t, d); if (own[s] === own[t] || roadO[t] || roadO[s]) continue; road[t] &= ~(1 << d); road[s] &= ~(1 << (d + 4) % 8); for (const q of [t, s]) if (!urban[q]) { gap.add(q); for (let e = 0; e < 8; e++) if (road[q] >> e & 1) { const n = step(q, e); if (!urban[n]) gap.add(n); } } }
  gap.forEach(clear);
  // Außerhalb der Stadt bleiben nur kurze Straßenstücke stehen
  const far = new Uint8Array(N).fill(99), q = []; for (let t = 0; t < N; t++) if (road[t] && urban[t]) { far[t] = 0; q.push(t); } for (let i = 0; i < q.length; i++) for (let d = 0; d < 8; d++) if (road[q[i]] >> d & 1) { const s = step(q[i], d); if (far[s] === 99) { far[s] = far[q[i]] + 1; q.push(s); } } for (let t = 0; t < N; t++) if (road[t] && far[t] > OUT + 1) clear(t);
  spread(); for (let t = 0; t < N; t++) if (road[t] && own[t] < 0) clear(t);
  // Keine halben Brücken und keine einzelnen Felder ohne Anschluss
  for (let more = true; more;) { more = false; for (let t = 0; t < N; t++) { if (!road[t] && lane[t]) lane[t] = 0; if (road[t] && !roadO[t] && river[t] && !(road[t] & (road[t] - 1))) { clear(t); more = true; } } } }
// Kurze Dorfstraße ohne Anschluss nach außen
function villageStreet(t) { if (road[t]) return; const ok = s => s >= 0 && free(s) && !urban[s] && Math.abs(nodeH[s] - nodeH[t]) < .6; if (!ok(t)) return; const a = hash(t, 3, 35) < .5 ? 0 : 2; for (const d of [a, a + 4]) { const s = step(t, d); if (ok(s)) { road[t] |= 1 << d; road[s] |= 1 << (d + 4) % 8; lane[t] = lane[s] = 1; if (!village[s]) village[s] = 1; } } }
// Dörfer entlang der alten Landstraßen, mit einer kurzen Seitenstraße
function villages(old) { const cand = [], put = []; for (const t of old) if (!urban[t] && !river[t] && !block[t] && nodeH[t] < 2.6) cand.push([hash(t, 4, 33), t]);
  cand.sort((a, b) => a[0] - b[0]); for (const [h, t] of cand) { const x = tx(t) + .5, z = tz(t) + .5; if (put.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 30) || G.cities.some(c => Math.hypot(c.x - x, c.z - z) < cityR(c) + 2.4)) continue; put.push([x, z]); village[t] = 2; villageStreet(t);
    for (let d = 0; d < 8; d++) { const s = step(t, d); if (s >= 0 && kind[s] === LAND && !river[s] && !block[s] && !urban[s] && hash(s, d, 34) < (d & 1 ? .4 : .75)) village[s] = 1; }
    const side = !road[t] ? [] : [0, 2, 4, 6].filter(d => { const s = step(t, d); return !(road[t] >> d & 1) && s >= 0 && free(s) && !urban[s] && Math.abs(nodeH[s] - nodeH[t]) < .5 && ![1, 7].some(e => road[t] >> (d + e) % 8 & 1); }); if (side.length) { const d = side[h * 9973 % side.length | 0], s = step(t, d); road[t] |= 1 << d; road[s] |= 1 << (d + 4) % 8; lane[s] = village[s] = 1; } } }

// Getrennte Stadtteile (etwa durch einen Fluss) mit dem Rest der Stadt verbinden
function joinStreets() { const all = []; for (const c of G.cities) { for (let g = 0; g < 14; g++) { const R = Math.ceil(cityR(c)) + 1, own = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (inside(c.x + i, c.z + j)) { const t = tileAt(c.x + i, c.z + j); if (urban[t] === c.id + 1 && road[t] && !stAt.has(t)) own.push(t); } if (!own.length) break;
    const seen = new Set([own[0]]), st = [own[0]]; while (st.length) { const t = st.pop(); for (let d = 0; d < 8; d++) if (road[t] >> d & 1) { const s = step(t, d); if (!seen.has(s)) { seen.add(s); st.push(s); } } }
    let bd = 1e9, A = -1, B = -1; for (const b of own) if (!seen.has(b)) for (const a of own) if (seen.has(a) && octile(a, b) < bd) { bd = octile(a, b); A = a; B = b; } if (A < 0) break; const p = planTrack('road', A, B, 0); if (!p) break; applyTrack('road', p, 0); all.push(...p.tiles); } } return all; }

// ---------- Geld ----------
function pay(o, v, cat, cargo) { if (!o) return; const c = G.co[o], f = c.fin[c.fin.length - 1]; c.money += v; if (cargo) f.inc[cargo] = (f.inc[cargo] || 0) + v; else f[cat] += v; if (o === ME) EV.money(v, cat); }
function value(o) { const c = G.co[o]; let v = c.money - c.loan; for (const s of G.stations) if (s.o === o) v += MODES[s.m].cost * s.lv * .5 + (plats(s) - 1) * PLATFORM * .5; for (const q of G.veh) if (q.o === o) v += vehValue(q); let r = 0; for (let t = 0; t < N; t++) { if (rail[t] && railO[t] === o) r += 3500; if (road[t] && roadO[t] === o) r += 1300; if (tram[t] && tramO[t] === o) r += 1500; } return v + r; }
const vehPrice = (m, w) => m.p + (m.m === 'rail' ? w.length * 12000 : 0);
const vehValue = v => vehPrice(model(v.md), v.w) * Math.max(.08, .8 - (G.day - v.born) / 365 / 28);

// ---------- Bauen ----------
const COST = {rail: 5000, road: 2000, tram: 2400};
const gA = new Float32Array(N), pA = new Int32Array(N), dA = new Int8Array(N);
// opt 1: vorhandene schmale Straßen so lassen, opt 2: gewundene Landstraße. Sonst baut der Straßenbau schmale Straßen aus.
// Felder mit Häusern: Straßen führen daran vorbei und werden dort nicht verbreitert
const homes = t => t >= 0 && (urban[t] || village[t]) && !river[t] && !rail[t] && !block[t] && !stAt.has(t);
const razes = (t, s, d) => homes(t) || homes(s) || d & 1 && (homes(step(t, (d + 7) % 8)) || homes(step(t, (d + 1) % 8)));
const narrow = (a, b) => lane[a] || lane[b], widens = (a, b) => lane[a] && !homes(a) || lane[b] && !homes(b);
function planTrack(k, a, b, o, opt = 0) {
  const wide = k === 'road' && o && !opt, net = NET[k], base = COST[k], ok = t => { if (kind[t] !== LAND) return false; const s = stAt.get(t); if (s) return compat(s.m, k); return !block[t]; };
  if (a === b || !ok(a) || !ok(b)) return null;
  const spare = k === 'road' && o;
  const far = opt === 2 ? octile(a, b) * 1.25 + 6 : 1e9, hw = opt === 2 ? .8 : .6;
  gA.fill(1e12); pA.fill(-1); dA.fill(-1); const q = new Heap(); gA[a] = 0; q.push(0, a); const shut = new Uint8Array(N);
  while (q.size) { const t = q.pop(); if (shut[t]) continue; shut[t] = 1; if (t === b) break;
    for (let d = 0; d < 8; d++) { const s = step(t, d); if (s < 0 || shut[s] || !ok(s) || far < 1e9 && octile(a, s) + octile(s, b) > far) continue; let w;
      const tn = dA[t] < 0 ? 0 : turn(dA[t], d); if (tn > 2) continue;
      const dh = Math.abs(nodeH[s] - nodeH[t]); if (k === 'rail' && dh > 1.3) continue;
      if (net[t] >> d & 1) w = wide && widens(t, s) ? stepCost(k, t, s, d) * .5 : base * .25 * DL[d]; else w = stepCost(k, t, s, d) * (urban[s] ? 1.1 : 1) * (opt === 2 ? .6 + 1.5 * noise(tx(s) * .45, tz(s) * .45, 61) : 1) + dh * base * 2;
      if (spare && !(net[t] >> d & 1) && razes(t, s, d)) w += base * 60;
      // Die Straßenbahn fährt, wo es geht, auf der vorhandenen Straße
      if (k === 'tram' && !(net[t] >> d & 1) && !(road[t] >> d & 1)) w += base * (razes(t, s, d) ? 30 : 2);
      w += tn * base * (tn > 1 ? 1.2 : .12);
      const g = gA[t] + w; if (g < gA[s]) { gA[s] = g; pA[s] = t; dA[s] = d; q.push(g + octile(s, b) * base * hw, s); } } }
  if (pA[b] < 0) return null;
  const tiles = []; for (let t = b; t >= 0; t = pA[t]) tiles.push(t); tiles.reverse();
  let cost = 0, len = 0, bridges = 0, raze = 0; for (let i = 0; i + 1 < tiles.length; i++) { const d = dA[tiles[i + 1]]; if (!(net[tiles[i]] >> d & 1)) { if (spare && razes(tiles[i], tiles[i + 1], d)) raze++; cost += stepCost(k, tiles[i], tiles[i + 1], d); len++; if (river[tiles[i + 1]]) bridges++; } else if (wide && widens(tiles[i], tiles[i + 1])) { cost += stepCost(k, tiles[i], tiles[i + 1], d) * .5; len++; } }
  return {k, wide, raze, tiles, cost: Math.round(cost), len, bridges, dirs: tiles.slice(1).map(t => dA[t])};
}
function stepCost(k, t, s, d) { const b = COST[k]; let c = b * DL[d] + Math.abs(nodeH[s] - nodeH[t]) * b * 3;
  if (k === 'tram' && road[s]) return c * (river[s] ? 2 : 1);
  if (river[s]) c += b * 6; else if (d & 1 && river[step(t, (d + 7) % 8)] && river[step(t, (d + 1) % 8)]) c += b * 6;
  if (urban[s]) c += k === 'rail' ? 15000 : 1500; if (forest[s]) c += 900; return c; }
function applyTrack(k, p, o) { const net = NET[k], own = OWN[k], ch = [];
  for (let i = 0; i + 1 < p.tiles.length; i++) { const a = p.tiles[i], b = p.tiles[i + 1], d = p.dirs[i], e = (d + 4) % 8; if (net[a] >> d & 1) continue; if (!net[a]) own[a] = o; net[a] |= 1 << d; if (!net[b]) own[b] = o; net[b] |= 1 << e; ch.push([a, d], [b, e]); }
  if (p.wide) for (const t of p.tiles) if (lane[t] && !homes(t)) { lane[t] = 0; ch.push([t, -1]); }
  netChanged(p.tiles); return ch; }
let quiet = false;   // beim Aufbau der Karte nicht nach jeder Straße neu zeichnen
function netChanged(tiles) { netVer++; routes.clear(); if (!quiet) EV.tiles(tiles); }
function undoTrack(k, ch) { const net = NET[k]; for (const [t, d] of ch) if (d < 0) lane[t] = 1; else net[t] &= ~(1 << d); netChanged(ch.map(c => c[0])); fixPaths(); }
function removeAt(t, o) {
  let s = stAt.get(t); if (!s && block[t] >= 5000) s = station(block[t] - 5000);
  if (s) { if (s.o !== o) return 'Diese Station gehört der Konkurrenz.';
    if (plats(s) > 1) { s.parts.splice(s.parts.indexOf(t), 1); if (s.t === t) s.t = s.parts[0]; stAt.delete(t); pay(o, -1000, 'build'); netVer++; routes.clear(); EV.stations(); return ''; } if (G.lines.some(l => l.stops.some(q => q.s === s.id))) return 'Diese Station wird noch von einer Linie angefahren.'; dropStation(s); pay(o, -2000, 'build'); return ''; }
  let did = false; for (const k in NET) { const net = NET[k], own = OWN[k]; if (!net[t] || own[t] !== o) continue; const ch = [t]; for (let d = 0; d < 8; d++) if (net[t] >> d & 1) { const n = step(t, d); net[n] &= ~(1 << ((d + 4) % 8)); ch.push(n); } net[t] = 0; if (k === 'road') lane[t] = 0; did = true; pay(o, -500, 'build'); netChanged(ch); }
  if (did) { fixPaths(); return ''; } return 'Hier steht nichts, was dir gehört.';
}
function dropStation(s) { G.stations.splice(G.stations.indexOf(s), 1); stAt.delete(s.t); if (s.m === 'air') block4(s.t, 0); else if (s.m === 'water') block[s.t] = 0; EV.stations(); }
function stationCheck(m, t, o) {
  if (t < 0 || kind[t] !== LAND || river[t]) return 'Stationen brauchen festes Land in Deutschland.';
  if (stAt.has(t) || block[t]) return 'Das Feld ist belegt.';
  if (m === 'rail' && (road[t] || tram[t])) return 'Hier verläuft eine Straße. Nimm ein Feld daneben.';
  if ((m === 'road' || m === 'tram') && rail[t]) return 'Hier liegt schon ein Bahngleis.';
  if (m === 'water') { if (rail[t] || road[t] || tram[t]) return 'Das Feld ist belegt.'; if (dockOf(t) < 0) return 'Ein Hafen muss an schiffbarem Wasser liegen.'; }
  if (m === 'air' && (tx(t) > W - 3 || !four(t).every(free) || Math.max(...four(t).map(q => nodeH[q])) - Math.min(...four(t).map(q => nodeH[q])) > .5)) return 'Ein Flughafen braucht 2 × 2 freie, ebene Felder.';
  return '';
}
const wet = t => t >= 0 && (kind[t] === SEA || river[t] === 1);
const dockOf = t => { for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) { const s = step(t, d); if (wet(s)) return s; } return -1; };
function covers(s) { const r = MODES[s.m].rad, P = parts(s).map(t => [tx(t) + .5, tz(t) + .5]), nr = (q, l) => P.some(p => Math.hypot(q.x - p[0], q.z - p[1]) <= l); return {c: G.cities.filter(c => nr(c, r + cityR(c) * .8)), i: G.inds.filter(i => nr(i, r + .9))}; }
// Angrenzender eigener Bahnhof, der noch einen Bahnsteig verträgt
const joins = (m, t, o) => { if (m !== 'rail') return null; for (const d of [0, 2, 4, 6]) { const s = stAt.get(step(t, d)); if (s && s.m === 'rail' && s.o === o && plats(s) < MAXPLAT) return s; } return null; };
const stationCost = (m, t, o) => joins(m, t, o) ? PLATFORM : MODES[m].cost;
function addStation(m, t, o) {
  const old = joins(m, t, o); if (old) { old.parts.push(t); stAt.set(t, old); pay(o, -PLATFORM, 'build'); netVer++; routes.clear(); EV.tiles([t]); EV.stations(); return old; }
  const s = {id: G.uid++, m, t, o, lv: 1, wait: {}, rate: {}, last: {}, act: {}}; if (m === 'water') s.dock = dockOf(t); if (m === 'rail') s.parts = [t];
  const cv = covers(s), city = G.cities.slice().sort((a, b) => Math.hypot(a.x - tx(t), a.z - tz(t)) - Math.hypot(b.x - tx(t), b.z - tz(t)))[0], base = !cv.c.length && cv.i.length ? cv.i[0].n : city.n;
  const suf = {rail: [' Hbf', ' Nord', ' Süd', ' West', ' Ost'], road: [' ZOB', ' Markt', ' Tor', ' Ring', ' Allee'], tram: [' Rathaus', ' Altstadt', ' Park', ' Messe', ' Zoo', ' Theater', ' Schloss', ' Stadion', ' Klinik', ' Friedhof', ' Museum', ' Bad'], water: [' Hafen', ' Kai', ' Mole'], air: [' Flughafen', ' Airport Süd']}[m];
  s.n = base + (suf.find(q => !G.stations.some(p => p.n === base + q)) || ' ' + s.id);
  G.stations.push(s); stAt.set(t, s); if (m === 'air') block4(t, 5000 + s.id); if (m === 'water') block[t] = 5000 + s.id;
  pay(o, -MODES[m].cost, 'build'); hookUp(s); EV.tiles(m === 'air' ? four(t) : [t]); EV.stations(); return s;
}
// Haltestellen neben einer Straße oder einem Tramgleis bekommen von selbst eine Zufahrt
const access = (m, t) => { const net = NET[m]; if (net[t]) return -1; for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) { const s = step(t, d); if (s >= 0 && net[s] && !river[s] && !rail[s] && Math.abs(nodeH[s] - nodeH[t]) < 1.2) return d; } return -1; };
function hookUp(s) { if (s.m !== 'road' && s.m !== 'tram') return; const d = access(s.m, s.t); if (d >= 0) applyTrack(s.m, {tiles: [s.t, step(s.t, d)], dirs: [d]}, s.o); }
// Abschnitte einer Linie, zwischen denen noch kein Weg liegt
function gaps(l) { if (!NET[l.m]) return []; const r = [], n = l.stops.length; for (let i = 0; i < n; i++) { if (n === 2 && i) break; const a = station(l.stops[i].s), b = station(l.stops[(i + 1) % n].s); if (a && b && a !== b && !route(l.m, a.t, b.t)) r.push([a, b]); } return r; }
let gapC = {};
function gapPlan(l) { const k = l.id + ':' + netVer + ':' + l.stops.map(q => q.s).join(); if (gapC.k === k) return gapC; const P = gaps(l).map(([a, b]) => planTrack(l.m, a.t, b.t, l.o, 1)); return gapC = {k, n: P.length, ok: P.every(Boolean), cost: P.reduce((s, p) => s + (p ? p.cost : 0), 0)}; }
const accepts = (s, c) => { const v = covers(s); return CITY_WANTS.includes(c) && v.c.length > 0 || v.i.some(i => (INDUSTRY[i.k].in || []).includes(c)); };
const offers = s => { const v = covers(s), r = new Set(); if (v.c.length) { r.add('pax'); r.add('post'); } v.i.forEach(i => (INDUSTRY[i.k].out || []).forEach(c => r.add(c))); return [...r]; };
function lineCargo(l) { const st = l.stops.map(q => station(q.s)), r = []; for (const c in CARGO) if (MODELS.some(m => m.m === l.m && (!m.only || m.only.includes(c))) && st.some(a => offers(a).includes(c) && st.some(b => b !== a && accepts(b, c)))) r.push(c); return r; }

// ---------- Routen ----------
function route(m, a, b) { const key = m + a + '-' + b; if (routes.has(key)) return routes.get(key); const r = m === 'air' ? airPath(a, b) : mkPath(m, m === 'water' ? waterTiles(a, b) : netTiles(m, a, b)); routes.set(key, r); return r; }
function netTiles(m, a, b) { const net = NET[m], g = new Map(), par = new Map(), q = new Heap(), done = new Set(), A = stAt.get(a), B = stAt.get(b), goal = new Set(m === 'rail' && B ? parts(B) : [b]);
  for (const t of m === 'rail' && A ? parts(A) : [a]) { g.set(t * 9 + 8, 0); q.push(0, t * 9 + 8); }   // jeder Bahnsteig zählt als Anfang oder Ziel
  while (q.size) { const k = q.pop(); if (done.has(k)) continue; done.add(k); const t = (k / 9) | 0, pd = k % 9; if (goal.has(t)) { const r = []; let c = k; while (c !== undefined) { r.push((c / 9) | 0); c = par.get(c); } return r.reverse(); }
    for (let d = 0; d < 8; d++) { if (!(net[t] >> d & 1)) continue; if (pd < 8 && turn(pd, d) > (m === 'rail' ? 2 : 3)) continue; const s = step(t, d), n = s * 9 + d, c = g.get(k) + DL[d] * (m === 'road' && narrow(t, s) ? 1.55 : 1); if (c < (g.has(n) ? g.get(n) : 1e9)) { g.set(n, c); par.set(n, k); q.push(c + Math.max(0, octile(s, b) - (goal.size > 1 ? MAXPLAT * 1.5 : 0)), n); } } }
  return null; }
function waterTiles(a, b) { gA.fill(1e9); pA.fill(-1); const q = new Heap(); gA[a] = 0; q.push(0, a);
  while (q.size) { const t = q.pop(); if (t === b) { const r = []; for (let c = b; c >= 0; c = pA[c]) r.push(c); return r.reverse(); } for (let d = 0; d < 8; d++) { const s = step(t, d); if (!wet(s)) continue; const g = gA[t] + DL[d]; if (g < gA[s] - 1e-4) { gA[s] = g; pA[s] = t; q.push(g + octile(s, b), s); } } } return null; }
const waterPos = t => river[t] ? [rivX[t], rivY[t], rivZ[t]] : [tx(t) + .5, Math.max(0, rivY[t]), tz(t) + .5];
const netPos = t => [tx(t) + .5, nodeH[t], tz(t) + .5];
function trackY(x, z, y, nx, nz, w) { return Math.max(y, H(x, z), H(x + nx * w, z + nz * w), H(x - nx * w, z - nz * w)) + .035; }
function mkPath(m, tiles) { if (!tiles || tiles.length < 2) return null; const P = tiles.map(m === 'water' ? waterPos : netPos), n = P.length, out = [P[0]], at = [0], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 1; i < n - 1; i++) { const a = mid(P[i - 1], P[i]), b = mid(P[i], P[i + 1]), c = P[i]; for (let s = 0; s < 6; s++) { const f = s / 6, u = 1 - f; if (s === 3) at.push(out.length); out.push([0, 1, 2].map(q => u * u * a[q] + 2 * u * f * c[q] + f * f * b[q])); } }
  if (n > 1) { out.push(mid(P[n - 2], P[n - 1])); at.push(out.length); out.push(P[n - 1]); }
  if (m !== 'water') for (let i = 0; i < out.length; i++) { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; out[i] = [out[i][0], trackY(out[i][0], out[i][2], out[i][1], -(b[2] - a[2]) / l, (b[0] - a[0]) / l, .2), out[i][2]]; }
  return seal(out, tiles, at); }
function seal(p, tiles, at) { const s = new Float32Array(p.length); for (let i = 1; i < p.length; i++) s[i] = s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]); return {p, s, len: s[p.length - 1], tiles, nd: at.map(i => s[i])}; }
function airPath(a, b) { const A = [tx(a) + 1, tz(a) + 1], B = [tx(b) + 1, tz(b) + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), p = [], n = Math.ceil(L * 2), c = Math.min(7, 2 + L * .12), ya = nodeH[a] + .08, yb = nodeH[b] + .08;
  for (let i = 0; i <= n; i++) { const f = i / n, s = f * L, y = mix(ya, yb, f) + c * smooth(.6, Math.min(12, L * .45), s) * smooth(.6, Math.min(12, L * .45), L - s); p.push([mix(A[0], B[0], f), y, mix(A[1], B[1], f)]); } return seal(p, null, []); }
const endpoint = s => s.m === 'water' ? s.dock : s.t;
function at(path, d, o) { const s = path.s; d = clamp(d, 0, path.len); let a = 0, b = s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= d) a = m; else b = m; } const f = (d - s[a]) / (s[b] - s[a] || 1), p = path.p[a], q = path.p[b]; o[0] = mix(p[0], q[0], f); o[1] = mix(p[1], q[1], f); o[2] = mix(p[2], q[2], f); return o; }

// ---------- Linien und Fahrzeuge ----------
const LCOL = ['#d8232a','#1f6fc4','#e59a00','#7a3fa8','#148a5b','#c2407f','#4c5b66','#0c93a8','#8a5a24'];
function addLine(m, stops, o) { const n = G.lines.filter(l => l.o === o).length, l = {id: G.uid++, o, m, stops: stops.map(s => ({s, full: 0})), col: o === AI ? G.co[AI].col : LCOL[n % LCOL.length]}; l.n = (o === AI ? 'NW ' : {rail: 'R ', road: 'B ', tram: 'T ', water: 'S ', air: 'F '}[m]) + (n + 1); G.lines.push(l); return l; }
function setAct() { for (const s of G.stations) s.act = {}; for (const v of G.veh) for (const q of line(v.l).stops) for (const c of v.w) station(q.s).act[c] = 1; }
const capOf = (v, c) => { const m = model(v.md); return v.w.reduce((n, w) => n + (w === c ? Math.round((UNIT[c] || 26) * (m.m === 'rail' ? 1 : m.cap)) : 0), 0); };
const loadOf = v => { let n = 0; for (const c in v.c) n += v.c[c].n; return n; };
function buyVeh(l, md, w) { const m = model(md); pay(l.o, -vehPrice(m, w), 'buy'); const v = {id: G.uid++, l: l.id, o: l.o, md, w: w.slice(), i: 0, st: 'load', at: l.stops[0].s, d: 0, k: 0, sp: 0, c: {}, tm: 0, py: 0, pl: 0, born: G.day, br: 0}; v.nr = G.veh.filter(q => q.l === l.id).length + 1; G.veh.push(v); setAct(); return v; }
function sellVeh(v) { pay(v.o, vehValue(v), 'buy'); G.veh.splice(G.veh.indexOf(v), 1); setAct(); }
function dropLine(l) { G.veh.filter(v => v.l === l.id).forEach(sellVeh); G.lines.splice(G.lines.indexOf(l), 1); }
const trainLen = v => .38 + v.w.length * .32;
function depart(v) { const l = line(v.l), a = station(v.at); let n = (v.i + 1) % l.stops.length; const b = station(l.stops[n].s), p = a && b && route(l.m, endpoint(a), endpoint(b));
  if (!p) { if (v.st !== 'lost' && v.o === ME) EV.news(`${l.n}: Kein Weg von ${a.n} nach ${b.n}.`, 1, a.t); v.st = 'lost'; v.tm = 0; return; }
  if (l.m === 'rail') { const k = ekey(p, 0); if (occ.has(k) && occ.get(k) !== v.id) { v.st = 'hold'; return; } occ.set(k, v.id); }
  v.i = n; v.path = p; v.d = 0; v.k = 0; v.sp = 0; v.st = 'move'; v.from = v.at; v.at = 0; }
const ekey = (p, k) => p.tiles[k] * N + p.tiles[k + 1];
function fixPaths() { for (const v of G.veh) { const l = line(v.l); if (!NET[l.m] || v.st !== 'move') continue; const net = NET[l.m], T = v.path.tiles; let bad = false;
  for (let i = v.k; i + 1 < T.length && !bad; i++) { const a = T[i], b = T[i + 1]; let ok = false; for (let d = 0; d < 8; d++) if (net[a] >> d & 1 && step(a, d) === b) ok = true; bad = !ok; }
  if (bad) { const p = route(l.m, T[v.k], endpoint(station(l.stops[v.i].s))); if (p) { v.path = p; v.d = 0; v.k = 0; } else { v.at = v.from; v.i = (v.i + l.stops.length - 1) % l.stops.length; v.st = 'lost'; v.tm = 0; } } } }
function occupy() { occ.clear(); for (const v of G.veh) if (v.st === 'move' && v.path.tiles && model(v.md).m === 'rail') { const nd = v.path.nd, tail = v.d - trainLen(v); for (let k = v.k; k >= 0 && nd[k + 1] > tail; k--) if (k + 1 < nd.length) occ.set(ekey(v.path, k), v.id); } }
// Ein Spieltag dauert bei normalem Tempo 4 Sekunden, ein Jahr also gut 24 Minuten; dt zählt überall in Sekunden
const DAY = 4;
// Ein Flug dauert bei normalem Tempo 2 bis 3 Minuten: weite Strecken länger, schnelle Flugzeuge kürzer
const flightTime = (m, len) => clamp((130 + len * .25) * Math.pow(420 / m.v, .4), 120, 180);
// Alle anderen brauchen zwischen zwei Städten ebenfalls 2 bis 3 Minuten; kurze Wege gehen schneller
const FIRSTV = {rail: 95, road: 62, tram: 50, water: 42};
function tripTime(m, len) { return m.m === 'air' ? flightTime(m, len) : Math.min(clamp((130 + len * .25) * Math.pow(FIRSTV[m.m] / m.v, .4), 110, 180), len / (m.v / SPEED * .12)); }
// Um so viel länger dauert die Fahrt als bei voller Geschwindigkeit; die Einnahmen je Fahrt steigen entsprechend
const calm = (m, len) => (tripTime(m, len) + 4) / (len / (m.v / SPEED) + 4);
function moveVeh(v, dt) { const m = model(v.md), l = line(v.l), air = m.m === 'air';
  if (v.st === 'load') return loading(v, l, dt);
  if (v.st === 'hold') return depart(v);
  if (v.st === 'lost') { v.tm += dt; if (v.tm > 4) depart(v); return; }
  if (v.br > 0) { v.br -= dt; v.sp = 0; return; }
  const age = (G.day - v.born) / 365; if (!air && Math.random() < dt / DAY * (.0006 + age * age * .000025)) { v.br = 2.5; return; }
  const max = air ? v.path.len / (flightTime(m, v.path.len) - 2) : v.path.len / tripTime(m, v.path.len) * (m.m === 'road' && lane[v.path.tiles[v.k]] ? .8 : 1); v.sp = Math.min(max, v.sp + dt * max * (air ? .25 : .5)); let nd = v.d + v.sp * dt; const p = v.path;
  if (m.m === 'rail') { let k = v.k; while (k + 2 < p.nd.length && nd >= p.nd[k + 1]) { const e = ekey(p, k + 1), w = occ.get(e); if (w !== undefined && w !== v.id) { nd = p.nd[k + 1] - .001; v.sp = 0; break; } occ.set(e, v.id); k++; } v.k = k; }
  else if (p.nd.length) while (v.k + 2 < p.nd.length && nd >= p.nd[v.k + 1]) v.k++;
  v.d = Math.min(nd, p.len);
  if (v.d >= p.len) { const s = station(l.stops[v.i].s), busy = G.veh.reduce((n, q) => n + (q.at === s.id && q.st !== 'move' ? 1 : 0), 0); if (busy < slots(s)) { v.st = 'load'; v.at = s.id; v.tm = 0; unload(v, s); } else v.sp = 0; }
}
function unload(v, s) { let sum = 0; for (const c in v.c) { const q = v.c[c]; if (q.n < 1 || q.s === s.id || !accepts(s, c)) continue; const a = station(q.s) || s, d = Math.hypot(tx(a.t) - tx(s.t), tz(a.t) - tz(s.t)); const loc = s.m === 'tram'; if (d < (loc ? 1.5 : 3)) continue;
    // Flugpreise: höher und mit Grundpreis, weil ein Flugzeug nur wenige Flüge im Jahr schafft
    const air = s.m === 'air', L = loc ? Math.min(d, 10) + 4 : air ? (d + 60) * 1.5 : d, slow = air ? 1 : calm(model(v.md), Math.max(d, 2)), days = (G.day - q.day) * DAY / slow, f = air ? 1.1 : clamp(1.3 - .3 * CARGO[c].s * days / (L / 2.1), .3, 1.25), e = q.n * L * CARGO[c].rate * f * (air ? 1 : slow * 2 / DAY); pay(v.o, e, 0, c); sum += e; deliver(s, c, q.n, v.o); delete v.c[c]; }
  if (sum) { v.py += sum; if (v.o === ME) EV.money(sum, 'inc', s.t); } }
function deliver(s, c, n, o) { const cv = covers(s); if (o === ME) { if (c === 'pax') G.stats.pax += n; else G.stats.cargo += n; }
  const plants = cv.i.filter(i => (INDUSTRY[i.k].in || []).includes(c)); if (plants.length) plants.forEach(i => { i.stock[c] = (i.stock[c] || 0) + n / plants.length; });
  else cv.c.forEach(k => { k.got[c] = (k.got[c] || 0) + n / cv.c.length; });
  if (o === ME) for (const k of G.contracts) if (k.c === c && (k.city !== undefined ? cv.c.some(q => q.id === k.city) : cv.i.some(q => q.id === k.ind))) { k.got += n; if (k.got >= k.n) { pay(ME, k.pay, 'other'); EV.news(`Auftrag erfüllt: ${euro(k.pay)} Prämie für ${CARGO[c].n}.`, 2, s.t); G.contracts.splice(G.contracts.indexOf(k), 1); G.done.contract = 1; break; } } }
function loading(v, l, dt) { const s = station(v.at); v.tm += dt; let full = true; const can = new Set(v.w), rate = dt * 45 * (1 + size(s) * .4) * (l.m === 'water' || l.m === 'air' ? 4 : 1);
  for (const c of can) { const cap = capOf(v, c), have = v.c[c] ? v.c[c].n : 0; if (have >= cap) continue; full = false; s.last[c] = G.day;
    if (v.tm < .8 || !offers(s).includes(c) || !l.stops.some(q => q.s !== s.id && accepts(station(q.s), c))) continue;
    const n = Math.min(cap - have, s.wait[c] || 0, rate); if (n > 0) { s.wait[c] -= n; if (!v.c[c]) v.c[c] = {n: 0, s: s.id, day: G.day}; v.c[c].n += n; v.c[c].day = Math.max(v.c[c].day, G.day - 5 / DAY); } }
  const stop = l.stops[v.i] || l.stops[0]; if (full && v.tm > 1 || v.tm > (stop.full ? 120 : 5)) { if (l.stops.length < 2) return; depart(v); } }

// ---------- Tages-, Monats- und Jahreslauf ----------
function tick(dt) { const d0 = Math.floor(G.day), m0 = dateOf(G.day).getUTCMonth(), y0 = yearNow(); G.day += dt / DAY; occupy(); for (const v of G.veh.slice()) moveVeh(v, dt);
  if (Math.floor(G.day) !== d0) daily(); if (dateOf(G.day).getUTCMonth() !== m0) monthly(); if (yearNow() !== y0) yearly(); }
function supply(src, c, perDay, local) { const st = G.stations.filter(s => s.act[c] && !local === (s.m !== 'tram') && (src.k ? s._i : s._c).includes(src.id)); if (!local || st.length) src.made += perDay; if (!st.length) return; const sum = st.reduce((n, s) => n + (s.rate[c] || .4), 0), top = Math.max(...st.map(s => s.rate[c] || .4));
  for (const s of st) { const n = perDay * top * (s.rate[c] || .4) / sum; s.wait[c] = (s.wait[c] || 0) + n; src.moved += n; } }
function daily() { for (const s of G.stations) { const v = covers(s); s._c = v.c.map(q => q.id); s._i = v.i.map(q => q.id);
    for (const c in s.act) { const w = G.day - (s.last[c] === undefined ? G.day - 15 : s.last[c]), tgt = clamp(.3 + (w < 20 ? .38 : w < 45 ? .24 : w < 90 ? .08 : 0) + size(s) * .06 + ((s.wait[c] || 0) < 250 ? .1 : 0), .1, 1); s.rate[c] = mix(s.rate[c] || .4, tgt, .04); const lim = 500 * size(s) * (.4 + s.rate[c]); if (s.wait[c] > lim) s.wait[c] = mix(s.wait[c], lim, .08); } }
  for (const c of G.cities) { supply(c, 'pax', c.pop * .00135 / 30); supply(c, 'post', c.pop * .0003 / 30); supply(c, 'pax', c.pop * .0011 / 30, 1); }
  for (const i of G.inds) { const d = INDUSTRY[i.k]; if (d.prod) supply(i, d.out[0], i.prod / 30); else if (d.out) { const n = Math.min(14, ...d.in.map(c => i.stock[c] || 0)); if (n > .01) { d.in.forEach(c => { i.stock[c] -= n; }); supply(i, d.out[0], n * d.k); } } else d.in.forEach(c => { i.stock[c] = (i.stock[c] || 0) * .97; }); } }
function monthly() { let nr = [0, 0, 0], nw = [0, 0, 0]; for (let t = 0; t < N; t++) { if (rail[t]) nr[railO[t]]++; if (road[t]) nw[roadO[t]]++; if (tram[t]) nw[tramO[t]]++; }
  for (const o of [ME, AI]) { if (o === AI && !G.rival) continue; const c = G.co[o]; pay(o, -(nr[o] * 130 + nw[o] * 60 + G.stations.reduce((n, s) => n + (s.o === o ? MODES[s.m].cost * .06 * s.lv + (plats(s) - 1) * PLATFORM * .06 : 0), 0)) / 12, 'infra'); pay(o, -c.loan * .04 / 12, 'int'); c.hist.push(Math.round(value(o))); if (c.hist.length > 600) c.hist.shift(); }
  for (const v of G.veh) { const r = model(v.md).run / 12 * (1 + v.w.length * .06); pay(v.o, -r, 'run'); v.py -= r; }
  let grew = false; for (const c of G.cities) { const kinds = CITY_WANTS.filter(k => c.got[k] > 0).length, r = kinds ? .0003 + kinds * .0002 : 0, a = cityR(c); c.pop *= 1 + r; c.srv = kinds; for (const k in c.got) if ((c.got[k] *= .5) < .3) delete c.got[k]; if (cityR(c) - a > .002) grew = true; c.lm = c.made; c.lt = c.moved; c.made = c.moved = 0; }
  for (const i of G.inds) { i.lm = i.made; i.lt = i.moved; const f = i.made ? i.moved / i.made : 0; i.made = i.moved = 0; if (i.prod && Math.random() < .06) { const u = Math.random() < .35 + f * .6, was = i.prod; i.prod = Math.round(clamp(i.prod * (u ? 1.18 : .88), 60, 900)); if (f > 0 && i.prod !== was) EV.news(`${INDUSTRY[i.k].n} ${i.n} ${u ? 'steigert' : 'senkt'} die Förderung auf ${i.prod} im Monat.`, u ? 2 : 0, i.t); } }
  G.contracts = G.contracts.filter(k => { if (k.end > G.day) return true; if (k.got > 0) EV.news(`Auftrag für ${CARGO[k.c].n} ist abgelaufen.`, 1); return false; }); if (G.contracts.length < 4 && Math.random() < .4) newContract();
  if (dateOf(G.day).getUTCMonth() % 6 === 0 && grew) { setUrban(); const ch = growStreets(); quiet = true; ch.push(...outRoads(), ...joinStreets()); quiet = false; if (ch.length) netChanged([...new Set(ch)]); EV.cities(); }
  milestones(); if (G.rival) aiMonth();
  const me = G.co[ME]; if (me.money < 0) { G.debt++; if (G.debt === 1) EV.news('Dein Konto ist im Minus. Nimm Kredit auf oder verkaufe Fahrzeuge.', 1); if (G.debt >= 12) EV.over(); } else G.debt = 0; }
function yearly() { const y = yearNow(); for (const c of G.co) if (c) { c.fin.push(mkFin(y)); if (c.fin.length > 12) c.fin.shift(); } for (const v of G.veh) { v.pl = v.py; v.py = 0; }
  for (const m of MODELS) if (m.y === y) EV.news(`Neu im Handel: ${m.n}, ${m.v} km/h.`, 2);
  for (const v of G.veh) if (Math.floor((G.day - v.born) / 365) >= 24) { if (v.o === AI || G.renew) { const cost = vehPrice(model(v.md), v.w) - vehValue(v); if (G.co[v.o].money > cost) { pay(v.o, -cost, 'buy'); v.born = G.day; } } else if (Math.floor((G.day - v.born) / 365) === 24) EV.news(`${line(v.l).n}: Fahrzeug ${v.nr} ist alt und fällt öfter aus.`, 1); } }
function newContract() { for (let q = 0; q < 20; q++) { const cs = Object.keys(CARGO).filter(c => c !== 'post'), c = cs[Math.random() * cs.length | 0], k = {id: G.uid++, c, got: 0, end: G.day + 730 + Math.random() * 540}; let d;
    if (CITY_WANTS.includes(c)) { const big = G.cities.filter(x => x.pop > 9e4); d = big[Math.random() * big.length | 0]; k.city = d.id; } else { const p = G.inds.filter(i => (INDUSTRY[i.k].in || []).includes(c)); d = p[Math.random() * p.length | 0]; k.ind = d.id; }
    if (G.contracts.some(x => x.c === c)) continue; k.n = (c === 'pax' ? 1000 : 350) + Math.round(Math.random() * 10) * 50; k.pay = Math.round(k.n * CARGO[c].rate * (c === 'pax' ? 85 : 200) / 1000) * 1000; G.contracts.push(k); if (G.day > 1) EV.news(`Neuer Auftrag: ${num(k.n)} ${CARGO[c].n} nach ${d.n}.`, 0); return; } }
const GOALS = [['first', 'Erste Linie in Betrieb', 50000, () => G.veh.some(v => v.o === ME)], ['pax', '25.000 Fahrgäste befördert', 150000, () => G.stats.pax >= 25000], ['contract', 'Ersten Auftrag erfüllt', 0, () => G.done.contract],
  ['chain', 'Autos aus deutschem Stahl geliefert', 300000, () => (G.co[ME].fin.some(f => f.inc.auto > 0))], ['ten', 'Zehn Städte angeschlossen', 400000, () => { const s = new Set(); for (const q of G.stations) if (q.o === ME) (q._c || []).forEach(c => s.add(c)); return s.size >= 10; }],
  ['ns', 'Hamburg und München auf der Schiene verbunden', 600000, () => { const f = n => G.stations.filter(s => s.o === ME && s.m === 'rail' && covers(s).c.some(c => c.n === n)); return f('Hamburg').some(a => f('München').some(b => route('rail', a.t, b.t))); }],
  ['val', '25 Mio. € Unternehmenswert', 0, () => value(ME) >= 25e6]];
function milestones() { G.goal = G.goal || {}; for (const [id, n, p, f] of GOALS) if (!G.goal[id] && f()) { G.goal[id] = Math.floor(G.day) + 1; if (p) pay(ME, p, 'other'); EV.news(`Meilenstein: ${n}${p ? ', ' + euro(p) + ' Prämie' : ''}.`, 2); } }

// ---------- Konkurrenz ----------
function best(m, c) { const y = yearNow(), l = MODELS.filter(q => q.m === m && q.y <= y && (!q.only || q.only.includes(c))); return l[l.length - 1]; }
function spot(x, z, m, o, r) { let b = -1, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (!inside(x + i, z + j)) continue; const t = tileAt(x + i, z + j), d = Math.abs(Math.hypot(i, j) - 1.6) + Math.random() * .5; if (d < bd && !stationCheck(m, t, o) && (free(t) || (m === 'road' || m === 'tram') && road[t])) { bd = d; b = t; } } return b; }
function aiMonth() { const c = G.co[AI]; const mine = G.veh.filter(v => v.o === AI);
  for (const l of G.lines.filter(l => l.o === AI)) { const vs = mine.filter(v => v.l === l.id), p = vs.reduce((n, v) => n + v.pl, 0); if (vs.length && p / vs.length > 40000 && vs.length < 5 && c.money > 600000 && Math.random() < .15) buyVeh(l, vs[0].md, vs[0].w); }
  if (c.money < 450000 || Math.random() > .3) return;
  for (let q = 0; q < 12; q++) { let a, b, g; if (Math.random() < .5) { const x = G.cities.filter(k => k.pop > 15e4); a = x[Math.random() * x.length | 0]; b = x[Math.random() * x.length | 0]; g = 'pax'; } else { const src = G.inds.filter(i => i.prod); a = src[Math.random() * src.length | 0]; g = INDUSTRY[a.k].out[0]; const dst = G.inds.filter(i => (INDUSTRY[i.k].in || []).includes(g)); b = dst[Math.random() * dst.length | 0]; }
    const d = Math.hypot(a.x - b.x, a.z - b.z); if (a === b || d < 18 || d > 62) continue; const m = d < 30 && Math.random() < .4 ? 'road' : 'rail', s1 = spot(a.x, a.z, m, AI, 4), s2 = spot(b.x, b.z, m, AI, 4); if (s1 < 0 || s2 < 0) continue; const p = planTrack(m, s1, s2, AI, 1); if (!p || p.cost > c.money * .65) continue;
    pay(AI, -p.cost, 'build'); applyTrack(m, p, AI); const A = addStation(m, s1, AI), B = addStation(m, s2, AI), l = addLine(m, [A.id, B.id], AI), md = best(m, g), w = m === 'rail' ? Array(Math.min(md.max, 5)).fill(g) : [g]; if (g !== 'pax') l.stops[0].full = 1; for (let i = 0; i < (m === 'road' ? 3 : 1); i++) buyVeh(l, md.id, w); EV.news(`${c.n} eröffnet ${A.n} – ${B.n}.`, 0, s1); return; } }

// ---------- Speichern ----------
const pack = a => { const r = []; for (let t = 0; t < N; t++) if (a[t]) r.push(t, a[t]); return r; }, unpack = (a, r) => { a.fill(0); for (let i = 0; i < r.length; i += 2) a[r[i]] = r[i + 1]; };
function saveObj() { return {...G, veh: G.veh.map(v => ({...v, path: undefined, pt: v.st === 'move' && v.path.tiles ? v.path.tiles[0] : -1})), net: [rail, road, railO, roadO, tram, tramO, lane, village].map(pack)}; }
function loadObj(o) { o = JSON.parse(JSON.stringify(o)); const net = o.net; delete o.net; G = o; if (!G.pv) { G.cities.forEach((c, i) => { c.n = CITIES[i][0]; c.pop = CITIES[i][3]; }); G.pv = 1; } [rail, road, railO, roadO, tram, tramO, lane, village].forEach((a, i) => unpack(a, net[i])); block.fill(0); stAt = new Map(); setUrbanAfter();
  for (const s of G.stations) { for (const t of parts(s)) stAt.set(t, s); if (s.m === 'air') block4(s.t, 5000 + s.id); if (s.m === 'water') block[s.t] = 5000 + s.id; } cutOld(); netVer++; routes.clear();
  for (const v of G.veh) { if (v.st !== 'move') continue; const l = line(v.l), b = station(l.stops[v.i].s), a = station(v.from); v.path = route(l.m, v.pt >= 0 ? v.pt : endpoint(a), endpoint(b)); if (!v.path) { v.st = 'lost'; v.at = v.from; v.tm = 0; v.i = (v.i + l.stops.length - 1) % l.stops.length; } else { v.d = Math.min(v.d, v.path.len); v.k = 0; while (v.k + 2 < v.path.nd.length && v.d >= v.path.nd[v.k + 1]) v.k++; } } }
// Spielstände aus der Zeit der verbundenen Städte: trennen, solange noch kein Straßenverkehr läuft
function cutOld() { if (G.cut) return; if (!G.stations.some(s => s.m === 'road')) { quiet = true; splitRoads(); for (let t = 0; t < N; t++) if (village[t] > 1) villageStreet(t); quiet = false; } G.cut = 1; }
function setUrbanAfter() { for (const i of G.inds) block4(i.t, i.id + 1); setUrban(); }
