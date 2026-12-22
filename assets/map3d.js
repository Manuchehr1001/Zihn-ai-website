// Zihn AI — 3D-макет настоящей местности вокруг здания «Раби» (Истаравшан, W253+6G).
// Земля — спутниковый снимок (Esri World Imagery), здания — объёмные по контурам OpenStreetMap.
// «Раби» (3-й этаж — Zihn AI и Dodoev Academy) подсвечен лаймом. День и ночь — сами, по солнцу над Истаравшаном.
// Если спутник или OSM недоступны — открывается запасной макет (map3d-model.js).
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const LAT = 39.9080625, LNG = 69.0038125; // плюс-код W253+6G
const LIME = 0xc8f53b;
const Z = 18, N = 6; // спутник: зум 18, 6×6 плиток ≈ 700 м
const TILE = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

// ---------- география ----------
const MLAT = 110540, MLNG = 111320 * Math.cos(LAT * Math.PI / 180);
const toXZ = (lat, lng) => [(lng - LNG) * MLNG, -(lat - LAT) * MLAT];
function tileXY(lat, lng, z) { const n = 2 ** z, r = lat * Math.PI / 180; return [(lng + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n]; }

// положение солнца (высота и азимут, в градусах) — упрощённая формула NOAA
export function sunPos(date = new Date(), lat = LAT, lng = LNG) {
  const rad = Math.PI / 180, n = date.getTime() / 864e5 - 10957.5;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 4e-7 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24, ha = ((gmst * 15 + lng) * rad - ra);
  const la = lat * rad, el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { el: el / rad, az: ((az / rad) + 360) % 360 };
}

// ---------- загрузка данных ----------
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
function img(url) { return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = url; }); }
async function satellite() {
  const [xt, yt] = tileXY(LAT, LNG, Z), x0 = Math.floor(xt - N / 2), y0 = Math.floor(yt - N / 2);
  const c = document.createElement('canvas'); c.width = c.height = 256 * N; const g = c.getContext('2d');
  let ok = 0; const jobs = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) jobs.push(timeout(img(TILE(Z, x0 + i, y0 + j)), 12000).then((im) => { g.drawImage(im, i * 256, j * 256); ok++; }).catch(() => {}));
  await Promise.all(jobs);
  if (ok < N * N * 0.6) throw new Error('satellite');
  g.getImageData(0, 0, 1, 1); // проверка, что холст не «испорчен» (CORS)
  const mpt = 40075016.686 * Math.cos(LAT * Math.PI / 180) / 2 ** Z;
  return { canvas: c, size: N * mpt, dx: (x0 + N / 2 - xt) * mpt, dz: (y0 + N / 2 - yt) * mpt };
}
async function osm() {
  const KEY = 'zihn-osm-v1';
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < 7 * 864e5) return c.d; } catch (e) { /* без кэша */ }
  const q = `[out:json][timeout:20];(way["building"](around:380,${LAT},${LNG});relation["building"](around:380,${LAT},${LNG});nwr["amenity"="post_office"](around:500,${LAT},${LNG}););out geom tags;`;
  for (const u of OVERPASS) {
    try {
      const r = await timeout(fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), 15000);
      if (!r.ok) continue; const d = await r.json();
      try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); } catch (e) { /* место закончилось — не страшно */ }
      return d;
    } catch (e) { /* следующее зеркало */ }
  }
  return null;
}

