// Spurwerk – 3D-Darstellung mit three.js r128. Alle Modelle entstehen hier aus Grundkörpern.
const T3 = window.THREE;
let R, scene, camera, sun, hemi, terrainMat, treeMat, waterMat, mapCanvas;
const cam = {x: 70, z: 90, d: 150, yaw: 0, pit: 1.0, tx: 70, tz: 90, td: 150, tyaw: 0, tpit: 1.0, follow: 0};
const C = h => new T3.Color(h).convertSRGBToLinear();
const uSnow = {value: 0}, uTime = {value: 0};
const dum = () => new T3.Object3D();

// ---------- Modellbaukasten ----------
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; const m = new T3.Matrix4().makeRotationFromEuler(new T3.Euler(rx, ry, rz)); m.setPosition(x, y, z); g.applyMatrix4(m); g.computeVertexNormals(); const c = C(col), a = g.attributes.position.array; for (let i = 0; i < a.length; i++) this.p.push(a[i]); const b = g.attributes.normal.array; for (let i = 0; i < b.length; i++) this.n.push(b[i]); for (let i = 0; i < a.length / 3; i++) this.c.push(c.r, c.g, c.b); return this; }
  box(w, h, d, x, y, z, col, ry = 0) { return this.add(new T3.BoxGeometry(w, h, d), col, x, y + h / 2, z, 0, ry); }
  cyl(a, b, h, x, y, z, col, s = 10) { return this.add(new T3.CylinderGeometry(a, b, h, s), col, x, y + h / 2, z); }
  tube(r, l, x, y, z, col, s = 10) { return this.add(new T3.CylinderGeometry(r, r, l, s), col, x, y, z, Math.PI / 2); }
  wheel(r, w, x, y, z, col = '#22252a') { return this.add(new T3.CylinderGeometry(r, r, w, 10), col, x, y, z, 0, 0, Math.PI / 2); }
  ball(r, x, y, z, col, s = 8) { return this.add(new T3.SphereGeometry(r, s, s - 2), col, x, y, z); }
  roof(w, h, d, x, y, z, col, ry = 0) { const s = new T3.BufferGeometry(), a = w / 2, b = d / 2; const v = [[-a,0,b],[a,0,b],[0,h,b],[a,0,-b],[-a,0,-b],[0,h,-b]], f = [0,1,2, 3,4,5, 1,3,5, 1,5,2, 4,0,2, 4,2,5]; s.setAttribute('position', new T3.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); return this.add(s, col, x, y, z, 0, ry); }
  geo() { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3)); return g; }
}
const WHITE = '#ffffff', GLASS = '#1d2f40', STEEL = '#8c949c';
let solid;
const inst = (geo, n, mat = solid, sh = true) => { const m = new T3.InstancedMesh(geo, mat, n); m.setColorAt(0, new T3.Color(1, 1, 1)); m.count = 0; m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, rep) => { const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t; };

function initRender(el) {
  R = new T3.WebGLRenderer({canvas: el, antialias: true, powerPreference: 'high-performance'}); R.setPixelRatio(pixel = Math.min(devicePixelRatio || 1, 1.75)); R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; R.shadowMap.type = T3.PCFSoftShadowMap;
  scene = new T3.Scene(); scene.background = C('#a9d3ea'); scene.fog = new T3.Fog(C('#b9dbea'), 100, 400);
  camera = new T3.PerspectiveCamera(38, 1, .3, 900); solid = new T3.MeshLambertMaterial({vertexColors: true});
  hemi = new T3.HemisphereLight(C('#cfe8ff'), C('#7d7356'), .75); scene.add(hemi);
  sun = new T3.DirectionalLight(C('#fff0d2'), 1.75); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  buildTerrain(); buildWater(); buildTrees(); buildStatics(); buildVehicles(); resize(); addEventListener('resize', resize);
}
// Auflösung an die Leistung des Rechners anpassen
const perf = {t: 0, n: 0, r: 0}; let pixel = 1;
function adapt(dt) { if (document.hidden || dt >= .099 && !perf.n) return; perf.t += dt; perf.n++; if (perf.t < 2) return; const f = perf.n / perf.t, top = Math.min(devicePixelRatio || 1, 1.75), was = pixel; if (f < 28 && pixel > .6) pixel = Math.max(.6, pixel * .82); else if (f > 54 && pixel < top && perf.r < 3) { pixel = Math.min(top, pixel * 1.12); perf.r++; } perf.t = perf.n = 0; if (pixel !== was) { R.setPixelRatio(pixel); } }
function detail() { const far = cam.d > 95, mid = cam.d > 55; for (const m of trees) { m.count = Math.ceil(m.userData.n * (far ? .22 : mid ? .5 : cam.d > 30 ? .8 : 1)); m.castShadow = cam.d < 32; } for (const m of HB) m.castShadow = cam.d < 60; }
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

