import * as THREE from 'three';

// ----- Геометрия города -----
export const BLOCK = 72; // шаг сетки дорог
export const ROAD_HALF = 8; // половина ширины дороги
export const GRID_MIN = -3;
export const GRID_MAX = 3;
export const CITY_HALF = 224;
export const LIMIT = 220; // граница, за которую не выехать
export const LANE = 3.2; // смещение полосы от оси дороги

export const colliders = []; // {minX,maxX,minZ,maxZ}
export const mapBuildings = []; // для миникарты
export const mapParks = [];

const PARKS = new Set(['-1,-2', '1,0', '-3,-1', '-1,2']);

// Ключевые здания: блок -> вывеска
const LANDMARKS = {
  '0,0': { name: 'РЕНН-МОТОРС', color: '#7c2d2d', height: 11, face: 'x-', signBg: '#161616', signFg: '#ffcf4d' },
  '-2,1': { name: 'АВРОРА-ТАКСИ', color: '#c79a1e', height: 10, face: 'z-', signBg: '#161616', signFg: '#ffd84d' },
  '0,-1': { name: 'ГРАНД-ПОРТ', color: '#b8a88e', height: 38, face: 'x+', signBg: '#2b2013', signFg: '#ffe1a8' },
  '0,-3': { name: 'ВОКЗАЛ', color: '#3f6f72', height: 17, face: 'z+', signBg: '#0f2426', signFg: '#c8f3ef' },
  '1,2': { name: 'МОРСКОЙ ПОРТ', color: '#4c5f73', height: 15, face: 'x-', signBg: '#0e1722', signFg: '#bfe0ff' },
  '1,-2': { name: 'АВРОРА-МОТОРС', color: '#2c3f63', height: 10, face: 'z+', signBg: '#0d1626', signFg: '#9fd0ff' },
  '0,1': { name: 'КЛУБ ПОЛНОЧЬ', color: '#3c2a52', height: 12, face: 'z-', signBg: '#140b20', signFg: '#e6a8ff' },
};

const COLORS = ['#8d99a6', '#a39282', '#7d8a94', '#9b7f6b', '#6f7f8c', '#b0a595', '#848c7a', '#8a7f93', '#a58d7a', '#76848f'];
const AWNINGS = ['#b23a3a', '#2f6b8f', '#c79a1e', '#3f7d5a', '#6b4a8f', '#c9622f'];

// ----- Текстуры -----
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function speckle(g, w, h, count, dark, light) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const s = 1 + Math.random() * 2;
    g.fillStyle = Math.random() < 0.5 ? dark : light;
    g.fillRect(x, y, s, s);
  }
}

function makeAsphaltTex(rx, ry) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#34383f';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.06})`;
        g.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 70, 18 + Math.random() * 40);
      }
      speckle(g, w, h, 5000, 'rgba(0,0,0,0.14)', 'rgba(255,255,255,0.07)');
    },
    rx,
    ry
  );
}

function makeSidewalkTex(rx, ry) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#a3aab2';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 2500, 'rgba(0,0,0,0.06)', 'rgba(255,255,255,0.10)');
      // плиты 64px
      g.strokeStyle = 'rgba(60,66,74,0.55)';
      g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        const p = i * 64;
        g.beginPath();
        g.moveTo(p, 0);
        g.lineTo(p, h);
        g.moveTo(0, p);
        g.lineTo(w, p);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.fillRect(0, 0, w, 2);
    },
    rx,
    ry
  );
}

function makeGrassTex(rx, ry) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#4c8a41';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = Math.random() < 0.5 ? 'rgba(30,70,25,0.18)' : 'rgba(140,200,100,0.14)';
        g.beginPath();
        g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 26, 0, Math.PI * 2);
        g.fill();
      }
      speckle(g, w, h, 4000, 'rgba(20,50,15,0.18)', 'rgba(170,220,120,0.16)');
    },
    rx,
    ry
  );
}