// ---------- текстуры ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function roundRect(g, x, y, w, h, r) { r = Math.min(r, w / 2 - 0.5, h / 2 - 0.5); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
// стена 12 м × 12,8 м: окна 4 в ряд, 4 этажа; второй холст — какие окна горят ночью
function wallTex(base) {
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lit = [];
  const map = canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) { const x = c * 64 + 16, y = f * 64 + 18; g.fillStyle = '#5a6b74'; g.fillRect(x, y, 32, 30); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, 32, 3); lit.push([x, y, rnd() < 0.45]); }
    g.fillStyle = 'rgba(0,0,0,.08)'; for (let f = 0; f < 4; f++) g.fillRect(0, f * 64 + 62, w, 2); });
  const em = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (const [x, y, on] of lit) if (on) { g.fillStyle = Math.random() < 0.6 ? '#ffd98a' : '#cfeee0'; g.fillRect(x, y, 32, 30); } });
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 12, 1 / 12.8); }
  return { map, em };
}
function label(text, logo, { bg = '#c8f53b', fg = '#06210f', h = 110 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `800 ${h * 0.4}px Onest, Arial, sans-serif`;
  const tw = g.measureText(text).width, pad = h * 0.32, lw = logo ? h * 0.78 : 0;
  c.width = Math.ceil(tw + pad * 2 + (logo ? lw + h * 0.16 : 0)); c.height = h + 26;
  const x = c.getContext('2d'); x.fillStyle = bg; roundRect(x, 0, 0, c.width, h, h / 2); x.fill();
  x.beginPath(); x.moveTo(c.width / 2 - 14, h - 1); x.lineTo(c.width / 2 + 14, h - 1); x.lineTo(c.width / 2, h + 24); x.closePath(); x.fill();
  if (logo) x.drawImage(logo, h * 0.11, h * 0.11, lw, lw);
  x.fillStyle = fg; x.font = `800 ${h * 0.4}px Onest, Arial, sans-serif`; x.textBaseline = 'middle'; x.fillText(text, (logo ? lw + h * 0.27 : 0) + pad, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false })); sp.renderOrder = 10;
  sp.userData.aspect = c.width / c.height; return sp;
}

// ---------- здания OSM ----------
function rings(el) {
  if (el.type === 'way' && el.geometry) return [el.geometry];
  if (el.type === 'relation' && el.members) return el.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry);
  return [];
}
const levels = (t) => { const h = parseFloat(t.height); if (h > 2) return h; const l = parseFloat(t['building:levels']); return (l > 0 ? l : 2) * 3.2 + (t.roof === 'flat' ? 0 : 0.6); };
function inside(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > pt[1]) !== (zj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi) c = !c; } return c; }
const centroid = (p) => p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);

