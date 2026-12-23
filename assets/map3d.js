// Zihn AI — 3D-макет квартала вокруг здания «Раби» (Истаравшан, W253+6G), построенный по снимку места:
// главная улица с деревьями, «Раби» (3 этажа, облицовка, синее стекло, буквы на крыше; 3-й этаж — Zihn AI и Dodoev Academy),
// площадь с плиткой и газоном, «Ресторан Истаравшан», стройка напротив, дома к югу.
// Размеры сняты со снимка: 5,4 пикселя = 1 метр. День и ночь — сами, по солнцу над Истаравшаном.
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const LAT = 39.9080625, LNG = 69.0038125, LIME = 0xc8f53b;
const PX = 5.4, CX = 600, CY = 680, IW = 885, IH = 1280;      // снимок: 885×1280 px, центр «Раби» — (600, 680)
const NORTH = -35 * Math.PI / 180;                              // карта на снимке повёрнута: север смотрит вверх-влево
const X = (px) => (px - CX) / PX, Zc = (py) => (py - CY) / PX;  // пиксели снимка → метры макета

// положение солнца (высота и азимут, градусы) — упрощённая формула NOAA
export function sunPos(date = new Date(), lat = LAT, lng = LNG) {
  const rad = Math.PI / 180, n = date.getTime() / 864e5 - 10957.5;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 4e-7 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = ((18.697374558 + 24.06570982441908 * n) % 24 + 24) % 24, ha = (gmst * 15 + lng) * rad - ra;
  const la = lat * rad, el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
  return { el: el / rad, az: ((az / rad) + 360) % 360 };
}

// ---------- план квартала (координаты в пикселях снимка) ----------
const RABI = [[545, 580], [645, 580], [645, 640], [660, 640], [660, 700], [650, 700], [650, 770], [560, 770], [560, 700], [540, 700], [540, 640], [545, 640]];
const BUILDINGS = [
  // [x1, y1, x2, y2, этажей, крыша, стены]
  [662, 600, 720, 700, 14, '#9aa0a6', '#efe6d2', 1],  // высокий жилой дом позади «Раби» (бежевый с жёлтыми полосами)
  [680, 400, 856, 560, 2, '#c9ced3', '#e6e2d8'],   // дом к северо-востоку
  [545, 140, 700, 386, 2, '#a9b6c4', '#ece6d8'],   // «Ресторан Истаравшан»
  [702, 100, 885, 390, 2, '#cfd3d6', '#e4dccb'],
  [480, 0, 600, 55, 2, '#8a5a46', '#e3d3bb'],
  [600, 0, 885, 92, 3, '#bfc4c6', '#dcd3c2'],
  [0, 0, 140, 230, 5, '#6d7276', '#c9c1b2'],       // высокий дом на западе
  [150, 292, 300, 400, 3, '#9a9488', '#b9b1a1'],   // каркас стройки
  [240, 455, 306, 690, 3, '#7d8288', '#d3cab8'],   // дом вдоль улицы на западе
  [20, 440, 110, 560, 1, '#8e6f55', '#d8c7aa'],
  [0, 580, 90, 690, 1, '#7a5a44', '#d6c3a4'],
  [180, 735, 300, 890, 2, '#a7adb2', '#e2d9c6'],   // «Ресторани Тоҷикистон»
  [55, 760, 165, 865, 1, '#9b8f7b', '#dccdb2'],
  [0, 900, 110, 1000, 1, '#9b7b5f', '#d9c9ad'],
  [120, 900, 300, 1010, 2, '#b7bcbf', '#e3dccb'],
  [0, 1040, 150, 1200, 1, '#a08a6c', '#dccdb3'],
  [170, 1040, 300, 1130, 1, '#8f969b', '#ddd4c2'],
  [170, 1150, 300, 1280, 2, '#a7a08f', '#e0d6c3'],
  [525, 900, 596, 1280, 2, '#d7d3c8', '#ebe5d6'],  // длинные дома к югу
  [600, 905, 690, 1280, 2, '#c9b48f', '#e6dcc7'],
  [690, 905, 885, 1000, 2, '#9aa1a6', '#e0d9c9'],
  [700, 1010, 885, 1120, 1, '#c8bfae', '#e4dccc'],
  [700, 1130, 885, 1280, 1, '#bdb29b', '#e2d8c4'],
  [715, 700, 885, 800, 1, '#b9b2a4', '#ddd5c5'],   // ступенчатая постройка к востоку
];
const TREES = [];
for (let y = 20; y < IH; y += 46) { if (y > 380 && y < 440) continue; TREES.push([304, y + (y % 3) * 4, 0.9 + (y % 5) * 0.06]); }
for (let y = 10; y < IH; y += 52) { if (y > 380 && y < 440) continue; TREES.push([450, y + 12, 0.95 + (y % 4) * 0.07]); }
[[505, 520], [560, 535], [612, 528], [648, 548], [470, 300], [420, 330], [436, 285], [478, 170], [500, 195], [800, 590], [150, 650], [70, 720], [130, 960]].forEach(([x, y]) => TREES.push([x, y, 1.25]));