// ---------- Gelände ----------
function buildTerrain() {
  const S = 14, w = W * S, h = D * S, cv = canvas(w, h, () => {}), g2 = cv.getContext('2d'), im = g2.createImageData(w, h), a = im.data;
  const pal = [[126,158,72],[146,171,84],[170,180,96],[201,186,104],[110,146,66],[158,142,92],[134,166,80],[186,190,110]];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / S, z = j / S, k = (Math.min(FD - 1, (z * 2 + .5) | 0)) * FW + Math.min(FW - 1, (x * 2 + .5) | 0), y = H(x, z), l = landF[k], q = (j * w + i) * 4, n = noise(x * 5, z * 5, 60);
    const ang = Math.floor(noise(x * .13, z * .13, 61) * 5) * .5, ca = Math.cos(ang), sa = Math.sin(ang), u = (x * ca - z * sa) * 2.1 + noise(x, z, 62) * .5, v = (x * sa + z * ca) * 3.1, fh = hash(Math.floor(u), Math.floor(v), 63), p = pal[fh * 8 | 0];
    let r = p[0], g = p[1], b = p[2]; if (u - Math.floor(u) < .07 || v - Math.floor(v) < .08) { r *= .8; g *= .86; b *= .8; }
    const f = fbm(x * .16, z * .16, 40) + smooth(.7, 1.6, y) * .2 + (n - .5) * .05, fo = smooth(.555, .585, f); r = mix(r, 58 + n * 22, fo); g = mix(g, 92 + n * 22, fo); b = mix(b, 50 + n * 12, fo);
    const al = smooth(1.9, 2.8, y + n * .4); r = mix(r, 128, al * .7); g = mix(g, 138, al * .7); b = mix(b, 96, al * .7); const ro = smooth(3, 4, y + n * .7); r = mix(r, 142, ro); g = mix(g, 138, ro); b = mix(b, 132, ro); const sn = smooth(4.3, 5, y + n * .8); r = mix(r, 244, sn); g = mix(g, 247, sn); b = mix(b, 250, sn);
    const be = smooth(.85, .5, l); r = mix(r, 226, be); g = mix(g, 209, be); b = mix(b, 160, be);
    if (!homeF[k]) { const m = (r + g + b) / 3; r = mix(m, 214, .62); g = mix(m, 209, .62); b = mix(m, 196, .62); }
    const m = .93 + n * .14; a[q] = r * m; a[q + 1] = g * m; a[q + 2] = b * m; a[q + 3] = 255;
  }
  g2.putImageData(im, 0, 0);
  g2.lineJoin = 'round'; for (const p of [BORDER]) { g2.beginPath(); p.forEach((q, i) => g2[i ? 'lineTo' : 'moveTo'](px(q[0]) * S, pz(q[1]) * S)); g2.closePath(); g2.strokeStyle = 'rgba(255,255,255,.55)'; g2.lineWidth = 3.4; g2.stroke(); g2.strokeStyle = 'rgba(176,40,44,.8)'; g2.lineWidth = 1.5; g2.setLineDash([9, 6]); g2.stroke(); g2.setLineDash([]); }
  mapCanvas = cv;
  const pos = new Float32Array(FW * FD * 3), uv = new Float32Array(FW * FD * 2), ix = new Uint32Array((FW - 1) * (FD - 1) * 6); let o = 0;
  for (let j = 0; j < FD; j++) for (let i = 0; i < FW; i++) { const k = j * FW + i; pos[k * 3] = i / 2; pos[k * 3 + 1] = Hf[k]; pos[k * 3 + 2] = j / 2; uv[k * 2] = i / (FW - 1); uv[k * 2 + 1] = 1 - j / (FD - 1); if (i < FW - 1 && j < FD - 1) { ix[o++] = k; ix[o++] = k + FW; ix[o++] = k + 1; ix[o++] = k + 1; ix[o++] = k + FW; ix[o++] = k + FW + 1; } }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); g.setIndex(new T3.BufferAttribute(ix, 1)); g.computeVertexNormals();
  terrainMat = new T3.MeshPhongMaterial({map: tex(cv), shininess: 3, specular: 0x0a0a0a});
  terrainMat.onBeforeCompile = s => { s.uniforms.uSnow = uSnow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uSnow;
float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
    .replace('#include <map_fragment>', `#include <map_fragment>\nfloat dt=n2(vW.xz*9.)*.6+n2(vW.xz*31.)*.4;diffuseColor.rgb*=.86+.28*dt;float sn=smoothstep(.55,.95,uSnow*(.42+vW.y*.45+n2(vW.xz*.7)*.5+dt*.2));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),sn*.85*step(.03,vW.y));`); };
  const m = new T3.Mesh(g, terrainMat); m.receiveShadow = true; scene.add(m);
}
function buildWater() {
  const S = 128, c = canvas(S, S, (g) => { const im = g.createImageData(S, S), f = (x, y) => { let v = 0; for (const [a, b, p] of [[1,2,0],[3,1,1],[2,-3,2],[5,2,4],[-4,5,1.5],[7,3,.3]]) v += Math.sin((x * a + y * b) / S * 6.2832 + p) / (Math.abs(a) + Math.abs(b)); return v; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = (y * S + x) * 4, dx = f(x + 1, y) - f(x - 1, y), dy = f(x, y + 1) - f(x, y - 1); im.data[q] = 128 + dx * 420; im.data[q + 1] = 128 + dy * 420; im.data[q + 2] = 255; im.data[q + 3] = 255; } g.putImageData(im, 0, 0); });
  const nt = new T3.CanvasTexture(c); nt.wrapS = nt.wrapT = T3.RepeatWrapping; nt.repeat.set(260, 260);
  waterMat = new T3.MeshPhongMaterial({color: C('#2f7fa3'), specular: C('#cfe9f5'), shininess: 70, normalMap: nt, normalScale: new T3.Vector2(.45, .45), transparent: true, opacity: .9});
  const g = new T3.PlaneGeometry(1300, 1300); g.rotateX(-Math.PI / 2); const m = new T3.Mesh(g, waterMat); m.position.set(W / 2, 0, D / 2); m.receiveShadow = true; scene.add(m);
  const deep = new T3.Mesh(new T3.PlaneGeometry(1300, 1300).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({color: C('#1d5a7c')})); deep.position.set(W / 2, -.6, D / 2); scene.add(deep);
  const rt = nt.clone(); rt.needsUpdate = true; rt.repeat.set(1, 1); const rm = waterMat.clone(); rm.normalMap = rt; rm.color = C('#3b8db0'); rm.specular = C('#40606e'); rm.shininess = 30; rm.opacity = .95; rm.polygonOffset = true; rm.polygonOffsetFactor = -1; rm.polygonOffsetUnits = -2; waterMat.userData.r = rt;
  const P = [], U = [], I = [];
  for (const {nav, line} of riverLines) { const hw = nav ? .37 : .22; let b = P.length / 3, s = 0; line.forEach((p, i) => { const a = line[Math.max(0, i - 1)], c = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1, nx = -(c[2] - a[2]) / l * hw, nz = (c[0] - a[0]) / l * hw; if (i) s += Math.hypot(p[0] - a[0], p[2] - a[2]) * .5; P.push(p[0] + nx, p[1], p[2] + nz, p[0] - nx, p[1], p[2] - nz); U.push(0, s, .5, s);
      if (i) { const q = b + i * 2, dry = landF[(Math.min(FD - 1, p[2] * 2 | 0)) * FW + Math.min(FW - 1, p[0] * 2 | 0)] > .3; if (dry) I.push(q - 2, q, q - 1, q - 1, q, q + 1); } }); }
  const rg = new T3.BufferGeometry(); rg.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); rg.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); rg.setIndex(I); rg.computeVertexNormals(); rm.side = T3.DoubleSide; const nn = rg.attributes.normal.array; for (let i = 0; i < nn.length; i += 3) { nn[i] = 0; nn[i + 1] = 1; nn[i + 2] = 0; } scene.add(new T3.Mesh(rg, rm));
  for (const l of lakes) { const q = new T3.CircleGeometry(1, 40); q.rotateX(-Math.PI / 2); const o = new T3.Mesh(q, rm); o.scale.set(l.rx * 1.02, 1, l.rz * 1.02); o.rotation.y = -l.r; o.position.set(l.x, l.y, l.z); scene.add(o); }
}
// Instanzen je Kartenstück, damit three.js Unsichtbares weglässt
const RC = 20;
function chunkInst(geo, mat, items) { const by = new Map(), out = []; for (const q of items) { const k = (q.z / RC | 0) * 100 + (q.x / RC | 0); if (!by.has(k)) by.set(k, []); by.get(k).push(q); }
  for (const [k, l] of by) { const g = new T3.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.boundingSphere = new T3.Sphere(new T3.Vector3((k % 100 + .5) * RC, 1.5, ((k / 100 | 0) + .5) * RC), RC * .78); const m = new T3.InstancedMesh(g, mat, l.length); m.castShadow = m.receiveShadow = true; l.forEach((q, i) => { q.m = m; q.i = i; setInst(q); m.setColorAt(i, C(q.col)); }); m.frustumCulled = true; m.userData.n = l.length; scene.add(m); out.push(m); } return out; }