function makePathTex(rx, ry) {
  return canvasTex(
    128,
    128,
    (g, w, h) => {
      g.fillStyle = '#c9bca4';
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 1400, 'rgba(80,70,50,0.16)', 'rgba(255,250,235,0.2)');
      g.strokeStyle = 'rgba(90,80,62,0.4)';
      g.lineWidth = 2;
      for (let i = 0; i <= 2; i++) {
        g.strokeRect(0, i * 64, w, 64);
      }
    },
    rx,
    ry
  );
}

function makeWaterTex(rx, ry) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#2f6f9e';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,20,40,0.14)';
        g.lineWidth = 1 + Math.random() * 2;
        const y = Math.random() * h;
        const x = Math.random() * w;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 20, y - 5, x + 40 + Math.random() * 30, y + Math.random() * 4);
        g.stroke();
      }
    },
    rx,
    ry
  );
}

// Фасад: canvas + карта свечения окон
function makeFacade(base, style) {
  const W = 256;
  const H = 256;
  const mc = document.createElement('canvas');
  mc.width = W;
  mc.height = H;
  const g = mc.getContext('2d');
  const ec = document.createElement('canvas');
  ec.width = W;
  ec.height = H;
  const e = ec.getContext('2d');

  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.14)');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  speckle(g, W, H, 1600, 'rgba(0,0,0,0.07)', 'rgba(255,255,255,0.07)');

  if (style === 1) {
    // кладка: горизонтальные швы
    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 2);
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 2; y < H; y += 16) g.fillRect(0, y, W, 1);
  } else if (style === 2) {
    // панели: вертикальные швы
    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 2, H);
  }

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64 + 12;
      const y = row * 64 + 10;
      const ww = 40;
      const wh = 44;
      // рама
      g.fillStyle = 'rgba(255,255,255,0.24)';
      g.fillRect(x - 3, y - 3, ww + 6, wh + 6);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x - 4, y + wh + 3, ww + 8, 4);
      // стекло
      const lit = Math.random() < 0.08;
      const wg = g.createLinearGradient(0, y, 0, y + wh);
      if (lit) {
        wg.addColorStop(0, '#fff0bc');
        wg.addColorStop(1, '#e8a95a');
      } else {
        wg.addColorStop(0, '#a9cdf0');
        wg.addColorStop(0.45, '#4e749b');
        wg.addColorStop(1, '#233a52');
      }
      g.fillStyle = wg;
      g.fillRect(x, y, ww, wh);
      // блик
      g.fillStyle = 'rgba(255,255,255,0.20)';
      g.beginPath();
      g.moveTo(x + 4, y + wh - 4);
      g.lineTo(x + 16, y + 4);
      g.lineTo(x + 25, y + 4);
      g.lineTo(x + 13, y + wh - 4);
      g.fill();
      // переплёт
      g.fillStyle = 'rgba(18,22,28,0.6)';
      g.fillRect(x + ww / 2 - 2, y, 4, wh);
      g.fillRect(x, y + wh * 0.45 - 2, ww, 4);
      if (lit) {
        e.fillStyle = '#ffcf7a';
        e.fillRect(x, y, ww, wh);
      }
    }
  }

  const map = new THREE.CanvasTexture(mc);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const em = new THREE.CanvasTexture(ec);
  em.wrapS = em.wrapT = THREE.RepeatWrapping;
  em.colorSpace = THREE.SRGBColorSpace;
  em.anisotropy = 4;
  return { map, em };
}

function makeStorefront(awning) {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#25282e';
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 400, 'rgba(0,0,0,0.1)', 'rgba(255,255,255,0.06)');
    // витрина
    const wg = g.createLinearGradient(0, 24, 0, 84);
    wg.addColorStop(0, '#ffe7b4');
    wg.addColorStop(0.6, '#e0ab63');
    wg.addColorStop(1, '#9c6a35');
    g.fillStyle = wg;
    g.fillRect(16, 26, 150, 56);
    // силуэты товаров
    g.fillStyle = 'rgba(40,24,10,0.55)';
    g.fillRect(30, 54, 18, 28);
    g.fillRect(58, 46, 14, 36);
    g.fillRect(84, 58, 24, 24);
    g.fillRect(122, 48, 16, 34);
    g.fillRect(146, 60, 14, 22);
    // рама витрины
    g.strokeStyle = '#111418';
    g.lineWidth = 4;
    g.strokeRect(16, 26, 150, 56);
    g.fillStyle = '#111418';
    g.fillRect(89, 26, 4, 56);
    // дверь
    g.fillStyle = '#16202b';
    g.fillRect(186, 22, 52, 62);
    g.strokeStyle = '#0d1014';
    g.lineWidth = 4;
    g.strokeRect(186, 22, 52, 62);
    g.fillStyle = '#ffd88a';
    g.fillRect(228, 54, 5, 5);
    // козырёк
    g.fillStyle = awning;
    g.fillRect(6, 4, 204, 17);
    for (let x = 6; x < 210; x += 28) {
      g.fillStyle = 'rgba(255,255,255,0.30)';
      g.fillRect(x, 4, 14, 17);
    }
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(6, 19, 204, 4);
  });
}

function makeSignTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 160);
  const grad = g.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, 'rgba(255,255,255,0.14)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = fg;
  g.lineWidth = 8;
  g.strokeRect(12, 12, 1000, 136);
  g.fillStyle = fg;
  g.shadowColor = fg;
  g.shadowBlur = 18;
  g.font = '900 84px "Arial Black", Impact, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ----- Здания -----
function addBuilding(scene, cx, cz, hw, hd, h, color, mats) {
  const w = hw * 2;
  const d = hd * 2;
  const style = (Math.random() * 3) | 0;
  const { map, em } = makeFacade(color, style);
  map.repeat.set(Math.max(1, Math.round(w / 10)), Math.max(1, Math.round(h / 10)));
  em.repeat.copy(map.repeat);
  const mat = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: em,
    emissive: '#ffffff',
    emissiveIntensity: 0.35,
    roughness: 0.82,
    metalness: 0.06,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(cx, h / 2, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Верхний этаж-парапет
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), mats.roof);
  roof.position.set(cx, h + 0.3, cz);
  roof.castShadow = true;
  roof.receiveShadow = true;
  scene.add(roof);

  // Витрины первого этажа
  const sfTex = makeStorefront(AWNINGS[(Math.random() * AWNINGS.length) | 0]);
  sfTex.repeat.set(Math.max(1, Math.round(w / 9)), 1);
  const sfMat = new THREE.MeshStandardMaterial({
    map: sfTex,
    emissive: '#ffe0a8',
    emissiveMap: sfTex,
    emissiveIntensity: 0.22,
    roughness: 0.7,
    metalness: 0.1,
  });
  const sf = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 3.6, d + 0.12), sfMat);
  sf.position.set(cx, 1.8, cz);
  sf.castShadow = true;
  sf.receiveShadow = true;
  scene.add(sf);

  // Крыша: кондиционеры, антенна
  if (h > 12) {
    const n = h > 30 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const bw = 1.6 + Math.random() * 1.6;
      const bh = 0.9 + Math.random() * 0.9;
      const bd = 1.4 + Math.random() * 1.4;
      const unit = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.rooftop);
      unit.position.set(
        cx + (Math.random() * 2 - 1) * Math.max(0.5, hw - bw),
        h + 0.6 + bh / 2,
        cz + (Math.random() * 2 - 1) * Math.max(0.5, hd - bd)
      );
      unit.castShadow = true;
      scene.add(unit);
    }
  }
  if (h > 30) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 7, 6), mats.pole);
    ant.position.set(cx - hw * 0.5, h + 4, cz + hd * 0.4);
    scene.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mats.beacon);
    tip.position.set(cx - hw * 0.5, h + 7.6, cz + hd * 0.4);
    scene.add(tip);
  }

  colliders.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
  mapBuildings.push({ x: cx, z: cz, w, d });
}

function addSign(scene, cx, cz, L) {
  const tex = makeSignTexture(L.name, L.signBg, L.signFg);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(30, 4.7), mat);
  const y = Math.min(L.height - 1.2, 12);
  const off = 20.25;
  if (L.face === 'x-') {
    sign.position.set(cx - off, y, cz);
    sign.rotation.y = -Math.PI / 2;
  } else if (L.face === 'x+') {
    sign.position.set(cx + off, y, cz);
    sign.rotation.y = Math.PI / 2;
  } else if (L.face === 'z-') {
    sign.position.set(cx, y, cz - off);
    sign.rotation.y = Math.PI;
  } else {
    sign.position.set(cx, y, cz + off);
  }
  scene.add(sign);
}