// ---------- текстуры ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function roundRect(g, x, y, w, h, r) { r = Math.min(r, w / 2 - 0.5, h / 2 - 0.5); g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// земля по снимку: улица, тротуары, площадь, газон, проезд, стройплощадки, дворы
function groundTex() {
  const S = 1.4;
  return canvasTex(Math.round(IW * S), Math.round(IH * S), (g) => {
    g.scale(S, S);
    g.fillStyle = '#cbbd9d'; g.fillRect(0, 0, IW, IH);                                   // пыльная земля
    const sand = (x, y, w, h) => { g.fillStyle = '#d9caa5'; g.fillRect(x, y, w, h); for (let i = 0; i < w * h / 260; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(120,100,70,.25)' : 'rgba(255,255,255,.25)'; g.fillRect(x + rnd() * w, y + rnd() * h, 2 + rnd() * 5, 2 + rnd() * 4); } };
    sand(140, 0, 170, 440); sand(110, 440, 130, 290); sand(705, 560, 180, 140);
    g.fillStyle = '#b9b0a0'; g.fillRect(0, 700, 310, 30); g.fillRect(0, 880, 310, 20);   // дворы и проходы
    g.fillStyle = '#c4bba8'; g.fillRect(432, 392, 453, 36);                             // проезд на восток
    g.fillStyle = '#b8b3a8'; g.fillRect(292, 0, 28, IH); g.fillRect(432, 0, 30, IH);      // тротуары
    g.fillStyle = '#c9c2b3'; g.fillRect(462, 430, 80, 380);                              // площадка перед «Раби»
    // плитка площади
    for (let y = 438; y < 525; y += 8) for (let x = 432; x < 530; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#d8d1c3' : '#bfb6a5'; g.fillRect(x, y, 8, 8); }
    g.fillStyle = '#6f9a4f'; g.fillRect(530, 432, 95, 68);                               // газон
    g.fillStyle = '#5c8a42'; for (let i = 0; i < 60; i++) g.fillRect(530 + rnd() * 90, 432 + rnd() * 64, 3, 3);
    // главная улица
    g.fillStyle = '#5a5f63'; g.fillRect(320, 0, 112, IH);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 400; i++) g.fillRect(320 + rnd() * 112, rnd() * IH, 2, 2);
    g.strokeStyle = '#e9e6dc'; g.lineWidth = 2; g.setLineDash([18, 16]); g.beginPath(); g.moveTo(376, 0); g.lineTo(376, IH); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e9e6dc'; for (let i = 0; i < 7; i++) g.fillRect(324 + i * 15, 408, 8, 30);                 // «зебра»
    g.fillStyle = '#d6cfc1'; g.fillRect(565, 770, 82, 32);                               // ступени у входа
  });
}
// стена: окна 4×4 на плитке 12 м × 13,2 м; второй холст — горящие ночью окна
function wallTex(base, glass = '#5d6e78', stripes = 0) {
  const lit = [];
  const map = canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (stripes) { g.fillStyle = '#e8b93c'; g.fillRect(0, 0, 10, h); g.fillRect(128, 0, 10, h); }
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) { const x = c * 64 + 14, y = f * 64 + 16; g.fillStyle = glass; g.fillRect(x, y, 36, 32); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, 36, 3); lit.push([x, y, rnd() < 0.5]); }
    g.fillStyle = 'rgba(0,0,0,.1)'; for (let f = 0; f < 4; f++) g.fillRect(0, f * 64 + 62, w, 2); });
  const em = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (const [x, y, on] of lit) if (on) { g.fillStyle = rnd() < 0.6 ? '#ffd98a' : '#cfeee0'; g.fillRect(x, y, 36, 32); } });
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 12, 1 / 13.2); }
  return { map, em };
}
function sign(text, { w = 512, h = 128, bg = '#06210f', fg = '#c8f53b', logo = null, font = 'bold 64px Onest, Arial, sans-serif', border = '#c8f53b' } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; roundRect(g, 0, 0, w, h, 18); g.fill();
    if (border) { g.strokeStyle = border; g.lineWidth = 6; roundRect(g, 3, 3, w - 6, h - 6, 16); g.stroke(); }
    let x = w / 2; if (logo) { const s = h * 0.72; g.drawImage(logo, 18, (h - s) / 2, s, s); x = (w + s + 18) / 2; }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, h / 2 + 3);
  });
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

