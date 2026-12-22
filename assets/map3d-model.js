// Zihn AI — запасной 3D-макет (если спутник или OSM не загрузились): условный квартал «Раби» + почта.
// Макет можно вращать пальцем/мышкой, приближать колёсиком или двумя пальцами.
// Работает на three.js (лежит в assets/vendor/three, без внешних серверов).
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';

const LIME = 0xc8f53b, MINT = 0x5ef0b4, INK = 0x06170f;

// ---------- текстуры, нарисованные на холсте ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// фасад: этажи, окна (часть горит), первый этаж — витрины; hi — номер этажа (с 1), который светится лаймом
function facade({ floors, cols, base = '#24463a', frame = '#183328', lit = 0.35, hi = 0, shops = true, warm = '#ffd98a' }) {
  const W = 512, H = Math.round(512 * floors / Math.max(4, cols) * 1.3);
  const color = canvasTex(W, H, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const fh = H / floors, cw = W / cols;
    for (let f = 0; f < floors; f++) {
      const y = H - (f + 1) * fh;
      g.fillStyle = frame; g.fillRect(0, y + fh - 4, W, 4); // межэтажная полоса
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        if (f === 0 && shops) { g.fillStyle = '#0d2219'; g.fillRect(x + 4, y + fh * 0.18, cw - 8, fh * 0.78); g.fillStyle = rnd() < 0.7 ? '#bfe9d6' : '#ffe2a6'; g.globalAlpha = 0.55; g.fillRect(x + 6, y + fh * 0.2, cw - 12, fh * 0.74); g.globalAlpha = 1; continue; }
        const on = f + 1 === hi || rnd() < lit;
        g.fillStyle = f + 1 === hi ? '#c8f53b' : on ? (rnd() < 0.5 ? warm : '#cfeee0') : '#0b1d16';
        g.fillRect(x + cw * 0.18, y + fh * 0.22, cw * 0.64, fh * 0.56);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + cw * 0.18, y + fh * 0.22, cw * 0.64, 3);
      }
    }
  });
  return color;
}
function sign(text, { w = 512, h = 128, bg = '#06210f', fg = '#c8f53b', logo = null, font = 'bold 64px Onest, Arial, sans-serif', border = '#c8f53b' } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; roundRect(g, 0, 0, w, h, 18); g.fill();
    if (border) { g.strokeStyle = border; g.lineWidth = 6; roundRect(g, 3, 3, w - 6, h - 6, 16); g.stroke(); }
    let x = w / 2;
    if (logo) { const s = h * 0.72; g.drawImage(logo, 18, (h - s) / 2, s, s); x = (w + s + 18) / 2; }
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, h / 2 + 3);
  });
}
function roundRect(g, x, y, w, h, r) { r = Math.min(r, w / 2 - 0.5, h / 2 - 0.5); if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; } g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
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

// здание: коробка с фасадом спереди, боковыми стенами и крышей
function building(scene, { x, z, w, d, floors, fh = 3.3, front, side, roof = '#1b3a2d', rot = 0 }) {
  const h = floors * fh, g = new THREE.Group();
  const sideM = side ? new THREE.MeshStandardMaterial({ map: side, emissiveMap: side, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: 0x1d3c2f, roughness: 0.9 });
  const frontM = new THREE.MeshStandardMaterial({ map: front, emissiveMap: front, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.7 });
  const roofM = new THREE.MeshStandardMaterial({ color: roof, roughness: 0.95 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideM, sideM, roofM, roofM, frontM, sideM]);
  box.position.y = h / 2; box.castShadow = box.receiveShadow = true; g.add(box);
  // парапет и техника на крыше
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4), new THREE.MeshStandardMaterial({ color: 0x14302a, roughness: 0.9 }));
  par.position.y = h + 0.35; par.scale.set(1, 1, 1); g.add(par);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.72, d - 0.8), roofM); inner.position.y = h + 0.37; g.add(inner);
  if (w > 10) { const ac = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 2.4), new THREE.MeshStandardMaterial({ color: 0x3b4f47 })); ac.position.set(-w / 4, h + 1.2, -d / 5); ac.castShadow = true; g.add(ac); }
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g); return { g, h };
}