function addTree(scene, x, z, mats, scale = 1) {
  const h = (2.3 + Math.random() * 1.6) * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.27 * scale, h, 7), mats.trunk);
  trunk.position.set(x, h / 2, z);
  trunk.castShadow = true;
  scene.add(trunk);
  const leafMat = mats.leaves[(Math.random() * mats.leaves.length) | 0];
  const blobs = 3;
  for (let i = 0; i < blobs; i++) {
    const r = (1.15 + Math.random() * 0.75) * scale;
    const fol = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
    fol.position.set(
      x + (Math.random() * 2 - 1) * 0.9 * scale,
      h + (0.5 + i * 0.55 + Math.random() * 0.3) * scale,
      z + (Math.random() * 2 - 1) * 0.9 * scale
    );
    fol.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    fol.castShadow = true;
    fol.receiveShadow = true;
    scene.add(fol);
  }
  colliders.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45 });
}

function addPark(scene, cx, cz, mats) {
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), mats.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(cx, 0.04, cz);
  grass.receiveShadow = true;
  scene.add(grass);

  // Дорожки крестом
  for (let k = 0; k < 2; k++) {
    const path = new THREE.Mesh(new THREE.PlaneGeometry(k === 0 ? 4 : 52, k === 0 ? 52 : 4), mats.path);
    path.rotation.x = -Math.PI / 2;
    path.position.set(cx, 0.055, cz);
    path.receiveShadow = true;
    scene.add(path);
  }
  // Центральная клумба с фонтаном
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.6, 24), mats.sidewalk);
  rim.position.set(cx, 0.3, cz);
  rim.castShadow = true;
  rim.receiveShadow = true;
  scene.add(rim);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.12, 24), mats.waterFlat);
  basin.position.set(cx, 0.62, cz);
  scene.add(basin);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.6, 10), mats.pole);
  spout.position.set(cx, 1.1, cz);
  spout.castShadow = true;
  scene.add(spout);
  const splash = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), mats.splash);
  splash.position.set(cx, 2.1, cz);
  scene.add(splash);
  colliders.push({ minX: cx - 2.7, maxX: cx + 2.7, minZ: cz - 2.7, maxZ: cz + 2.7 });

  let placed = 0;
  let tries = 0;
  while (placed < 16 && tries < 120) {
    tries++;
    const ox = (Math.random() * 2 - 1) * 21;
    const oz = (Math.random() * 2 - 1) * 21;
    if (Math.abs(ox) < 4.2 || Math.abs(oz) < 4.2) continue;
    if (Math.hypot(ox, oz) < 5.5) continue;
    addTree(scene, cx + ox, cz + oz, mats, 0.9 + Math.random() * 0.35);
    placed++;
  }

  // Скамейки вдоль дорожек
  for (const [sx, sz, rot] of [
    [-3.2, -9, Math.PI / 2],
    [3.2, 9, Math.PI / 2],
    [-9, 3.2, 0],
    [9, -3.2, 0],
  ]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.6), mats.bench);
    seat.position.set(cx + sx, 0.55, cz + sz);
    seat.rotation.y = rot;
    seat.castShadow = true;
    scene.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.12), mats.bench);
    back.position.set(cx + sx + (rot === 0 ? 0 : -0.28 * Math.sign(sx)), 0.9, cz + sz + (rot === 0 ? -0.28 * Math.sign(sz) : 0));
    back.rotation.y = rot;
    back.castShadow = true;
    scene.add(back);
  }

  mapParks.push({ x: cx, z: cz });
}