export async function mountMap3D(el, opts = {}) {
  const T = opts.texts || {};
  // данные — параллельно; без спутника — запасной макет
  let sat = null, data = null;
  try { [sat, data] = await Promise.all([satellite(), osm()]); } catch (e) { sat = null; }
  if (!sat) { const m = await import('./map3d-model.js'); return m.mountMap3D(el, opts); }
  const logo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = opts.logo || 'assets/cert/zihn-logo.webp'; });

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.domElement.className = 'm3d-cv'; el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
  camera.position.set(150, 190, 260);

  // подставка-макет: плита с лаймовым краем, на ней — спутниковый снимок
  const S = sat.size, half = S / 2;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(S + 8, 10, S + 8), new THREE.MeshStandardMaterial({ color: 0x0b2419, roughness: 0.9 }));
  slab.position.set(sat.dx, -5.05, sat.dz); slab.receiveShadow = true; scene.add(slab);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S + 8.4, 0.1, S + 8.4)), new THREE.LineBasicMaterial({ color: LIME, toneMapped: false }));
  edge.position.set(sat.dx, 0, sat.dz); scene.add(edge);
  const satTex = new THREE.CanvasTexture(sat.canvas); satTex.colorSpace = THREE.SRGBColorSpace; satTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const groundM = new THREE.MeshStandardMaterial({ map: satTex, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(S, S), groundM);
  ground.rotation.x = -Math.PI / 2; ground.position.set(sat.dx, 0, sat.dz); ground.receiveShadow = true; scene.add(ground);

  // здания по OSM
  const wall = wallTex('#e7e1d2'), wallM = new THREE.MeshStandardMaterial({ map: wall.map, emissiveMap: wall.em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0xb9b3a4, roughness: 0.95 });
  const me = [0, 0];
  let rabi = null, post = null;
  const els = (data && data.elements) || [];
  for (const e of els) {
    const t = e.tags || {};
    if (t.amenity === 'post_office') { const g = e.type === 'node' ? [toXZ(e.lat, e.lon)] : rings(e)[0]?.map((p) => toXZ(p.lat, p.lon)); if (g && g.length) post = centroid(g); }
    if (!t.building) continue;
    for (const r of rings(e)) {
      const pts = r.map((p) => toXZ(p.lat, p.lon));
      if (pts.length < 3 || pts.some(([x, z]) => Math.abs(x - sat.dx) > half - 2 || Math.abs(z - sat.dz) > half - 2)) continue;
      const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const isRabi = !rabi && inside(me, pts);
      const h = isRabi ? Math.max(levels(t), 4 * 3.2) : levels(t);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, [roofM, wallM]); m.castShadow = m.receiveShadow = true; scene.add(m);
      if (isRabi) rabi = { pts, h, c: centroid(pts), shape };
    }
  }
  // «Раби» нет в OSM — ближайшее здание в 25 м, иначе — светящаяся колонна в точке
  if (!rabi) {
    let best = null, bd = 25;
    for (const e of els) { if (!(e.tags || {}).building) continue; for (const r of rings(e)) { const pts = r.map((p) => toXZ(p.lat, p.lon)), c = centroid(pts), d = Math.hypot(c[0], c[1]); if (d < bd) { bd = d; best = { pts, c, h: Math.max(levels(e.tags), 4 * 3.2), shape: new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))) }; } } }
    rabi = best;
  }
  const rabiTop = rabi ? rabi.h : 14, rc = rabi ? rabi.c : me;
  if (rabi) {
    // 3-й этаж светится лаймом (6,4–9,6 м), чуть шире стен
    const band = new THREE.ExtrudeGeometry(rabi.shape, { depth: 3.2, bevelEnabled: false }); band.rotateX(-Math.PI / 2);
    const bm = new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.55, toneMapped: false }));
    bm.position.y = 6.4; bm.scale.set(1.015, 1, 1.015); bm.position.x = rc[0] * -0.015; bm.position.z = rc[1] * -0.015; scene.add(bm);
  } else {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 14, 24), new THREE.MeshStandardMaterial({ color: 0xe7e1d2 })); col.position.y = 7; scene.add(col);
  }
  // точка входа — пульсирующее кольцо
  const ring = new THREE.Mesh(new THREE.RingGeometry(5, 6, 64), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(rc[0], 0.3, rc[1]); scene.add(ring);
  // метки
  const pin = label(T.pin || 'Zihn AI · 3-й этаж', logo); const ph = 16; pin.scale.set(ph * pin.userData.aspect, ph, 1); pin.position.set(rc[0], rabiTop + 26, rc[1]); scene.add(pin);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 18, 8), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false })); stem.position.set(rc[0], rabiTop + 9, rc[1]); scene.add(stem);
  if (post) { const pl = label(T.post || 'Почта', null, { bg: '#1d5fb0', fg: '#ffffff', h: 90 }); pl.scale.set(9 * pl.userData.aspect, 9, 1); pl.position.set(post[0], 24, post[1]); scene.add(pl); }

  // свет: солнце движется по настоящему небу Истаравшана
  const hemi = new THREE.HemisphereLight(0xd9f3ff, 0x2a3a2a, 1.4); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd5, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 2000 }); sun.shadow.bias = -0.0005;
  sun.target.position.set(sat.dx, 0, sat.dz); scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x8fb2ff, 0); moon.position.set(-300, 400, -200); scene.add(moon);
  let mode = 'auto'; // auto | day | night
  const applyLight = () => {
    const sp = sunPos(new Date());
    let el2 = sp.el; if (mode === 'day') el2 = 40; if (mode === 'night') el2 = -20;
    const d = THREE.MathUtils.clamp((el2 + 6) / 14, 0, 1); // 0 — ночь, 1 — день
    const az = (mode === 'auto' ? sp.az : 200) * Math.PI / 180, alt = Math.max(8, el2) * Math.PI / 180, R = 900;
    sun.position.set(sat.dx + Math.sin(az) * Math.cos(alt) * R, Math.sin(alt) * R, sat.dz - Math.cos(az) * Math.cos(alt) * R);
    sun.intensity = 3.2 * d; sun.color.setHSL(0.1, 0.6 * (1 - d) + 0.2, 0.75 + 0.15 * d);
    hemi.intensity = 0.35 + 1.15 * d; hemi.color.set(d > 0.5 ? 0xd9f3ff : 0x5a78b0); moon.intensity = 0.9 * (1 - d);
    groundM.color.setRGB(0.25 + 0.75 * d, 0.28 + 0.72 * d, 0.38 + 0.62 * d);
    wallM.emissiveIntensity = 1.4 * (1 - d); roofM.color.set(d > 0.5 ? 0xb9b3a4 : 0x55607a);
    renderer.toneMappingExposure = 0.85 + 0.3 * d;
    el.classList.toggle('night', d < 0.5); el.dataset.daylight = d.toFixed(2);
    if (opts.onLight) opts.onLight(d < 0.5 ? 'night' : 'day', mode);
  };
  applyLight(); const lightT = setInterval(applyLight, 60000);

  // управление
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.target.set(rc[0], 8, rc[1]); ctl.enableDamping = true; ctl.dampingFactor = 0.06; ctl.enablePan = true; ctl.screenSpacePanning = false;
  ctl.minDistance = 60; ctl.maxDistance = half * 1.9; ctl.minPolarAngle = 0.1; ctl.maxPolarAngle = 1.35;
  ctl.autoRotate = true; ctl.autoRotateSpeed = 0.45;
  camera.position.set(rc[0] + 150, 190, rc[1] + 240); ctl.update();
  let idle = 0; ctl.addEventListener('start', () => { ctl.autoRotate = false; idle = 0; el.classList.add('m3d-used'); });
  ctl.addEventListener('end', () => { idle = performance.now(); });
  // не уезжать за край макета
  ctl.addEventListener('change', () => { const lim = half * 0.8; const t = ctl.target; const cx = THREE.MathUtils.clamp(t.x, sat.dx - lim, sat.dx + lim), cz = THREE.MathUtils.clamp(t.z, sat.dz - lim, sat.dz + lim); if (cx !== t.x || cz !== t.z) { camera.position.x += cx - t.x; camera.position.z += cz - t.z; t.x = cx; t.z = cz; } t.y = 8; });
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  if (camera.aspect < 1.2) { camera.position.sub(ctl.target).multiplyScalar(1.15).add(ctl.target); ctl.update(); }
  const home = { p: camera.position.clone(), t: ctl.target.clone() };

  let on = false, raf = 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (idle && now - idle > 7000) { ctl.autoRotate = true; idle = 0; }
    const k = (now % 2400) / 2400; ring.scale.setScalar(1 + k * 2); ring.material.opacity = 1 - k;
    pin.position.y = rabiTop + 26 + Math.sin(now / 600) * 1.5;
    ctl.update(); renderer.render(scene, camera);
  };
  const io = new IntersectionObserver((es) => { const v = es[0].isIntersecting; if (v && !on) { on = true; raf = requestAnimationFrame(tick); } else if (!v && on) { on = false; cancelAnimationFrame(raf); } });
  io.observe(el);
  el.classList.add('m3d-real');

  return {
    real: true,
    zoom(f) { const d = camera.position.clone().sub(ctl.target); const len = THREE.MathUtils.clamp(d.length() * f, ctl.minDistance, ctl.maxDistance); camera.position.copy(ctl.target).add(d.setLength(len)); ctl.autoRotate = false; idle = performance.now(); },
    reset() { camera.position.copy(home.p); ctl.target.copy(home.t); ctl.autoRotate = true; idle = 0; },
    light(m) { mode = m; applyLight(); return mode; },
    get mode() { return mode; },
    dispose() { cancelAnimationFrame(raf); clearInterval(lightT); io.disconnect(); ro.disconnect(); ctl.dispose(); renderer.dispose(); renderer.domElement.remove(); el.classList.remove('m3d-real', 'night'); },
  };
}
