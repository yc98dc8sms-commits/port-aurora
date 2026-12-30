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

// ----- Текстуры -----
function makeFacadeTexture(base) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.fillRect(0, 58, 128, 10);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 7 + col * 31;
      const y = 6 + row * 31;
      const lit = Math.random() < 0.3;
      g.fillStyle = lit ? '#ffe3a0' : Math.random() < 0.5 ? '#3a4a5e' : '#2a3748';
      g.fillRect(x, y, 18, 21);
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(x, y, 18, 3);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x, y + 20, 18, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeSignTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = fg;
  g.lineWidth = 8;
  g.strokeRect(12, 12, 1000, 136);
  g.fillStyle = fg;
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
function addBuilding(scene, cx, cz, hw, hd, h, color, roofMat) {
  const w = hw * 2;
  const d = hd * 2;
  const tex = makeFacadeTexture(color);
  tex.repeat.set(Math.max(1, Math.round(w / 9)), Math.max(1, Math.round(h / 9)));
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.05 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(cx, h / 2, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.5, d + 0.35), roofMat);
  roof.position.set(cx, h + 0.25, cz);
  roof.castShadow = true;
  scene.add(roof);

  if (h > 26) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, 2.6, d * 0.32), roofMat);
    box.position.set(cx + w * 0.12, h + 1.8, cz - d * 0.1);
    box.castShadow = true;
    scene.add(box);
  }

  colliders.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd });
  mapBuildings.push({ x: cx, z: cz, w, d });
}

function addSign(scene, cx, cz, L) {
  const tex = makeSignTexture(L.name, L.signBg, L.signFg);
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(30, 4.7), mat);
  const y = Math.min(L.height - 2.2, 12);
  const off = 20.1;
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

function addPark(scene, cx, cz, mats) {
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), mats.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(cx, 0.035, cz);
  grass.receiveShadow = true;
  scene.add(grass);

  // Дорожки крестом
  const pathMat = mats.path;
  for (let k = 0; k < 2; k++) {
    const path = new THREE.Mesh(new THREE.PlaneGeometry(k === 0 ? 4 : 50, k === 0 ? 50 : 4), pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.set(cx, 0.045, cz);
    scene.add(path);
  }

  let placed = 0;
  let tries = 0;
  while (placed < 14 && tries < 80) {
    tries++;
    const ox = (Math.random() * 2 - 1) * 21;
    const oz = (Math.random() * 2 - 1) * 21;
    if (Math.abs(ox) < 4.2 || Math.abs(oz) < 4.2) continue;
    const h = 2.4 + Math.random() * 1.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, h, 6), mats.trunk);
    trunk.position.set(cx + ox, h / 2, cz + oz);
    trunk.castShadow = true;
    scene.add(trunk);
    const fol = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + Math.random() * 0.7, 0), mats.leaf);
    fol.position.set(cx + ox, h + 0.9, cz + oz);
    fol.castShadow = true;
    scene.add(fol);
    colliders.push({ minX: cx + ox - 0.45, maxX: cx + ox + 0.45, minZ: cz + oz - 0.45, maxZ: cz + oz + 0.45 });
    placed++;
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
    addBuilding(scene, cx, cz, 20, 20, L.height, L.color, mats.roof);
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
    addBuilding(scene, cx + ox, cz + oz, hw, hd, h, color(), mats.roof);
  } else if (r < 0.78) {
    const alongX = Math.random() < 0.5;
    for (const side of [-1, 1]) {
      if (alongX) {
        const hw = 9.6 + Math.random() * 1.6;
        const hd = 12 + Math.random() * 8;
        const oz = (Math.random() * 2 - 1) * (24 - hd);
        addBuilding(scene, cx + side * 12.2, cz + oz, hw, hd, 13 + Math.random() * 33, color(), mats.roof);
      } else {
        const hd = 9.6 + Math.random() * 1.6;
        const hw = 12 + Math.random() * 8;
        const ox = (Math.random() * 2 - 1) * (24 - hw);
        addBuilding(scene, cx + ox, cz + side * 12.2, hw, hd, 13 + Math.random() * 33, color(), mats.roof);
      }
    }
  } else {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const hw = 8.6 + Math.random() * 1.4;
        const hd = 8.6 + Math.random() * 1.4;
        addBuilding(scene, cx + sx * 13, cz + sz * 13, hw, hd, 9 + Math.random() * 30, color(), mats.roof);
      }
    }
  }
}