function buildBlock(scene, bx, bz, mats) {
  const cx = (bx + 0.5) * BLOCK;
  const cz = (bz + 0.5) * BLOCK;
  const key = `${bx},${bz}`;

  const sw = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), mats.sidewalk);
  sw.rotation.x = -Math.PI / 2;
  sw.position.set(cx, 0.025, cz);
  sw.receiveShadow = true;
  scene.add(sw);

  if (PARKS.has(key)) {
    addPark(scene, cx, cz, mats);
    return;
  }

  const L = LANDMARKS[key];
  if (L) {
    addBuilding(scene, cx, cz, 20, 20, L.height, L.color, mats);
    addSign(scene, cx, cz, L);
    return;
  }

  const color = () => COLORS[(Math.random() * COLORS.length) | 0];
  const r = Math.random();

  if (r < 0.3) {
    const hw = 12 + Math.random() * 6;
    const hd = 12 + Math.random() * 6;
    const ox = (Math.random() * 2 - 1) * (24 - hw);
    const oz = (Math.random() * 2 - 1) * (24 - hd);
    const h = (Math.random() < 0.25 ? 44 : 18) + Math.random() * 24;
    addBuilding(scene, cx + ox, cz + oz, hw, hd, h, color(), mats);
  } else if (r < 0.78) {
    const alongX = Math.random() < 0.5;
    for (const side of [-1, 1]) {
      if (alongX) {
        const hw = 9.6 + Math.random() * 1.6;
        const hd = 12 + Math.random() * 8;
        const oz = (Math.random() * 2 - 1) * (24 - hd);
        addBuilding(scene, cx + side * 12.2, cz + oz, hw, hd, 13 + Math.random() * 33, color(), mats);
      } else {
        const hd = 9.6 + Math.random() * 1.6;
        const hw = 12 + Math.random() * 8;
        const ox = (Math.random() * 2 - 1) * (24 - hw);
        addBuilding(scene, cx + ox, cz + side * 12.2, hw, hd, 13 + Math.random() * 33, color(), mats);
      }
    }
  } else {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const hw = 8.6 + Math.random() * 1.4;
        const hd = 8.6 + Math.random() * 1.4;
        addBuilding(scene, cx + sx * 13, cz + sz * 13, hw, hd, 9 + Math.random() * 30, color(), mats);
      }
    }
  }
}

// ----- Небо -----
function makeSky() {
  const geo = new THREE.SphereGeometry(900, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#2a66b8') },
      mid: { value: new THREE.Color('#8dc0ef') },
      bottom: { value: new THREE.Color('#e9f3fb') },
      sunDir: { value: new THREE.Vector3(90, 150, 60).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 bottom;
      uniform vec3 sunDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p){
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 col = mix(bottom, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, top, smoothstep(0.18, 0.85, h));
        // облака
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.25) * 1.4;
          float c = fbm(uv + vec2(3.1, 1.7));
          float cloud = smoothstep(0.58, 0.9, c) * smoothstep(0.02, 0.25, d.y);
          col = mix(col, vec3(1.0, 0.98, 0.95), cloud * 0.6);
        }
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.86, 0.62) * pow(s, 300.0) * 1.6;
        col += vec3(1.0, 0.82, 0.58) * pow(s, 14.0) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// ----- Сборка города -----