const io = {o: null};
function setInst(q, gone) { const o = io.o = io.o || dum(); o.position.set(q.x, q.y, q.z); o.rotation.y = q.r; o.scale.set(gone ? 0 : q.s, gone ? 0 : q.sy || q.s, gone ? 0 : q.s); o.updateMatrix(); q.m.setMatrixAt(q.i, o.matrix); }
let trees = [], treeIx = new Map();
function buildTrees() {
  treeMat = new T3.MeshLambertMaterial({vertexColors: true});
  const fir = new Kit().cyl(.012, .016, .06, 0, 0, 0, '#5b4330', 5).add(new T3.ConeGeometry(.1, .18, 6), '#dfe8d8', 0, .14, 0).add(new T3.ConeGeometry(.075, .17, 6), '#ffffff', 0, .23, 0).geo();
  const oak = new Kit().cyl(.013, .018, .08, 0, 0, 0, '#6b4e35', 5).add(new T3.IcosahedronGeometry(.1, 0), '#ffffff', 0, .16, 0).add(new T3.IcosahedronGeometry(.07, 0), '#e6efd8', .06, .13, .03).geo();
  const L = [[], []]; for (let t = 0; t < N; t++) { const f = forest[t], n = f ? (kind[t] === LAND ? 5 : 2) : (kind[t] === LAND && hash(t, 1, 5) < .22 ? 1 : 0); if (kind[t] === SEA || river[t]) continue; for (let i = 0; i < n; i++) { const x = tx(t) + hash(t, i, 1), z = tz(t) + hash(t, i, 2), y = H(x, z); if (y < .07) continue; const k = y > .9 ? (hash(t, i, 3) < .85 ? 0 : 1) : (hash(t, i, 3) < .4 ? 0 : 1); L[k].push({t, x, y: y - .01, z, s: .75 + hash(t, i, 4) * .7, r: hash(t, i, 6) * 6, h: hash(t, i, 9)}); } }
  const pal = [['#2f5a34','#3a6a3c','#28502f'],['#5f8f3d','#74a045','#4d7f38']]; trees = L.flatMap((l, k) => { l.sort((a, b) => a.h - b.h); for (const q of l) { q.col = pal[k][q.h * 97 % 3 | 0]; if (!treeIx.has(q.t)) treeIx.set(q.t, []); treeIx.get(q.t).push(q); } return chunkInst(k ? oak : fir, treeMat, l); });
}
function treesOn(tiles) { for (const t of tiles || treeIx.keys()) { const l = treeIx.get(t); if (!l) continue; const gone = rail[t] || road[t] || block[t] || urban[t] || stAt.has(t); for (const q of l) if (q.gone !== !!gone) { q.gone = !!gone; setInst(q, gone); q.m.instanceMatrix.needsUpdate = true; } } }
// ---------- Städte, Werke, Stationen ----------
let HB = [], HG = [], stGroup, indGroup, markGroup, smokeSrc = [];
function buildStatics() {
  const k1 = new Kit().box(.17, .11, .13, 0, 0, 0, WHITE).roof(.2, .08, .15, 0, .11, 0, '#b4553c').box(.025, .07, .025, .04, .14, .02, '#8a4a3a'); for (const x of [-.05, 0, .05]) k1.box(.022, .035, .134, x, .045, 0, '#3c4b58');
  const k2 = new Kit().box(.19, .24, .17, 0, 0, 0, WHITE).roof(.2, .06, .18, 0, .24, 0, '#7e4a3c'); for (const y of [.04, .11, .18]) for (const x of [-.06, 0, .06]) k2.box(.03, .035, .174, x, y, 0, '#3c4b58');
  const k3 = new Kit().box(.17, .62, .17, 0, 0, 0, WHITE).box(.12, .05, .12, 0, .62, 0, '#6d7780'); for (let y = .04; y < .6; y += .07) k3.box(.176, .04, .176, 0, y, 0, '#35566e');
  const k4 = new Kit().box(.12, .13, .24, 0, 0, .03, WHITE).roof(.14, .1, .25, 0, .13, .03, '#5b6670').box(.09, .28, .09, 0, 0, -.12, WHITE).add(new T3.ConeGeometry(.075, .22, 4), '#3f7f74', 0, .39, -.12, 0, Math.PI / 4);
  HG = [k1, k2, k3, k4].map(k => k.geo()); stGroup = new T3.Group(); indGroup = new T3.Group(); markGroup = new T3.Group(); scene.add(stGroup, indGroup, markGroup);
}
function drawCities() { const L = [[], [], [], []], put = (k, x, z, r, s, sy, col) => L[k].push({x, y: H(x, z) - .015, z, r, s, sy, col}), pal = ['#f3ead9','#ead9bd','#f0e2e0','#dfe5e6','#e8cfa8','#f6f2ea','#d8c6b4'];
  for (let t = 0; t < N; t++) { const u = urban[t]; if (!u || rail[t] || block[t] || stAt.has(t)) continue; const c = G.cities[u - 1], x = tx(t), z = tz(t), r = Math.hypot(x + .5 - c.x, z + .5 - c.z) / cityR(c);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const h = hash(x * 4 + i, z * 4 + j, 70), X = x + .14 + i * .24, Z = z + .14 + j * .24; if (road[t] && (Math.abs(X - x - .5) < .24 || Math.abs(Z - z - .5) < .24)) continue; if (h < .1 + r * .32) continue; const ry = (hash(X * 50, Z * 50) - .5) * .15 + (h > .5 ? Math.PI / 2 : 0), col = pal[h * 97 % 7 | 0], big = c.pop > 45e4;
      if (H(X, Z) < .04) continue; if (big && r < .4 && h > .86) put(2, X, Z, 0, .95, .5 + h * h * (c.n === 'Frankfurt' ? 2.2 : .8), ['#cfd9df','#e6e1d6','#b9cad6'][h * 31 % 3 | 0]); else if (r < .62 && h > .35) put(1, X, Z, ry, .92, .75 + h * .6, col); else put(0, X, Z, ry, .95 + h * .25, 1 + h * .2, col); } }
  for (const c of G.cities) { const a = c.x + .28, b = c.z - .28; put(3, a, b, c.id, 1.15, 1.2, '#efe6d6'); }
  for (const m of HB) { scene.remove(m); m.dispose(); } HB = L.flatMap((l, i) => chunkInst(HG[i], solid, l));
  while (markGroup.children.length) { const m = markGroup.children.pop(); m.geometry.dispose(); }
  const mark = (n, k, dx, dz) => { const c = G.cities.find(q => q.n === n), m = new T3.Mesh(k.geo(), solid); m.position.set(c.x + dx, H(c.x + dx, c.z + dz) - .02, c.z + dz); m.castShadow = true; markGroup.add(m); };
  mark('Berlin', new Kit().cyl(.035, .075, 1.15, 0, 0, 0, '#dcdfe0', 12).ball(.13, 0, 1.2, 0, '#b8c6cf', 12).cyl(.012, .03, .5, 0, 1.3, 0, '#d8433a', 8), .9, -.9);
  const dom = new Kit().box(.2, .3, .55, 0, 0, .1, '#6f6a63').roof(.24, .16, .55, 0, .3, .1, '#4b555c'); for (const x of [-.09, .09]) dom.box(.13, .5, .13, x, 0, -.2, '#6f6a63').add(new T3.ConeGeometry(.085, .42, 8), '#5a5650', x, .71, -.2); mark('Köln', dom, -.85, -.8);
  const fk = new Kit().box(.24, .26, .5, 0, 0, .1, '#b0583f').roof(.28, .16, .5, 0, .26, .1, '#a5452f'); for (const x of [-.09, .09]) fk.box(.11, .55, .11, x, 0, -.18, '#b0583f').ball(.075, x, .58, -.18, '#4f8f82'); mark('München', fk, -.9, .8);
}
function indModel(k) { const m = new Kit().box(1.8, .06, 1.8, 0, -.04, 0, '#a59e90'), brick = '#a2563f', wall = '#d9d2c3', smoke = []; const chimney = (x, z, h, c = '#b56a50') => { m.cyl(.05, .075, h, x, 0, z, c, 10).cyl(.054, .057, .07, x, h * .82, z, '#f1efe8', 10); smoke.push([x, h + .05, z]); };
  if (k === 'zeche') { m.box(.5, .32, .7, -.45, 0, .3, brick).roof(.55, .14, .72, -.45, .32, .3, '#5c4038'); for (const [x, z] of [[.1,-.2],[.4,-.2]]) m.box(.045, 1.0, .045, x, 0, z, '#3f6b5c').add(new T3.BoxGeometry(.045, 1.1, .045), '#3f6b5c', x, .5, z + .28, -.45); for (const x of [.17, .33]) m.wheel(.17, .03, x, 1.02, -.2, '#c8b24a'); m.box(.4, .06, .1, .25, .95, -.2, '#3f6b5c').add(new T3.ConeGeometry(.42, .36, 9), '#2b2d31', .4, .18, .5).add(new T3.ConeGeometry(.28, .24, 8), '#35383d', -.4, .12, -.5); }
  else if (k === 'erzgrube') { m.cyl(.6, .75, .12, .15, 0, .1, '#8d5a3f', 12).cyl(.4, .5, .02, .15, .12, .1, '#6f412c', 12).box(.36, .42, .36, -.55, 0, -.5, '#c5b8a0').roof(.4, .12, .38, -.55, .42, -.5, '#6b5b4d').add(new T3.BoxGeometry(.09, .07, 1), '#d9a52c', -.35, .33, 0, .42).add(new T3.ConeGeometry(.24, .22, 8), '#a4502f', .5, .2, .55); }
  else if (k === 'forst') { m.box(.4, .24, .34, -.5, 0, -.45, '#8d6137').roof(.48, .17, .4, -.5, .24, -.45, '#4b5b3a'); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) m.tube(.075, .8, .1 + i * .155 + r * .078, .08 + r * .13, .35, ['#a97a4b','#96683d','#b58858'][(i + r) % 3], 8); for (let i = 0; i < 5; i++) m.add(new T3.ConeGeometry(.16, .5, 7), '#2f5a34', -.7 + i * .33, .3, .75 - (i % 2) * 1.55); }
  else if (k === 'hof') { for (let i = 0; i < 5; i++) m.box(.9, .03, .13, .32, .02, -.65 + i * .2, i % 2 ? '#e0c152' : '#a8b84c'); m.box(.42, .24, .62, -.5, 0, .3, '#a8412f').roof(.5, .2, .66, -.5, .24, .3, '#5a4a44').box(.16, .15, .01, -.5, 0, .615, '#f2ede2').cyl(.11, .11, .5, -.1, 0, .6, '#c9d0d4', 12).ball(.11, -.1, .5, .6, '#e5e9eb').box(.32, .2, .28, -.5, 0, -.45, '#efe6d2').roof(.36, .15, .32, -.5, .2, -.45, '#b4553c'); }
  else if (k === 'kraftwerk') { for (const x of [-.48, .1]) { m.add(new T3.CylinderGeometry(.22, .33, .9, 16, 1), '#d8d6cf', x, .45, -.4).cyl(.24, .22, .1, x, .9, -.4, '#c5c3bb', 16); smoke.push([x, 1.05, -.4, 1]); } m.box(1.2, .4, .5, -.1, 0, .4, wall).box(1.21, .08, .51, -.1, .22, .4, '#4a6a80'); chimney(.72, .1, 1.3, '#cfc9be'); }
  else if (k === 'stahlwerk') { m.box(.9, .36, .5, -.3, 0, .45, '#7a5548').roof(.9, .14, .5, -.3, .36, .45, '#4e4a4a').cyl(.13, .2, .75, .4, 0, -.2, '#5e4a44', 12).cyl(.2, .13, .12, .4, .75, -.2, '#3b3a3d', 12).add(new T3.BoxGeometry(.08, .06, 1), '#7f8b94', .4, .5, .3, .65); for (const x of [-.6, -.35, -.1]) m.cyl(.09, .09, .55, x, 0, -.35, '#8f7f78', 10).ball(.09, x, .55, -.35, '#a59a94'); chimney(.72, -.6, 1.2); chimney(.74, .5, 1); }
  else if (k === 'autowerk') { for (let i = 0; i < 4; i++) m.box(1.1, .26, .3, -.2, 0, -.55 + i * .32, '#e4e6e6').add(new T3.BoxGeometry(1.1, .02, .3), '#4f7f9f', -.2, .33, -.55 + i * .32, -.42); m.box(.2, .75, .2, .62, 0, -.6, '#2f5f96').box(1.12, .06, 1.3, -.2, .1, -.07, '#2f5f96'); for (let i = 0; i < 9; i++) m.box(.075, .05, .13, .5 + (i % 3) * .14, .02, .1 + (i / 3 | 0) * .22, ['#c93a32','#e9e9ea','#2f7fd1','#e8b400'][i % 4]); }
  else if (k === 'saegewerk') { m.box(.8, .3, .6, -.3, 0, -.3, '#c39a66').roof(.86, .18, .64, -.3, .3, -.3, '#7b3f33'); for (let i = 0; i < 3; i++) m.box(.4, .05 + i * .07, .16, .45, .02, .1 + i * .25, '#dcb27a'); m.tube(.07, .7, -.5, .09, .45, '#96683d').tube(.07, .7, -.33, .09, .45, '#a97a4b'); chimney(.35, -.6, .8); }
  else if (k === 'brauerei') { m.box(.7, .5, .5, -.3, 0, -.3, '#e9d8b0').roof(.78, .24, .54, -.3, .5, -.3, '#9b4634').box(.4, .32, .5, .4, 0, -.3, brick); for (const x of [-.5, -.2, .1]) m.cyl(.12, .12, .4, x, 0, .4, '#c8782f', 14).ball(.12, x, .4, .4, '#dd9a4e', 10); chimney(.6, -.6, .95); }
  else if (k === 'chemie') { for (const [x, z] of [[-.55,.45],[-.1,.5]]) m.cyl(.2, .2, .28, x, 0, z, '#eceeee', 16).cyl(.205, .205, .05, x, .18, z, '#c23f8e', 16); m.ball(.17, .4, .2, .5, '#dfe5e8', 12); for (const [x, h] of [[-.6,.9],[-.35,1.15],[-.1,.7]]) m.cyl(.06, .07, h, x, 0, -.4, '#c9d2d8', 10); m.box(.6, .04, .04, -.35, .5, -.4, '#e8b400').box(.6, .3, .4, .45, 0, -.35, wall); chimney(.75, .1, 1.2, '#c9d2d8'); }
  else { for (const [x, z] of [[-.5,-.5],[0,-.5],[.5,-.5],[-.5,0]]) m.cyl(.21, .21, .3, x, 0, z, '#f0f1f0', 18).cyl(.215, .215, .04, x, .24, z, '#2f5f96', 18); m.box(.3, .22, .3, .4, 0, .15, wall).box(.06, .06, 1, .75, .15, .1, '#b0b8bd').tube(.03, 1, -.2, .08, .5, '#c93a32'); }
  return [m.geo(), smoke]; }