// ----- Сборка города -----
export function createCity(scene) {
  scene.background = new THREE.Color('#9cc7ef');
  scene.fog = new THREE.Fog('#a9cfee', 170, 470);

  const hemi = new THREE.HemisphereLight('#dcecff', '#6b6252', 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff0d2', 2.0);
  sun.position.set(90, 150, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95;
  sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95;
  sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 380;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const mats = {
    road: new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.95 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: '#8e959d', roughness: 1 }),
    roof: new THREE.MeshStandardMaterial({ color: '#3c4047', roughness: 0.9 }),
    ground: new THREE.MeshStandardMaterial({ color: '#383c43', roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: '#2f74a6', roughness: 0.3, metalness: 0.15 }),
    grass: new THREE.MeshStandardMaterial({ color: '#4f8a4a', roughness: 1 }),
    path: new THREE.MeshStandardMaterial({ color: '#c2b299', roughness: 1 }),
    trunk: new THREE.MeshStandardMaterial({ color: '#5a4029', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#3f7d3a', roughness: 0.95 }),
    pole: new THREE.MeshStandardMaterial({ color: '#2d3238', roughness: 0.7, metalness: 0.4 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 1.1, roughness: 0.4 }),
  };

  // Вода и основание
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), mats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.8;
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, ROAD_HALF * 2), mats.road);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.018, zr);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Разметка (прерывистая осевая)
  const dashes = [];
  for (const xr of roads) {
    for (let z = -212; z <= 212; z += 9) {
      if (roads.some((r) => Math.abs(z - r) < 12)) continue;
      dashes.push({ x: xr, z, rot: 0 });
    }
  }
  for (const zr of roads) {
    for (let x = -212; x <= 212; x += 9) {
      if (roads.some((r) => Math.abs(x - r) < 12)) continue;
      dashes.push({ x, z: zr, rot: Math.PI / 2 });
    }
  }
  const dashMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.22, 0.02, 2.6),
    new THREE.MeshStandardMaterial({ color: '#e9e2c4', roughness: 0.9 }),
    dashes.length
  );
  const dummy = new THREE.Object3D();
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
  const poleGeo = new THREE.BoxGeometry(0.16, 5.4, 0.16);
  const headGeo = new THREE.SphereGeometry(0.26, 8, 6);
  const blockCenters = [];
  for (let b = GRID_MIN; b < GRID_MAX; b++) blockCenters.push((b + 0.5) * BLOCK);

  for (let i = GRID_MIN; i <= GRID_MAX; i++) {
    for (let bi = 0; bi < blockCenters.length; bi++) {
      const side = (i + bi) % 2 === 0 ? 1 : -1;
      // Вертикальная дорога
      {
        const x = i * BLOCK;
        const z = blockCenters[bi];
        const pole = new THREE.Mesh(poleGeo, mats.pole);
        pole.position.set(x + side * 9.6, 2.7, z);
        pole.castShadow = true;
        scene.add(pole);
        const head = new THREE.Mesh(headGeo, mats.lamp);
        head.position.set(x + side * 8.5, 5.35, z);
        scene.add(head);
      }
      // Горизонтальная дорога
      {
        const z = i * BLOCK;
        const x = blockCenters[bi];
        const pole = new THREE.Mesh(poleGeo, mats.pole);
        pole.position.set(x, 2.7, z + side * 9.6);
        pole.castShadow = true;
        scene.add(pole);
        const head = new THREE.Mesh(headGeo, mats.lamp);
        head.position.set(x, 5.35, z + side * 8.5);
        scene.add(head);
      }
    }
  }

  return { sun };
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