export function createCity(scene) {
  scene.background = new THREE.Color('#a9cfee');
  scene.fog = new THREE.Fog('#c4ddf3', 190, 560);

  const hemi = new THREE.HemisphereLight('#dcecff', '#6b6252', 0.6);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(90, 150, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 380;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const sky = makeSky();
  scene.add(sky);

  const mats = {
    road: new THREE.MeshStandardMaterial({ map: makeAsphaltTex(1, 28), roughness: 0.92, metalness: 0.02 }),
    roadH: new THREE.MeshStandardMaterial({ map: makeAsphaltTex(28, 1), roughness: 0.92, metalness: 0.02 }),
    sidewalk: new THREE.MeshStandardMaterial({ map: makeSidewalkTex(20, 20), roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ color: '#3c4047', roughness: 0.9 }),
    rooftop: new THREE.MeshStandardMaterial({ color: '#8b9199', roughness: 0.7, metalness: 0.25 }),
    ground: new THREE.MeshStandardMaterial({ map: makeAsphaltTex(40, 40), roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ map: makeWaterTex(60, 60), color: '#7fb4d8', roughness: 0.18, metalness: 0.35 }),
    waterFlat: new THREE.MeshStandardMaterial({ color: '#4f9fd0', roughness: 0.08, metalness: 0.5 }),
    splash: new THREE.MeshStandardMaterial({ color: '#d8f0ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.8 }),
    grass: new THREE.MeshStandardMaterial({ map: makeGrassTex(10, 10), roughness: 1 }),
    path: new THREE.MeshStandardMaterial({ map: makePathTex(10, 1), roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5a4029', roughness: 1 }),
    leaves: [
      new THREE.MeshStandardMaterial({ color: '#3d7d36', roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: '#4f9440', roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: '#2f6a34', roughness: 0.9, flatShading: true }),
    ],
    bench: new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.85 }),
    pole: new THREE.MeshStandardMaterial({ color: '#2d3238', roughness: 0.55, metalness: 0.55 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 1.6, roughness: 0.4 }),
    beacon: new THREE.MeshStandardMaterial({ color: '#ff5a4a', emissive: '#ff2a1a', emissiveIntensity: 2.2, roughness: 0.4 }),
    mark: new THREE.MeshStandardMaterial({ color: '#e6dfc2', roughness: 0.85 }),
  };

  // Вода и основание
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), mats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.8;
  water.receiveShadow = true;
  scene.add(water);

  const base = new THREE.Mesh(new THREE.PlaneGeometry(448, 448), mats.ground);
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.02;
  base.receiveShadow = true;
  scene.add(base);

  // Дороги
  const roads = [];
  for (let i = GRID_MIN; i <= GRID_MAX; i++) roads.push(i * BLOCK);
  const roadLen = 448;

  for (const xr of roads) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, roadLen), mats.road);
    m.rotation.x = -Math.PI / 2;
    m.position.set(xr, 0.015, 0);
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const zr of roads) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, ROAD_HALF * 2), mats.roadH);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.018, zr);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Крайние линии вдоль тротуаров
  for (const xr of roads) {
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, roadLen), mats.mark);
      line.position.set(xr + s * (ROAD_HALF - 0.75), 0.045, 0);
      scene.add(line);
    }
  }
  for (const zr of roads) {
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(roadLen, 0.02, 0.14), mats.mark);
      line.position.set(0, 0.047, zr + s * (ROAD_HALF - 0.75));
      scene.add(line);
    }
  }

  // Разметка (прерывистая осевая)
  const dashes = [];
  for (const xr of roads) {
    for (let z = -212; z <= 212; z += 9) {
      if (roads.some((r) => Math.abs(z - r) < 14)) continue;
      dashes.push({ x: xr, z, rot: 0 });
    }
  }
  for (const zr of roads) {
    for (let x = -212; x <= 212; x += 9) {
      if (roads.some((r) => Math.abs(x - r) < 14)) continue;
      dashes.push({ x, z: zr, rot: Math.PI / 2 });
    }
  }
  const dummy = new THREE.Object3D();

  // Зебры и стоп-линии на перекрёстках
  const zebra = [];
  for (const xr of roads) {
    for (const zr of roads) {
      for (const s of [-1, 1]) {
        for (let o = -ROAD_HALF + 1.2; o <= ROAD_HALF - 1.2; o += 1.7) {
          zebra.push({ x: xr + o, z: zr + s * (ROAD_HALF + 2.4), rot: 0 });
          zebra.push({ x: xr + s * (ROAD_HALF + 2.4), z: zr + o, rot: Math.PI / 2 });
        }
      }
    }
  }
  const zebraMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.78, 0.02, 3.2), mats.mark, zebra.length);
  zebra.forEach((d, i) => {
    dummy.position.set(d.x, 0.046, d.z);
    dummy.rotation.set(0, d.rot, 0);
    dummy.updateMatrix();
    zebraMesh.setMatrixAt(i, dummy.matrix);
  });
  zebraMesh.instanceMatrix.needsUpdate = true;
  zebraMesh.receiveShadow = true;
  scene.add(zebraMesh);

  const dashMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.02, 2.6), mats.mark, dashes.length);
  dashes.forEach((d, i) => {
    dummy.position.set(d.x, 0.04, d.z);
    dummy.rotation.set(0, d.rot, 0);
    dummy.updateMatrix();
    dashMesh.setMatrixAt(i, dummy.matrix);
  });
  dashMesh.instanceMatrix.needsUpdate = true;
  scene.add(dashMesh);

  // Кварталы
  for (let bx = GRID_MIN; bx < GRID_MAX; bx++) {
    for (let bz = GRID_MIN; bz < GRID_MAX; bz++) {
      buildBlock(scene, bx, bz, mats);
    }
  }

  // Фонари
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 5.8, 8);
  const armGeo = new THREE.BoxGeometry(1.15, 0.1, 0.1);
  const headGeo = new THREE.SphereGeometry(0.3, 10, 8);
  const blockCenters = [];
  for (let b = GRID_MIN; b < GRID_MAX; b++) blockCenters.push((b + 0.5) * BLOCK);

  const addLamp = (x, z, side, vertical) => {
    const pole = new THREE.Mesh(poleGeo, mats.pole);
    pole.position.set(x, 2.9, z);
    pole.castShadow = true;
    scene.add(pole);
    const arm = new THREE.Mesh(armGeo, mats.pole);
    if (vertical) {
      arm.position.set(x - side * 0.55, 5.75, z);
    } else {
      arm.position.set(x, 5.75, z - side * 0.55);
      arm.rotation.y = Math.PI / 2;
    }
    scene.add(arm);
    const head = new THREE.Mesh(headGeo, mats.lamp);
    if (vertical) head.position.set(x - side * 1.05, 5.62, z);
    else head.position.set(x, 5.62, z - side * 1.05);
    scene.add(head);
  };

  for (let i = GRID_MIN; i <= GRID_MAX; i++) {
    for (let bi = 0; bi < blockCenters.length; bi++) {
      const side = (i + bi) % 2 === 0 ? 1 : -1;
      addLamp(i * BLOCK + side * 9.8, blockCenters[bi], side, true);
      addLamp(blockCenters[bi], i * BLOCK + side * 9.8, side, false);
    }
  }

  return { sun, sky };
}