function drawInds() { while (indGroup.children.length) { indGroup.children.pop().geometry.dispose(); } smokeSrc = []; for (const i of G.inds) { const [g, s] = indModel(i.k), m = new T3.Mesh(g, solid), y = Math.max(...four(i.t).map(t => H(tx(t) + .5, tz(t) + .5))), r = (i.id % 4) * Math.PI / 2; m.position.set(i.x, y + .02, i.z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; indGroup.add(m); for (const q of s) smokeSrc.push([i.x + q[0] * Math.cos(r) + q[2] * Math.sin(r), y + q[1], i.z - q[0] * Math.sin(r) + q[2] * Math.cos(r), q[3], i]); } }
function drawStations() { while (stGroup.children.length) stGroup.children.pop().geometry.dispose();
  for (const s of G.stations) { const k = new Kit(), col = G.co[s.o].col; let x = tx(s.t) + .5, z = tz(s.t) + .5, y = nodeH[s.t], ry = 0; const m = s.m === 'rail' ? rail[s.t] : road[s.t]; for (let d = 0; d < 8; d++) if (m >> d & 1) { ry = Math.atan2(DX[d], DZ[d]); break; }
    if (s.m === 'rail') { for (const sx of [-1, 1]) { k.box(.13, .07, .95, sx * .29, 0, 0, '#c9c3b6').box(.02, .072, .95, sx * .235, 0, 0, '#f4f2ea'); for (const q of [-.35, 0, .35]) k.box(.02, .2, .02, sx * .29, .07, q, STEEL); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI, b = (i + 1) / 7 * Math.PI, w = .36, X = (Math.cos(a) + Math.cos(b)) / 2 * w, Y = (Math.sin(a) + Math.sin(b)) / 2 * .2; k.add(new T3.BoxGeometry(.17, .016, .72), i % 2 ? '#bcd6e2' : '#7fa3b8', X, .27 + Y, 0, 0, 0, Math.atan2((Math.sin(b) - Math.sin(a)) * .2, (Math.cos(b) - Math.cos(a)) * w)); }
      k.box(.18, .26, .5, .5, 0, 0, '#c98a62').roof(.22, .1, .54, .5, .26, 0, '#6b3e35').box(.13, .42, .13, .5, 0, -.26, '#c98a62').add(new T3.ConeGeometry(.1, .14, 4), col, .5, .49, -.26, 0, Math.PI / 4); if (s.lv > 1) k.box(.1, .06, .9, -.45, 0, 0, '#c9c3b6').box(.14, .02, .8, -.45, .24, 0, col); if (s.lv > 2) k.box(.3, .16, .3, .52, 0, .4, '#dfe5e6'); }
    else if (s.m === 'road') { k.box(.12, .04, .7, .27, 0, 0, '#d4cfc4').box(.13, .02, .5, .27, .22, 0, col).box(.015, .2, .4, .32, .03, 0, '#a9c6d4').box(.02, .2, .02, .22, .03, -.22, STEEL).box(.02, .2, .02, .22, .03, .22, STEEL).cyl(.008, .008, .3, .2, 0, .34, STEEL).box(.05, .08, .012, .2, .3, .34, '#f2c230'); if (s.lv > 1) k.box(.2, .18, .5, -.32, 0, 0, '#e3ded2').box(.22, .02, .54, -.32, .18, 0, col); }
    else if (s.m === 'water') { const d = s.dock; ry = Math.atan2(tx(d) - tx(s.t), tz(d) - tz(s.t)); k.box(.9, .1, .9, 0, -.02, .05, '#b7b0a2').box(.34, .24, .3, -.24, .08, -.2, '#a2563f').roof(.38, .12, .34, -.24, .32, -.2, '#5c4038').box(.05, .5, .05, .2, .08, .3, '#e8b400').add(new T3.BoxGeometry(.04, .04, .6), '#e8b400', .2, .62, .5, -.25).box(.12, .1, .12, .2, .3, .3, col); for (let i = 0; i < 6; i++) k.box(.1, .08, .18, .02 + (i % 3) * .12, .08 + (i / 3 | 0) * .08, -.25, ['#c93a32','#2f7fd1','#e8b400','#148a5b'][i % 4]); }
    else { x += .5; z += .5; k.box(1.9, .05, 1.9, 0, -.02, 0, '#8d9a78').box(.34, .02, 1.86, -.3, .025, 0, '#4b4f55').box(.6, .02, .5, .1, .026, .2, '#5a5e64'); for (let i = 0; i < 6; i++) k.box(.025, .012, .16, -.3, .04, -.75 + i * .3, WHITE); k.box(.4, .22, .9, .65, .03, .2, '#e8ebec').box(.41, .09, .91, .65, .1, .2, GLASS).box(.44, .02, .96, .65, .25, .2, col).cyl(.05, .07, .55, .65, .03, -.55, '#e8ebec').cyl(.12, .08, .1, .65, .55, -.55, GLASS).cyl(.13, .13, .02, .65, .65, -.55, col); y = Math.max(...four(s.t).map(q => nodeH[q])); }
    const g = new T3.Mesh(k.geo(), solid); g.position.set(x, y + .02, z); g.rotation.y = ry; g.castShadow = g.receiveShadow = true; stGroup.add(g); } }

// ---------- Trassen ----------
const CH = 20, CX = W / CH, dirty = new Set(), chunks = [];
let matRail, matRoad, matTruss;
function initTracks() {
  const rt = canvas(128, 128, (g, w, h) => { for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 60; g.fillStyle = `rgb(${v},${v * .95},${v * .88})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#8f887c'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; for (const c of [36, 92]) { g.fillStyle = '#5e4836'; for (let y = 4; y < h; y += 16) g.fillRect(c - 18, y, 36, 7); for (const s of [-10, 10]) { g.fillStyle = '#4b3a30'; g.fillRect(c + s - 3, 0, 6, h); g.fillStyle = '#dfe5e8'; g.fillRect(c + s - 1, 0, 3, h); } } });
  const st = canvas(64, 128, (g, w, h) => { g.fillStyle = '#54585e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.06)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#e8e6de'; g.fillRect(3, 0, 3, h); g.fillRect(w - 6, 0, 3, h); g.fillRect(w / 2 - 2, 10, 3, 44); g.fillRect(w / 2 - 2, 74, 3, 44); });
  const tr = canvas(128, 64, (g, w, h) => { g.strokeStyle = '#8a3b34'; g.lineWidth = 8; g.strokeRect(0, 4, w, h - 8); g.beginPath(); g.moveTo(0, h - 4); g.lineTo(w / 2, 4); g.lineTo(w, h - 4); g.stroke(); });
  matRail = new T3.MeshLambertMaterial({map: tex(rt, 1), side: T3.DoubleSide}); matRoad = new T3.MeshLambertMaterial({map: tex(st, 1), side: T3.DoubleSide}); matTruss = new T3.MeshLambertMaterial({map: tex(tr, 1), alphaTest: .4, side: T3.DoubleSide, transparent: false});
  for (let i = 0; i < CX * (D / CH); i++) { const c = [matRail, matRoad, matTruss].map(m => { const q = new T3.Mesh(new T3.BufferGeometry(), m); q.receiveShadow = true; q.castShadow = m === matTruss; scene.add(q); return q; }); chunks.push(c); }
}
const buf = () => ({p: [], n: [], u: [], i: []});
const setBuf = (m, b) => { m.geometry.dispose(); const g = new T3.BufferGeometry(); if (b.i.length) { g.setAttribute('position', new T3.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); } m.geometry = g; m.visible = b.i.length > 0; };
function ribbon(pts, hw, lift, vs, out, truss) { let s = 0, base = out.p.length / 3, tb = truss ? truss.p.length / 3 : 0; const n = pts.length;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[2] - pts[i - 1][2]); const y = trackY(p[0], p[2], p[1], nx, nz, hw) - .015 + lift, k = hw + .1;
    out.p.push(p[0] + nx * k, y - .2, p[2] + nz * k, p[0] + nx * hw, y, p[2] + nz * hw, p[0] - nx * hw, y, p[2] - nz * hw, p[0] - nx * k, y - .2, p[2] - nz * k); out.n.push(nx * .6, .8, nz * .6, 0, 1, 0, 0, 1, 0, -nx * .6, .8, -nz * .6); out.u.push(.02, s * vs, 0, s * vs, 1, s * vs, .98, s * vs);
    if (i) for (let q = 0; q < 3; q++) { const e = base + i * 4 + q; out.i.push(e - 4, e, e - 3, e - 3, e, e + 1); }
    if (truss) { for (const q of [hw, -hw]) { truss.p.push(p[0] + nx * q, y - .03, p[2] + nz * q, p[0] + nx * q, y + .24, p[2] + nz * q); truss.n.push(0, 1, 0, 0, 1, 0); truss.u.push(s * 3, 0, s * 3, 1); } if (i) for (const q of [0, 2]) { const e = tb + i * 4 + q; truss.i.push(e - 4, e, e - 3, e - 3, e, e + 1); } } }); }
function tilePts(t, d1, d2) { const c = netPos(t), m = d => { const s = step(t, d); return s < 0 ? c : [c[0] + DX[d] / 2, (c[1] + nodeH[s]) / 2, c[2] + DZ[d] / 2]; }, a = m(d1), r = []; if (d2 === undefined) { for (let i = 0; i <= 3; i++) r.push([0, 1, 2].map(q => mix(c[q], a[q], i / 3))); return r; } const b = m(d2); for (let i = 0; i <= 6; i++) { const f = i / 6, u = 1 - f; r.push([0, 1, 2].map(q => u * u * a[q] + 2 * u * f * c[q] + f * f * b[q])); } return r; }
function drawChunk(i) { const X = i % CX * CH, Z = (i / CX | 0) * CH, B = [buf(), buf(), buf()];
  for (let z = Z; z < Z + CH; z++) for (let x = X; x < X + CH; x++) { const t = z * W + x; [rail, road].forEach((net, k) => { if (!net[t]) return; const ds = []; for (let d = 0; d < 8; d++) if (net[t] >> d & 1) ds.push(d); const used = new Set(); let q = 0; const hw = k ? .12 : .19, tr = river[t] ? B[2] : null;
      for (let a = 0; a < ds.length; a++) for (let b = a + 1; b < ds.length; b++) if (turn(ds[a], ds[b]) >= 2 + (ds.length > 2 && k ? 1 : 0)) { ribbon(tilePts(t, ds[a], ds[b]), hw, q++ * .0025 + (k ? .004 : 0), k ? 2 : 1.6, B[k], tr); used.add(ds[a]).add(ds[b]); }
      for (const d of ds) if (!used.has(d)) ribbon(tilePts(t, d), hw, q++ * .0025, k ? 2 : 1.6, B[k], tr); }); }
  B.forEach((b, k) => setBuf(chunks[i][k], b)); }
function markDirty(tiles) { if (!tiles) for (let i = 0; i < chunks.length; i++) dirty.add(i); else for (const t of tiles) for (let d = -1; d < 8; d++) { const s = d < 0 ? t : step(t, d); if (s >= 0) dirty.add((tz(s) / CH | 0) * CX + (tx(s) / CH | 0)); } }

// ---------- Fahrzeuge ----------
let VM = {}, smokeM, puffs = [];
function buildVehicles() {
  const bogie = (k, l) => { for (const z of [-l, l]) for (const x of [-.042, .042]) k.wheel(.022, .012, x, .022, z).wheel(.022, .012, x, .022, z * .55); return k; };
  const steam = new Kit().box(.1, .02, .36, 0, .045, 0, '#a3282a').tube(.045, .22, 0, .115, .06, '#24272c', 12).tube(.047, .02, 0, .115, .1, '#c9a24a', 12).cyl(.018, .014, .06, 0, .15, .13, '#24272c').ball(.022, 0, .16, .04, '#c9a24a').box(.11, .12, .1, 0, .06, -.09, WHITE).box(.125, .015, .12, 0, .18, -.09, '#2b2e33').box(.112, .04, .04, 0, .12, -.08, GLASS).box(.1, .08, .06, 0, .055, -.17, '#24272c'); for (const z of [-.09, -.02, .05]) for (const x of [-.048, .048]) steam.wheel(.034, .012, x, .034, z, '#a3282a');
  const diesel = bogie(new Kit().box(.11, .02, .36, 0, .04, 0, '#33373c').box(.108, .1, .34, 0, .06, 0, WHITE).box(.112, .035, .08, 0, .11, .12, GLASS).box(.112, .035, .08, 0, .11, -.12, GLASS).box(.11, .022, .345, 0, .066, 0, '#e9e6dc').box(.08, .02, .2, 0, .16, 0, '#4b5157'), .11);
  const elok = bogie(new Kit().box(.11, .02, .36, 0, .04, 0, '#33373c').box(.108, .11, .35, 0, .055, 0, WHITE).box(.1, .04, .356, 0, .115, 0, GLASS).box(.106, .02, .34, 0, .162, 0, '#6d757c').box(.09, .008, .02, 0, .23, .06, '#3b3f44').add(new T3.BoxGeometry(.01, .008, .1), '#3b3f44', 0, .205, .03, -.6), .11);
  const fast = bogie(new Kit().box(.11, .1, .28, 0, .04, -.05, '#f4f5f5').add(new T3.CylinderGeometry(.03, .062, .14, 4, 1), '#f4f5f5', 0, .082, .15, Math.PI / 2, 0, Math.PI / 4).box(.112, .022, .3, 0, .065, -.04, WHITE).box(.112, .03, .22, 0, .1, -.07, GLASS).box(.07, .03, .05, 0, .11, .1, GLASS), .1);
  const coach = bogie(new Kit().box(.106, .1, .3, 0, .045, 0, WHITE).box(.11, .034, .26, 0, .085, 0, GLASS).box(.098, .016, .29, 0, .145, 0, '#767e85'), .1);
  const freight = bogie(new Kit().box(.1, .02, .3, 0, .04, 0, '#33373c').box(.108, .07, .28, 0, .055, 0, '#5a6066').box(.09, .03, .25, 0, .108, 0, WHITE), .1);
  const tank = bogie(new Kit().box(.1, .015, .3, 0, .04, 0, '#33373c').tube(.048, .27, 0, .1, 0, WHITE, 12).box(.03, .02, .03, 0, .145, 0, '#4b5157'), .1);
  const van = bogie(new Kit().box(.1, .02, .3, 0, .04, 0, '#33373c').box(.106, .1, .28, 0, .055, 0, WHITE).box(.11, .08, .07, 0, .06, 0, '#e9e6dc').roof(.112, .025, .285, 0, .155, 0, '#6d757c'), .1);
  const w4 = (k, l) => { for (const z of l) for (const x of [-.04, .04]) k.wheel(.02, .014, x, .02, z); return k; };
  const bus = w4(new Kit().box(.085, .085, .22, 0, .018, 0, WHITE).box(.089, .032, .2, 0, .058, -.004, GLASS).box(.075, .032, .222, 0, .058, 0, GLASS), [-.07, .07]);
  const truck = w4(new Kit().box(.08, .075, .06, 0, .018, .08, WHITE).box(.083, .028, .045, 0, .055, .092, GLASS).box(.08, .015, .16, 0, .025, -.035, '#33373c'), [-.09, -.04, .08]), load = new Kit().box(.085, .075, .15, 0, .04, -.035, WHITE);
  const ship = new Kit().box(.2, .08, .66, 0, -.02, -.03, '#2b3f52').add(new T3.CylinderGeometry(.1, .1, .08, 3), '#2b3f52', 0, .02, .33).box(.21, .02, .68, 0, .055, -.03, '#b03a34').box(.16, .12, .12, 0, .07, -.28, WHITE).box(.165, .035, .09, 0, .14, -.265, GLASS).cyl(.02, .025, .08, 0, .19, -.3, '#e8b400'), hold = new Kit().box(.15, .06, .42, 0, .07, .04, WHITE);
  const plane = new Kit().tube(.055, .5, 0, .12, 0, '#f4f5f5', 12).ball(.055, 0, .12, .25, '#f4f5f5', 10).add(new T3.ConeGeometry(.055, .16, 12), '#f4f5f5', 0, .12, -.33, -Math.PI / 2).box(.74, .014, .12, 0, .105, .02, '#dfe3e6').box(.28, .012, .07, 0, .14, -.34, '#dfe3e6').box(.014, .16, .1, 0, .13, -.35, WHITE).box(.112, .016, .4, 0, .125, 0, GLASS).tube(.026, .11, -.17, .08, .05, WHITE, 10).tube(.026, .11, .17, .08, .05, WHITE, 10);
  for (const [k, m, n] of [['steam', steam, 150], ['diesel', diesel, 150], ['elok', elok, 200], ['fast', fast, 100], ['coach', coach, 900], ['freight', freight, 900], ['tank', tank, 300], ['van', van, 600], ['bus', bus, 300], ['truck', truck, 300], ['load', load, 300], ['ship', ship, 100], ['hold', hold, 100], ['plane', plane, 100]]) VM[k] = inst(m.geo(), n);
  smokeM = new T3.InstancedMesh(new T3.IcosahedronGeometry(.1, 1), new T3.MeshLambertMaterial({color: 0xffffff, transparent: true, opacity: .5, depthWrite: false}), 420); smokeM.frustumCulled = false; smokeM.setColorAt(0, new T3.Color(1, 1, 1)); smokeM.count = 0; scene.add(smokeM);
}
const pA3 = [0, 0, 0], pB3 = [0, 0, 0], vo = {o: null}, colCache = {}, cc = h => colCache[h] || (colCache[h] = C(h));
const carKind = c => c === 'pax' ? 'coach' : c === 'oel' ? 'tank' : ['kohle', 'erz', 'stahl', 'holz', 'korn', 'auto'].includes(c) ? 'freight' : 'van';
function putCar(k, path, d, len, side, col, y = 0) { at(path, d + len / 2, pA3); at(path, d - len / 2, pB3); const dx = pA3[0] - pB3[0], dy = pA3[1] - pB3[1], dz = pA3[2] - pB3[2], l = Math.hypot(dx, dz) || 1e-4, o = vo.o, m = VM[k]; if (m.count >= m.instanceMatrix.count) return; o.position.set((pA3[0] + pB3[0]) / 2 - dz / l * side, (pA3[1] + pB3[1]) / 2 + y, (pA3[2] + pB3[2]) / 2 + dx / l * side); o.rotation.set(-Math.atan2(dy, l), Math.atan2(dx, dz), 0, 'YXZ'); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, cc(col)); }
const vehPos = v => { if (v.st === 'move' && v.path) return at(v.path, v.d, [0, 0, 0]); const s = station(v.at || line(v.l).stops[0].s); const o = s.m === 'air' ? 1 : .5; return [tx(s.t) + o, nodeH[s.t], tz(s.t) + o]; };
function drawVehicles(dt) { vo.o = vo.o || dum(); for (const k in VM) VM[k].count = 0; const near = cam.d < 60;
  for (const v of G.veh) { if (v.st !== 'move') continue; const m = model(v.md), col = v.o === ME ? G.co[ME].col : G.co[AI].col, p = v.path, lc = line(v.l).col;
    if (m.m === 'rail') { const sd = .083; putCar(m.g, p, v.d - .18, .3, sd, col); let q = v.d - .38 - .15; for (const c of v.w) { if (q > .1) putCar(carKind(c), p, q, .26, sd, c === 'pax' ? (m.g === 'fast' ? '#f4f5f5' : lc) : CARGO[c].col); q -= .32; } if (near && (m.g === 'steam' || v.br > 0) && Math.random() < dt * 9) { at(p, v.d - .05, pA3); puff(pA3[0], pA3[1] + .24, pA3[2], .5, v.br > 0 ? '#3a3a3c' : '#eceae6'); } }
    else if (m.m === 'road') { const c = v.w[0], s = .055; if (c === 'pax') putCar('bus', p, v.d, .16, s, lc); else { putCar('truck', p, v.d, .16, s, col); putCar('load', p, v.d, .16, s, CARGO[c].col); } if (near && v.br > 0 && Math.random() < dt * 6) { at(p, v.d, pA3); puff(pA3[0], pA3[1] + .12, pA3[2], .35, '#3a3a3c'); } }
    else if (m.m === 'water') { putCar('ship', p, v.d, .5, .08, col); if (loadOf(v) > 1) putCar('hold', p, v.d, .5, .08, CARGO[v.w[0]].col); } else putCar('plane', p, v.d, .5, 0, lc); }
  for (const v of G.veh) if (v.st !== 'move' && model(v.md).m !== 'rail') { const s = station(v.at); if (!s) continue; const mm = model(v.md), o = vo.o, i = v.id % 3, a = mm.m === 'air' ? [1.1 + i * .16, 1.05 + i * .25] : mm.m === 'water' ? null : [.62, .35 + i * .15], q = a ? [tx(s.t) + a[0], nodeH[s.t] + .05, tz(s.t) + a[1]] : waterPos(s.dock), k = mm.m === 'air' ? 'plane' : mm.m === 'water' ? 'ship' : v.w[0] === 'pax' ? 'bus' : 'truck', m = VM[k]; o.position.set(...q); o.rotation.set(0, mm.m === 'air' ? Math.PI / 2 : 0, 0); o.updateMatrix(); m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count++, cc(line(v.l).col)); }
  for (const k in VM) { VM[k].instanceMatrix.needsUpdate = true; VM[k].instanceColor.needsUpdate = true; } }
function puff(x, y, z, s, col) { if (puffs.length < 420) puffs.push([x, y, z, s, 0, col]); }
function drawSmoke(dt) { if (cam.d < 75) for (const s of smokeSrc) { const act = s[4].lm > 0 || s[4].prod || Object.values(s[4].stock).some(q => q > 1); if (act && Math.abs(s[0] - cam.x) + Math.abs(s[2] - cam.z) < cam.d * 1.3 && Math.random() < dt * 1.6) puff(s[0], s[1], s[2], s[3] ? 1.9 : 1, s[3] ? '#f7f8f8' : '#b9b6b2'); }
  const o = vo.o; let n = 0; puffs = puffs.filter(p => { p[4] += dt * .45; p[1] += dt * .32; p[0] += dt * .13; if (p[4] > 1) return false; o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[0], 0); o.scale.setScalar(p[3] * (.35 + p[4] * 1.6) * Math.min(1, (1 - p[4]) * 2.5)); o.updateMatrix(); smokeM.setMatrixAt(n, o.matrix); smokeM.setColorAt(n++, cc(p[5])); return true; }); o.scale.setScalar(1); smokeM.count = n; smokeM.instanceMatrix.needsUpdate = true; if (smokeM.instanceColor) smokeM.instanceColor.needsUpdate = true; }

// ---------- Kamera, Auswahl, Bild ----------
const ovl = {line: null, ring: null, box: null};
function overlay(key, pts, col, w = .2) { if (ovl[key]) { scene.remove(ovl[key]); ovl[key].geometry.dispose(); ovl[key] = null; } if (!pts || pts.length < 2) return; const b = buf(); ribbon(pts, w, .05, 1, b); const m = new T3.Mesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial({color: C(col), transparent: true, opacity: .62, side: T3.DoubleSide, depthTest: false, fog: false})); setBuf(m, b); m.renderOrder = 5; scene.add(m); ovl[key] = m; }
const ring = (x, z, r, col, key = 'ring') => { const p = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832, X = clamp(x + Math.cos(a) * r, 0, W), Z = clamp(z + Math.sin(a) * r, 0, D); p.push([X, Math.max(0, H(X, Z)), Z]); } overlay(key, p, col, .06 + cam.d * .001); };
const ray = {o: null, d: null};
function pick(cx, cy) { const v = new T3.Vector3(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2, .5).unproject(camera).sub(camera.position).normalize(), o = camera.position; if (v.y > -.01) return null; let s = Math.max(0, (o.y - 7) / -v.y), st = Math.max(.08, cam.d * .004); for (let i = 0; i < 1500; i++) { const x = o.x + v.x * s, y = o.y + v.y * s, z = o.z + v.z * s; if (y <= Math.max(0, H(x, z))) { if (st < .02) return inside(x, z) ? {x, z, t: tileAt(x, z)} : null; s -= st; st /= 5; } else s += st; } return null; }
function moveCam(dt) { const k = 1 - Math.exp(-dt * 9); if (cam.follow) { const v = G.veh.find(q => q.id === cam.follow); if (v) { const p = vehPos(v); cam.tx = p[0]; cam.tz = p[2]; } else cam.follow = 0; }
  cam.tx = clamp(cam.tx, 2, W - 2); cam.tz = clamp(cam.tz, 2, D - 2); cam.td = clamp(cam.td, 4, 210); cam.tpit = clamp(cam.tpit, .35, 1.45); cam.x = mix(cam.x, cam.tx, k); cam.z = mix(cam.z, cam.tz, k); cam.d = mix(cam.d, cam.td, k); cam.yaw = mix(cam.yaw, cam.tyaw, k); cam.pit = mix(cam.pit, cam.tpit, k);
  const y = Math.max(0, H(cam.x, cam.z)), c = Math.cos(cam.pit), X = cam.x + Math.sin(cam.yaw) * c * cam.d, Z = cam.z + Math.cos(cam.yaw) * c * cam.d, Y = Math.max(y + Math.sin(cam.pit) * cam.d, (inside(X, Z) ? H(X, Z) : 0) + .8); camera.position.set(X, Y, Z); camera.lookAt(cam.x, y, cam.z); camera.near = Math.max(.1, cam.d * .02); camera.far = cam.d * 6 + 120; camera.updateProjectionMatrix(); scene.fog.near = cam.d * 1.6 + 15; scene.fog.far = cam.d * 5 + 110;
  const e = clamp(cam.d * .75, 6, 125), s = sun.shadow.camera; sun.target.position.set(cam.x, y, cam.z); sun.position.set(cam.x - e * .9 - 12, y + e * 1.1 + 22, cam.z - e * .55 - 8); if (Math.abs(s.right - e) > e * .05) { s.left = s.bottom = -e; s.right = s.top = e; s.near = 1; s.far = e * 4 + 80; s.updateProjectionMatrix(); } }
let tick2 = false;
function frame(dt) { uTime.value += dt; waterMat.normalMap.offset.set(uTime.value * .012, uTime.value * .008); waterMat.normalScale.setScalar(.4 * clamp(18 / cam.d, .06, 1)); waterMat.userData.r.offset.y = -uTime.value * .05;
  const m = playing ? ((G.day + 59) / 365.25 % 1) : .45, w = smooth(.88, .97, m) + smooth(.17, .08, m); uSnow.value += (Math.min(1, w) - uSnow.value) * Math.min(1, dt * .8); const au = smooth(.7, .8, m) * smooth(.93, .86, m); treeMat.color.setRGB(1 + au * .55 + uSnow.value * .7, 1 + uSnow.value * .75, 1 - au * .25 + uSnow.value * 1.1);
  if (dirty.size) { let n = 0; for (const i of dirty) { drawChunk(i); dirty.delete(i); if (++n > 5) break; } }
  moveCam(dt); detail(); adapt(dt); R.shadowMap.needsUpdate = (tick2 = !tick2); if (G) { drawVehicles(dt); drawSmoke(dt); } R.render(scene, camera); }