// здание по контуру (пиксели снимка) → объёмное, с окнами на стенах
function extrude(poly, h, roofM, wallM) {
  const shape = new THREE.Shape(poly.map(([px, py]) => new THREE.Vector2(X(px), -Zc(py))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, [roofM, wallM]); m.castShadow = m.receiveShadow = true; return { m, shape };
}
const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

export async function mountMap3D(el, opts = {}) {
  const T = opts.texts || {};
  const logo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = opts.logo || 'assets/cert/zihn-logo.webp'; });
  seed = 5;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.domElement.className = 'm3d-cv'; el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 2000);

  // подставка-макет и земля
  const W = IW / PX, H = IH / PX, cx = X(IW / 2), cz = Zc(IH / 2);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 4, 6, H + 4), new THREE.MeshStandardMaterial({ color: 0x0b2419, roughness: 0.9 }));
  slab.position.set(cx, -3.02, cz); slab.receiveShadow = true; scene.add(slab);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W + 4.2, 0.1, H + 4.2)), new THREE.LineBasicMaterial({ color: LIME, toneMapped: false }));
  edge.position.set(cx, 0, cz); scene.add(edge);
  const gt = groundTex(); gt.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const groundM = new THREE.MeshStandardMaterial({ map: gt, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), groundM); ground.rotation.x = -Math.PI / 2; ground.position.set(cx, 0, cz); ground.receiveShadow = true; scene.add(ground);

  // здания
  const walls = [];
  for (const [x1, y1, x2, y2, fl, roof, wall, stripes] of BUILDINGS) {
    const w = wallTex(wall, '#5d6e78', stripes), wm = new THREE.MeshStandardMaterial({ map: w.map, emissiveMap: w.em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85 });
    walls.push(wm);
    const { m } = extrude(rect(x1, y1, x2, y2), fl * 3.3, new THREE.MeshStandardMaterial({ color: roof, roughness: 0.95 }), wm); scene.add(m);
  }
  // ===== «Раби» по фото: 3 этажа, светлая каменная облицовка, бронзовые рамы, синее зеркальное стекло,
  // центральный блок над входом с тёмным стеклянным «треугольником», синие буквы «РАБИ» на крыше,
  // вывески Dodoev Academy, «Толори мебел», «Эрмитаж», вход со ступенями, флагами и ёлками =====
  const FLH = 3.8, RH = 3 * FLH + 0.9;
  const facade = (() => {
    const W = 512, Hh = 512, mx = W / 8, my = Hh / RH, lit = [];
    const map = canvasTex(W, Hh, (g) => {
      g.fillStyle = '#c4c1ba'; g.fillRect(0, 0, W, Hh);
      g.strokeStyle = 'rgba(60,55,50,.16)'; g.lineWidth = 1;                                  // швы облицовки
      for (let x = 0; x < W; x += 1.15 * mx) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); }
      for (let y = 0; y < Hh; y += 0.8 * my) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      const Y = (m) => Hh - m * my;                                                             // метры от земли → пиксели
      for (let f = 0; f < 3; f++) {
        const b0 = f * FLH + (f ? 0.9 : 0.25), b1 = f * FLH + 3.35, x0 = 0.75 * mx, x1 = 7.25 * mx;
        g.fillStyle = '#6a5447'; g.fillRect(x0 - 0.16 * mx, Y(b1 + 0.18), x1 - x0 + 0.32 * mx, (b1 - b0 + 0.36) * my);   // бронзовая рама
        const gr = g.createLinearGradient(0, Y(b1), 0, Y(b0)); gr.addColorStop(0, '#a9d2f7'); gr.addColorStop(.4, '#4f8fd0'); gr.addColorStop(1, '#22528c');
        g.fillStyle = gr; g.fillRect(x0, Y(b1), x1 - x0, (b1 - b0) * my);
        g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x0, Y(b1)); g.lineTo(x0 + 1.6 * mx, Y(b1)); g.lineTo(x0 + 0.4 * mx, Y(b0)); g.lineTo(x0, Y(b0)); g.fill();  // отражение неба
        g.fillStyle = '#2b2a28'; for (let x = x0; x <= x1 + 1; x += 1.625 * mx) g.fillRect(x - 2, Y(b1), 4, (b1 - b0) * my);   // импосты
        g.fillRect(x0, Y(b0 + (b1 - b0) * 0.62), x1 - x0, 3);
        lit.push([x0, Y(b1), x1 - x0, (b1 - b0) * my]);
      }
      g.fillStyle = '#6b5546'; g.fillRect(0, 0, W, 0.9 * my);                                 // бронзовый парапет
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0.9 * my - 3, W, 3);
    });
    const em = canvasTex(W, Hh, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); for (const [x, y, w, h] of lit) { const r = g.createLinearGradient(0, y, 0, y + h); r.addColorStop(0, '#ffe2a8'); r.addColorStop(1, '#b98a45'); g.fillStyle = r; g.fillRect(x, y, w, h); } });
    for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 8, -1 / RH); t.offset.set(0, 1 / RH); }
    return { map, em };
  })();
  const rwm = new THREE.MeshStandardMaterial({ map: facade.map, emissiveMap: facade.em, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.38, metalness: 0.04 }); walls.push(rwm);
  const rabi = extrude(RABI, RH, new THREE.MeshStandardMaterial({ color: 0x8d9196, roughness: 0.9 }), rwm); scene.add(rabi.m);
  const rc = [X(600), Zc(675)];
  const ring2 = (sc, y, h, mat) => { if (!Array.isArray(mat)) mat = [mat, mat]; const gg = new THREE.ExtrudeGeometry(rabi.shape, { depth: h, bevelEnabled: false }); gg.rotateX(-Math.PI / 2); const m = new THREE.Mesh(gg, mat); m.scale.set(sc, 1, sc); m.position.set(-rc[0] * (sc - 1), y, -rc[1] * (sc - 1)); m.castShadow = true; scene.add(m); return m; };
  const stoneM = new THREE.MeshStandardMaterial({ color: 0xb9b6af, roughness: 0.8 }), bronzeM = new THREE.MeshStandardMaterial({ color: 0x5e4a3e, roughness: 0.55, metalness: 0.3 });
  ring2(1.018, FLH - 0.2, 0.45, stoneM); ring2(1.018, 2 * FLH - 0.2, 0.45, stoneM);        // карнизы между этажами
  ring2(1.022, RH - 0.9, 0.98, [new THREE.MeshStandardMaterial({ color: 0x9da2a6, roughness: 0.9 }), bronzeM]);                                                     // бронзовый парапет
  const band = ring2(1.024, 2 * FLH + 0.05, 0.12, new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }));   // тонкая лаймовая линия — наш 3-й этаж
  // центральный блок над входом (запад, к улице)
  const bx0 = X(540), bz = Zc(670), bw = Zc(700) - Zc(640);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(4.2, RH + 2.6, bw + 1.2), [stoneM, stoneM, bronzeM, stoneM, stoneM, stoneM]);
  tower.position.set(bx0 + 1.2, (RH + 2.6) / 2, bz); tower.castShadow = true; scene.add(tower);
  const glassDark = new THREE.MeshStandardMaterial({ color: 0x1d2e3d, roughness: 0.12, metalness: 0.55, emissive: 0x0a1420, emissiveIntensity: 0.3 });
  const tri = new THREE.Shape([new THREE.Vector2(-bw / 2 - 0.4, 0), new THREE.Vector2(bw / 2 + 0.4, 0), new THREE.Vector2(0, -5.2)]);
  const triG = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false }); const triM = new THREE.Mesh(triG, glassDark);
  triM.rotation.y = -Math.PI / 2; triM.position.set(bx0 - 0.95, RH + 1.4, bz); scene.add(triM);        // тёмный стеклянный «треугольник»
  const glassBlue = new THREE.MeshStandardMaterial({ color: 0x3d7cc0, roughness: 0.15, metalness: 0.1, emissive: 0xffd9a0, emissiveIntensity: 0 }); walls.push({ set emissiveIntensity(v) { glassBlue.emissiveIntensity = v * 0.45; } });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, RH - 4.5, bw * 0.62), glassBlue); strip.position.set(bx0 - 0.97, (RH - 4.5) / 2 + 0.3, bz); scene.add(strip);   // стеклянный витраж входа
  // вход: стеклянный козырёк и ступени
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, bw * 0.75), new THREE.MeshStandardMaterial({ color: 0xcfe3ee, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.75 }));
  canopy.position.set(bx0 - 2.4, 3.3, bz); canopy.castShadow = true; scene.add(canopy);
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18 * (4 - i), bw * 0.8), stoneM); st.position.set(bx0 - 3.6 + i * 1.05 - 0.6, 0.09 * (4 - i), bz); st.receiveShadow = true; scene.add(st); }
  // буквы «РАБИ» на крыше (синие, к улице)
  const letters = (text, w, h, color, font, bg) => canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 6, w, 6); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(10,20,50,.55)'; g.strokeText(text, w / 2, h / 2 + 4); g.fillStyle = color; g.fillText(text, w / 2, h / 2); });
  const signM = (tex, w, h, x, y, z, glow) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide })); m.rotation.y = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
  signM(letters((T.rabi || 'РАБИ').replace(/[«»"]/g, ''), 1024, 256, '#2848b8', '900 200px Onest, Arial, sans-serif'), 11, 2.75, bx0 + 0.6, RH + 4.1, bz);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 8), bronzeM); leg.position.set(bx0 + 0.8, RH + 3.2, bz); scene.add(leg);
  // вывески на фасаде к улице
  const fx = X(560) - 0.12, fx2 = X(545) - 0.12;
  signM(sign('DODOEV ACADEMY', { w: 640, h: 150, bg: '#ffffff', fg: '#1f3466', border: '#1f3466', font: '800 64px Onest, Arial, sans-serif' }), 6.4, 1.5, fx, 2 * FLH + 2.3, Zc(718));
  signM(sign('Zihn AI', { logo, w: 512, h: 140 }), 4.6, 1.25, fx, 2 * FLH + 2.3, Zc(752));
  signM(letters('ТОЛОРИ МЕБЕЛ', 1024, 140, '#2347b8', '800 100px Georgia, serif', '#c9c6bf'), 11, 1.3, fx - 0.05, 2 * FLH - 0.6, Zc(735));
  signM(letters('ЭРМИТАЖ', 1024, 140, '#2347b8', '800 110px Georgia, serif', '#c9c6bf'), 11, 1.3, fx - 0.05, FLH - 0.6, Zc(735));
  
  // флаги и ёлки у входа
  const flagT = canvasTex(96, 64, (g) => { g.fillStyle = '#cc1f2e'; g.fillRect(0, 0, 96, 18); g.fillStyle = '#ffffff'; g.fillRect(0, 18, 96, 28); g.fillStyle = '#1e8a3c'; g.fillRect(0, 46, 96, 18); g.fillStyle = '#e8b72a'; g.beginPath(); g.arc(48, 30, 6, Math.PI, 0); g.fill(); });
  const flagM = new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.8 }), poleM2 = new THREE.MeshStandardMaterial({ color: 0xdedede, metalness: 0.6, roughness: 0.3 });
  const flags = [];
  for (const dz of [-9, -6.5, -4, 4, 6.5, 9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6), poleM2); p.position.set(bx0 - 3.2, 1.8, bz + dz); p.rotation.z = -0.25; scene.add(p);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8, 6, 1), flagM); fl.position.set(bx0 - 3.85, 3.1, bz + dz); fl.rotation.y = Math.PI / 2; scene.add(fl); flags.push(fl); }
  const firM = new THREE.MeshStandardMaterial({ color: 0x2f5a3f, roughness: 0.9, flatShading: true });
  for (const [ddx, dz, k] of [[-5.2, -13, 1.15], [-5.6, 12.5, 1.25], [-4.6, 19, 0.9], [-4.8, -19, 0.95]]) { const t = new THREE.Group();
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.9 - i * 0.5) * k, 2.6 * k, 8), firM); c.position.y = (1.6 + i * 1.3) * k; c.castShadow = true; t.add(c); }
    t.position.set(bx0 + ddx + 2, 0, bz + dz); scene.add(t); }
  const roofBox = (x, z, w, d, h, c = 0x9aa1a6) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c })); b.position.set(x, RH + h / 2, z); b.castShadow = true; scene.add(b); };
  roofBox(X(610), Zc(610), 5, 3.5, 1.6); roofBox(X(625), Zc(740), 2.6, 2.6, 1.2);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 64), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, toneMapped: false, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(bx0 - 5, 0.25, bz); scene.add(ring);
  void band;

  // деревья
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5a4632 }), leafM = [0x3f7a3a, 0x4d8c43, 0x356b33].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
  for (const [px, py, s] of TREES) {
    const t = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 3.2 * s, 6), trunkM); tr.position.y = 1.6 * s; tr.castShadow = true; t.add(tr);
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4 * s, 1), leafM[(px + py) % 3]); lf.position.y = 4.6 * s; lf.scale.y = 0.85; lf.castShadow = true; t.add(lf);
    t.position.set(X(px), 0, Zc(py)); scene.add(t);
  }
  // фонари вдоль улицы — горят ночью
  const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,236,180,1)'); r.addColorStop(1, 'rgba(255,236,180,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const lampM = new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), poleM = new THREE.MeshStandardMaterial({ color: 0x3a4540 });
  for (let py = 40; py < IH; py += 120) for (const px of [318, 434]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7, 6), poleM); p.position.set(X(px), 3.5, Zc(py)); scene.add(p); const s = new THREE.Sprite(lampM); s.scale.set(6, 6, 1); s.position.set(X(px), 7.1, Zc(py)); scene.add(s); }

  // машины: едут по улице и стоят у тротуаров
  const carCols = [0xffffff, 0xe9edf0, 0x1f2a30, 0xc8102e, 0x9aa3a8, 0xf2c14e, 0x2d6cdf];
  const car = (col) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 4.3), new THREE.MeshStandardMaterial({ color: col, metalness: 0.45, roughness: 0.35 })); b.position.y = 0.8; b.castShadow = true; g.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 2.3), new THREE.MeshStandardMaterial({ color: 0x0d1a16, metalness: 0.6, roughness: 0.2 })); c.position.set(0, 1.72, -0.15); g.add(c);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff6d0, toneMapped: false })); hl.position.set(0, 0.95, 2.16); g.add(hl); return g; };
  const moving = [], zMin = Zc(0) + 3, zMax = Zc(IH) - 3;
  for (let i = 0; i < 8; i++) { const g = car(carCols[i % carCols.length]), dir = i % 2 ? 1 : -1; g.position.set(X(dir > 0 ? 362 : 392), 0.05, zMin + ((i * 53) % (zMax - zMin))); g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g); moving.push({ g, dir, v: 7 + (i % 3) * 2.5 }); }
  for (let py = 60; py < IH; py += 70) { if (rnd() < 0.45) continue; const g = car(carCols[(py / 70 | 0) % carCols.length]); g.position.set(X(rnd() < 0.5 ? 328 : 424), 0.05, Zc(py)); g.rotation.y = rnd() < 0.5 ? 0 : Math.PI; scene.add(g); }

  // метка
  const pin = label(T.pin || 'Zihn AI · 3-й этаж', logo); const ph = 7.5; pin.scale.set(ph * pin.userData.aspect, ph, 1); scene.add(pin);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7, 8), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false })); stem.position.set(rc[0], RH + 3.8, rc[1]); scene.add(stem);

  // свет: солнце по настоящему небу (с учётом поворота карты), ночью — луна, окна и фонари
  const hemi = new THREE.HemisphereLight(0xd9f3ff, 0x3a3a2a, 1.4); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffefd5, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 10, far: 900 }); sun.shadow.bias = -0.0004;
  sun.target.position.set(cx, 0, cz); scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x8fb2ff, 0); moon.position.set(-200, 300, -150); scene.add(moon);
  let mode = 'auto';
  const applyLight = () => {
    const sp = sunPos(new Date()); let elv = sp.el, az = sp.az;
    if (mode === 'day') { elv = 42; az = 160; } if (mode === 'night') elv = -20;
    const d = THREE.MathUtils.clamp((elv + 6) / 14, 0, 1);
    const a = az * Math.PI / 180 + NORTH, alt = Math.max(10, elv) * Math.PI / 180, R = 500;
    sun.position.set(cx + Math.sin(a) * Math.cos(alt) * R, Math.sin(alt) * R, cz - Math.cos(a) * Math.cos(alt) * R);
    sun.intensity = 3.2 * d; hemi.intensity = 0.3 + 1.2 * d; hemi.color.set(d > 0.5 ? 0xd9f3ff : 0x5a78b0); moon.intensity = 0.8 * (1 - d);
    groundM.color.setRGB(0.25 + 0.75 * d, 0.28 + 0.72 * d, 0.4 + 0.6 * d);
    for (const w of walls) w.emissiveIntensity = 1.3 * (1 - d);
    lampM.opacity = 1 - d * 0.95; renderer.toneMappingExposure = 0.85 + 0.3 * d;
    el.classList.toggle('night', d < 0.5);
    if (opts.onLight) opts.onLight(d < 0.5 ? 'night' : 'day', mode);
  };
  applyLight(); const lightT = setInterval(applyLight, 60000);

  // управление: крутить, приближать, немного двигать (в пределах макета)
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.target.set(rc[0] - 6, 6, rc[1]); ctl.enableDamping = true; ctl.dampingFactor = 0.06; ctl.enablePan = true; ctl.screenSpacePanning = false;
  ctl.minDistance = 30; ctl.maxDistance = 330; ctl.minPolarAngle = 0.1; ctl.maxPolarAngle = 1.38;
  ctl.autoRotate = true; ctl.autoRotateSpeed = 0.45;
  camera.position.set(rc[0] - 95, 70, rc[1] + 85); ctl.update();
  let idle = 0; ctl.addEventListener('start', () => { ctl.autoRotate = false; idle = 0; el.classList.add('m3d-used'); });
  ctl.addEventListener('end', () => { idle = performance.now(); });
  ctl.addEventListener('change', () => { const t = ctl.target, lx = W / 2 - 15, lz = H / 2 - 15; const nx = THREE.MathUtils.clamp(t.x, cx - lx, cx + lx), nz = THREE.MathUtils.clamp(t.z, cz - lz, cz + lz); if (nx !== t.x || nz !== t.z) { camera.position.x += nx - t.x; camera.position.z += nz - t.z; t.x = nx; t.z = nz; } t.y = 6; });
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  if (camera.aspect < 1.2) { camera.position.sub(ctl.target).multiplyScalar(1.15).add(ctl.target); ctl.update(); }
  const home = { p: camera.position.clone(), t: ctl.target.clone() };

  let on = false, raf = 0, last = performance.now();
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (idle && now - idle > 7000) { ctl.autoRotate = true; idle = 0; }
    for (const c of moving) { c.g.position.z += c.dir * c.v * dt; if (c.g.position.z > zMax) c.g.position.z = zMin; if (c.g.position.z < zMin) c.g.position.z = zMax; }
    const k = (now % 2400) / 2400; ring.scale.setScalar(1 + k * 1.8); ring.material.opacity = 1 - k;
    for (let i = 0; i < flags.length; i++) { const pa = flags[i].geometry.attributes.position; for (let j = 0; j < pa.count; j++) { const x = pa.getX(j) + 0.6; pa.setZ(j, Math.sin(now / 260 + x * 4 + i) * 0.09 * x); } pa.needsUpdate = true; }
    pin.position.set(rc[0], RH + 11 + Math.sin(now / 600) * 0.7, rc[1]);
    ctl.update(); renderer.render(scene, camera);
  };
  const io = new IntersectionObserver((es) => { const v = es[0].isIntersecting; if (v && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(tick); } else if (!v && on) { on = false; cancelAnimationFrame(raf); } });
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