// ----- Коллизии -----
// Выталкивает точку p {x,z} радиуса r из зданий и за границу города.
// Возвращает {nx,nz,depth} при столкновении или null.
export function resolveCircleWorld(p, r) {
  let hit = null;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r) continue;
    const nx = Math.max(c.minX, Math.min(p.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
    let dx = p.x - nx;
    let dz = p.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    let nX, nZ, depth;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      nX = dx / d;
      nZ = dz / d;
      depth = r - d;
    } else {
      // центр внутри здания — выталкиваем к ближайшей грани
      const dl = p.x - c.minX;
      const dr = c.maxX - p.x;
      const dt = p.z - c.minZ;
      const db = c.maxZ - p.z;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) {
        nX = -1;
        nZ = 0;
        depth = r + dl;
      } else if (m === dr) {
        nX = 1;
        nZ = 0;
        depth = r + dr;
      } else if (m === dt) {
        nX = 0;
        nZ = -1;
        depth = r + dt;
      } else {
        nX = 0;
        nZ = 1;
        depth = r + db;
      }
    }
    p.x += nX * depth;
    p.z += nZ * depth;
    if (!hit || depth > hit.depth) hit = { nx: nX, nz: nZ, depth };
  }

  // Граница города
  if (p.x > LIMIT - r) {
    p.x = LIMIT - r;
    if (!hit) hit = { nx: -1, nz: 0, depth: 1 };
  } else if (p.x < -LIMIT + r) {
    p.x = -LIMIT + r;
    if (!hit) hit = { nx: 1, nz: 0, depth: 1 };
  }
  if (p.z > LIMIT - r) {
    p.z = LIMIT - r;
    if (!hit) hit = { nx: 0, nz: -1, depth: 1 };
  } else if (p.z < -LIMIT + r) {
    p.z = -LIMIT + r;
    if (!hit) hit = { nx: 0, nz: 1, depth: 1 };
  }
  return hit;
}

export function insideBuilding(x, z, pad = 0) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) return true;
  }
  return false;
}