export async function mountMap3D(el, opts = {}) {
  const T = opts.texts || {};
  const logo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = opts.logo || 'assets/cert/zihn-logo.webp'; });

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
  renderer.domElement.className = 'm3d-cv'; el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 1200);
  camera.position.set(70, 62, 118);

  // свет: вечерний город — мягкое небо, тёплое низкое солнце, лаймовые акценты
  scene.add(new THREE.HemisphereLight(0xd9f3ff, 0x1a3a2a, 1.5));
  const sun = new THREE.DirectionalLight(0xffe9c8, 2.8); sun.position.set(-70, 110, 60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 10, far: 400 }); sun.shadow.bias = -0.0004;
  scene.add(sun);
  const glowL = new THREE.PointLight(LIME, 60, 40, 1.6); glowL.position.set(0, 10, 16); scene.add(glowL);

  // подставка макета: круглая плита с лаймовым краем
  const R = 120;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 2, 4, 96), new THREE.MeshStandardMaterial({ color: 0x0b2419, roughness: 0.9 }));
  plate.position.y = -2.01; plate.receiveShadow = true; scene.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.6, 0.45, 8, 160), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; scene.add(rim);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ color: 0x173a2a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // дороги и тротуары
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x1e2a26, roughness: 0.95 });
  const walk = new THREE.MeshStandardMaterial({ color: 0x3a4a43, roughness: 0.9 });
  const flat = (w, d, m, x, z, y = 0.02) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), m); p.position.set(x, y, z); p.receiveShadow = true; scene.add(p); return p; };
  flat(2 * R, 14, asphalt, 0, 22);           // главная улица перед «Раби»
  flat(2 * R, 4, walk, 0, 13, 0.16);         // тротуар у входа
  flat(2 * R, 4, walk, 0, 31, 0.16);
  flat(10, 2 * R, asphalt, -36, 0, 0.03);    // поперечная улица
  flat(3, 2 * R, walk, -42.5, 0, 0.17); flat(3, 2 * R, walk, -29.5, 0, 0.17);
  const dash = new THREE.MeshBasicMaterial({ color: 0xe8f5ee });
  for (let x = -R + 6; x < R - 6; x += 9) { if (Math.abs(x + 36) < 7) continue; const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.35), dash); m.position.set(x, 0.09, 22); scene.add(m); }
  // «зебра» у входа
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 13), dash); m.position.set(-5 + i * 2, 0.1, 22); scene.add(m); }
  // площадка перед входом — лаймовая подсветка
  const pad = new THREE.Mesh(new THREE.CircleGeometry(5.5, 48), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.22, toneMapped: false }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.25, 13); scene.add(pad);
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.8, 64), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.27, 13); scene.add(ring);

  // ---------- здания ----------
  seed = 11;
  // «Раби»: 5 этажей, 3-й этаж — Zihn AI и Dodoev Academy (светится лаймом)
  const rabi = building(scene, { x: 0, z: 0, w: 26, d: 20, floors: 5, front: facade({ floors: 5, cols: 9, base: '#d9d4c4', frame: '#b9b2a0', lit: 0.25, hi: 3 }), side: facade({ floors: 5, cols: 6, base: '#cfc9b8', frame: '#b3ab98', lit: 0.2, hi: 3, shops: false }), roof: '#4a5a54' });
  const signM = (tex, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); m.position.set(x, y, z); scene.add(m); return m; };
  signM(sign('Zihn AI', { logo }), 9.5, 2.4, -6.2, 8.6 + 1.6, 10.06);
  signM(sign('Dodoev Academy', { bg: '#0f2a5c', fg: '#ffd166', border: '#ffd166', font: 'bold 50px Onest, Arial, sans-serif' }), 9.5, 2.4, 6.2, 8.6 + 1.6, 10.06);
  signM(sign(T.rabi || '«РАБИ»', { w: 640, h: 120, bg: '#06210f', fg: '#ffffff', border: null, font: '900 78px Onest, Arial, sans-serif' }), 11, 2.06, 0, rabi.h + 1.9, 10.3);
  // 3-й этаж светится лаймом со всех сторон
  const band = new THREE.Mesh(new THREE.BoxGeometry(26.3, 1.2, 20.3), new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.35, toneMapped: false })); band.position.set(0, 3.3 * 2 + 1.65, 0); scene.add(band);
  // козырёк над входом
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 3), new THREE.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: 0.4 })); canopy.position.set(0, 3.4, 11.4); canopy.castShadow = true; scene.add(canopy);

  // почта — рядом
  building(scene, { x: 29, z: 2, w: 18, d: 16, floors: 2, fh: 3.8, front: facade({ floors: 2, cols: 6, base: '#e9eef2', frame: '#c9d3da', lit: 0.3 }), side: facade({ floors: 2, cols: 4, base: '#dfe6ea', frame: '#c3ccd3', lit: 0.2, shops: false }), roof: '#56636b' });
  signM(sign(T.post || 'ПОЧТА', { bg: '#1d5fb0', fg: '#ffffff', border: '#ffffff', font: '900 70px Onest, Arial, sans-serif' }), 7.5, 1.9, 29, 6.2, 10.06);

  // соседние дома
  const blocks = [
    { x: -60, z: -4, w: 22, d: 18, floors: 4, base: '#cbbd9e' }, { x: -66, z: -40, w: 26, d: 16, floors: 9, base: '#bfc7c0' },
    { x: -14, z: -42, w: 30, d: 14, floors: 3, base: '#d6cbb5' }, { x: 26, z: -36, w: 20, d: 18, floors: 5, base: '#c4ccc6' },
    { x: 66, z: -6, w: 20, d: 18, floors: 3, base: '#d8c7a8' }, { x: 70, z: -44, w: 18, d: 14, floors: 2, base: '#cdb89a' },
    { x: -70, z: 50, w: 22, d: 16, floors: 3, base: '#d3c4a6' }, { x: -10, z: 52, w: 34, d: 16, floors: 2, base: '#e2d6bd' },
    { x: 52, z: 54, w: 20, d: 16, floors: 2, base: '#c2c9c3' }, { x: 78, z: 46, w: 16, d: 16, floors: 3, base: '#d5c9ae' },
  ];
  for (const b of blocks) {
    if (Math.hypot(b.x, b.z) > R - 14) continue;
    const front = facade({ floors: b.floors, cols: Math.round(b.w / 3), base: b.base, frame: '#a99f8a', lit: 0.3 });
    const side = facade({ floors: b.floors, cols: Math.round(b.d / 3), base: b.base, frame: '#a99f8a', lit: 0.25, shops: false });
    building(scene, { ...b, front, side, rot: b.z > 30 ? Math.PI : 0, roof: '#55625c' });
  }

  // деревья вдоль улиц
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5a4632 }), leafM = [0x2f8f5b, 0x3aa56a, 0x267a4d].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true }));
  const tree = (x, z, s = 1) => { const t = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 3 * s, 6), trunkM); tr.position.y = 1.5 * s; tr.castShadow = true; t.add(tr);
    const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1 * s, 0), leafM[(Math.abs(x * 7 + z) | 0) % 3]); lf.position.y = 4.2 * s; lf.castShadow = true; t.add(lf); t.position.set(x, 0.15, z); scene.add(t); };
  for (let x = -100; x <= 100; x += 11) { if (Math.abs(x) < 15 || Math.abs(x + 36) < 8) continue; if (Math.hypot(x, 13) < R - 6) tree(x, 12.6, 0.9); if (Math.hypot(x, 31.5) < R - 6) tree(x + 5, 31.5, 1); }
  for (let z = -90; z <= 90; z += 12) { if (Math.abs(z - 22) < 10) continue; if (Math.hypot(-44, z) < R - 6) tree(-44.5, z, 1.05); }
  [[46, 18], [-20, -20], [10, -24], [48, -22], [-84, 20]].forEach(([x, z]) => tree(x, z, 1.25));

  // фонари с мягким свечением
  const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,190,1)'); r.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const poleM = new THREE.MeshStandardMaterial({ color: 0x2a3a34, metalness: 0.4, roughness: 0.5 });
  for (let x = -96; x <= 96; x += 24) {
    for (const z of [15.4, 28.6]) {
      if (Math.hypot(x, z) > R - 6) continue;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6, 6), poleM); p.position.set(x, 3, z); scene.add(p);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1c4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(4.5, 4.5, 1); s.position.set(x, 6.1, z); scene.add(s);
    }
  }

  // машины на главной улице
  const carCols = [0xe9edf0, 0x1f2a30, 0xc8102e, 0x2d6cdf, 0xf2c14e, 0x6a7a74];
  const cars = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), col = carCols[i % carCols.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2), new THREE.MeshStandardMaterial({ color: col, metalness: 0.5, roughness: 0.35 })); body.position.y = 0.85; body.castShadow = true; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.8), new THREE.MeshStandardMaterial({ color: 0x0d1a16, metalness: 0.6, roughness: 0.2 })); cab.position.set(-0.2, 1.8, 0); g.add(cab);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 1.6), new THREE.MeshBasicMaterial({ color: 0xfff6d0, toneMapped: false })); hl.position.set(2.22, 0.95, 0); g.add(hl);
    const dir = i % 2 ? -1 : 1; g.rotation.y = dir > 0 ? 0 : Math.PI;
    g.position.set(-R + (i * 37) % (2 * R), 0.1, dir > 0 ? 25 : 19);
    cars.push({ g, dir, v: 9 + (i % 3) * 3 }); scene.add(g);
  }

  // метки над зданиями (всегда смотрят на зрителя)
  const pin = label(T.pin || 'Zihn AI · 3-й этаж', logo); const pinH = 8.5; pin.scale.set(pinH * pin.userData.aspect, pinH, 1); pin.position.set(0, rabi.h + 12, 2); scene.add(pin);
  const pl = label(T.post || 'Почта', null, { bg: '#1d5fb0', fg: '#ffffff', h: 90 }); pl.scale.set(4.6 * pl.userData.aspect, 4.6, 1); pl.position.set(29, 14.5, 4); scene.add(pl);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 6), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false })); stem.position.set(0, rabi.h + 4.6, 2); scene.add(stem);

  // управление: вращать пальцем/мышкой, приближать колёсиком/щипком
  const ctl = new OrbitControls(camera, renderer.domElement);
  ctl.target.set(4, 6, 4); ctl.enableDamping = true; ctl.dampingFactor = 0.06; ctl.enablePan = false;
  ctl.minDistance = 45; ctl.maxDistance = 230; ctl.minPolarAngle = 0.25; ctl.maxPolarAngle = 1.32;
  ctl.autoRotate = true; ctl.autoRotateSpeed = 0.55; ctl.update();
  let idle = 0; ctl.addEventListener('start', () => { ctl.autoRotate = false; idle = 0; el.classList.add('m3d-used'); });
  ctl.addEventListener('end', () => { idle = performance.now(); });
  const home = { p: camera.position.clone(), t: ctl.target.clone() };

  // размеры
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  // на узком экране (телефон) камера чуть ближе
  if (camera.aspect < 1.2) { camera.position.sub(ctl.target).multiplyScalar(0.82).add(ctl.target); home.p.copy(camera.position); ctl.update(); }

  // анимация только пока макет на экране
  let on = false, raf = 0, last = performance.now();
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (idle && now - idle > 7000) { ctl.autoRotate = true; idle = 0; }
    for (const c of cars) { c.g.position.x += c.dir * c.v * dt; if (c.g.position.x > R - 4) c.g.position.x = -R + 4; if (c.g.position.x < -R + 4) c.g.position.x = R - 4; c.g.visible = Math.hypot(c.g.position.x, c.g.position.z) < R - 3; }
    const k = (now % 2400) / 2400; ring.scale.setScalar(1 + k * 1.6); ring.material.opacity = 1 - k;
    pin.position.y = rabi.h + 12 + Math.sin(now / 600) * 0.8;
    ctl.update(); renderer.render(scene, camera);
  };
  const io = new IntersectionObserver((es) => { const v = es[0].isIntersecting; if (v && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(tick); } else if (!v && on) { on = false; cancelAnimationFrame(raf); } });
  io.observe(el);

  return {
    zoom(f) { const d = camera.position.clone().sub(ctl.target); const len = THREE.MathUtils.clamp(d.length() * f, ctl.minDistance, ctl.maxDistance); camera.position.copy(ctl.target).add(d.setLength(len)); ctl.autoRotate = false; idle = performance.now(); },
    reset() { camera.position.copy(home.p); ctl.target.copy(home.t); ctl.autoRotate = true; idle = 0; },
    dispose() { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); ctl.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
