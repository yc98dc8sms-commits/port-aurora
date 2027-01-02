import * as THREE from 'three';
import { resolveCircleWorld } from './city.js';

export const CAR_SPECS = {
  sedan: { name: 'Аврора Седан', length: 4.6, width: 1.95, bodyH: 0.62, cabinH: 0.5, cabinLen: 0.5, cabinZ: -0.05, maxSpeed: 38, accel: 14, brake: 30, grip: 6.5 },
  taxi: { name: 'Такси «Аврора»', length: 4.7, width: 1.95, bodyH: 0.62, cabinH: 0.5, cabinLen: 0.5, cabinZ: -0.05, maxSpeed: 40, accel: 14.5, brake: 30, grip: 6.5 },
  compact: { name: 'Аврора Мини', length: 3.8, width: 1.78, bodyH: 0.66, cabinH: 0.56, cabinLen: 0.56, cabinZ: -0.03, maxSpeed: 35, accel: 13, brake: 28, grip: 7 },
  van: { name: 'Фургон «Титан»', length: 5.5, width: 2.15, bodyH: 1.05, cabinH: 0.55, cabinLen: 0.3, cabinZ: 0.27, maxSpeed: 30, accel: 11, brake: 26, grip: 6 },
  sport: { name: 'Аврора ГТ', length: 4.5, width: 2.02, bodyH: 0.5, cabinH: 0.44, cabinLen: 0.42, cabinZ: -0.08, maxSpeed: 50, accel: 20, brake: 34, grip: 7.5 },
  police: { name: 'Патрульный', length: 4.75, width: 1.96, bodyH: 0.62, cabinH: 0.5, cabinLen: 0.5, cabinZ: -0.04, maxSpeed: 44, accel: 17, brake: 32, grip: 7 },
};

export const CAR_COLORS = {
  sedan: ['#2f6f8f', '#8f2f2f', '#d5d8dc', '#3d4b5c', '#5a7d4a', '#b58a3a', '#6d5a8a'],
  taxi: ['#f2c230'],
  compact: ['#d95f3b', '#4fa3a5', '#e0d6c2', '#7b5ea7', '#c9c2b6'],
  van: ['#e8e8e8', '#4b6a8f', '#c9c2b6'],
  sport: ['#d92b2b', '#d7dbe0', '#1f6fd1', '#ffb21f'],
  police: ['#f2f4f8'],
};

export function randomCarType() {
  const r = Math.random();
  if (r < 0.32) return 'sedan';
  if (r < 0.55) return 'compact';
  if (r < 0.68) return 'taxi';
  if (r < 0.82) return 'van';
  if (r < 0.92) return 'sport';
  return 'sedan';
}

// ----- Материалы и геометрии (общие) -----
const matCache = new Map();
function cmat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.26, metalness: 0.55, envMapIntensity: 1.15, ...opts }));
  return matCache.get(key);
}
const GLASS = new THREE.MeshStandardMaterial({ color: '#1f2e40', roughness: 0.05, metalness: 0.92, envMapIntensity: 1.7 });
const TIRE = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.92 });
const HUB = new THREE.MeshStandardMaterial({ color: '#c3c9d3', roughness: 0.22, metalness: 0.9, envMapIntensity: 1.3 });
const TRIM = new THREE.MeshStandardMaterial({ color: '#22262c', roughness: 0.7, metalness: 0.2 });
const HEADLIGHT = new THREE.MeshStandardMaterial({ color: '#fff4cc', emissive: '#ffe9a8', emissiveIntensity: 1.5 });
const TAILLIGHT = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2418', emissiveIntensity: 1.4 });
const TAXI_SIGN = new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffd53d', emissiveIntensity: 1.1 });
const POLICE_RED = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff1e12', emissiveIntensity: 1.8 });
const POLICE_BLUE = new THREE.MeshStandardMaterial({ color: '#2f6bff', emissive: '#1e50ff', emissiveIntensity: 1.8 });

const geoCache = new Map();
function gbox(w, h, d) {
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}

// ----- Модель машины (перед — локальная +Z) -----
export function createCarMesh(type, color) {
  const s = CAR_SPECS[type];
  const L = s.length;
  const W = s.width;
  const g = new THREE.Group();
  const bodyY = 0.34;
  const bm = cmat(color);

  const body = new THREE.Mesh(gbox(W, s.bodyH, L), bm);
  body.position.y = bodyY + s.bodyH / 2;
  body.castShadow = true;
  g.add(body);

  const cabY = bodyY + s.bodyH + s.cabinH / 2 - 0.02;
  const cabin = new THREE.Mesh(gbox(W * 0.84, s.cabinH, L * s.cabinLen), GLASS);
  cabin.position.set(0, cabY, s.cabinZ * L);
  cabin.castShadow = true;
  g.add(cabin);

  const roof = new THREE.Mesh(gbox(W * 0.8, 0.08, L * s.cabinLen * 0.86), bm);
  roof.position.set(0, cabY + s.cabinH / 2 + 0.03, s.cabinZ * L);
  roof.castShadow = true;
  g.add(roof);

  for (const z of [-1, 1]) {
    const bump = new THREE.Mesh(gbox(W * 0.98, 0.18, 0.16), TRIM);
    bump.position.set(0, bodyY + 0.12, z * (L / 2 + 0.02));
    g.add(bump);
  }

  for (const x of [-1, 1]) {
    const hl = new THREE.Mesh(gbox(0.4, 0.14, 0.08), HEADLIGHT);
    hl.position.set(x * (W / 2 - 0.36), bodyY + s.bodyH * 0.66, L / 2 + 0.02);
    g.add(hl);
    const tl = new THREE.Mesh(gbox(0.4, 0.13, 0.08), TAILLIGHT);
    tl.position.set(x * (W / 2 - 0.36), bodyY + s.bodyH * 0.7, -L / 2 - 0.02);
    g.add(tl);
  }

  // Колёса: внешняя группа — поворот, внутренняя — вращение
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 18);
  const hubGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.32, 14);
  const order = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [sx, sz] of order) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * (W / 2 - 0.1), 0.36, sz * L * 0.31);
    const tire = new THREE.Mesh(tireGeo, TIRE);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, HUB);
    hub.rotation.z = Math.PI / 2;
    pivot.add(tire, hub);
    g.add(pivot);
    wheels.push(pivot);
  }
  g.userData.wheels = wheels;
  g.userData.frontWheels = [wheels[1], wheels[3]];

  const topY = bodyY + s.bodyH + s.cabinH;

  if (type === 'taxi') {
    const sign = new THREE.Mesh(gbox(0.72, 0.18, 0.28), TAXI_SIGN);
    sign.position.set(0, topY + 0.16, s.cabinZ * L);
    g.add(sign);
    for (const x of [-1, 1]) {
      const stripe = new THREE.Mesh(gbox(0.03, 0.16, L * 0.6), TRIM);
      stripe.position.set(x * (W / 2 + 0.005), bodyY + s.bodyH * 0.45, 0);
      g.add(stripe);
    }
  } else if (type === 'police') {
    const r = new THREE.Mesh(gbox(0.36, 0.13, 0.26), POLICE_RED);
    r.position.set(-0.2, topY + 0.14, s.cabinZ * L);
    g.add(r);
    const b = new THREE.Mesh(gbox(0.36, 0.13, 0.26), POLICE_BLUE);
    b.position.set(0.2, topY + 0.14, s.cabinZ * L);
    g.add(b);
    const blue = cmat('#1d3f8f');
    for (const x of [-1, 1]) {
      const stripe = new THREE.Mesh(gbox(0.03, 0.24, L * 0.72), blue);
      stripe.position.set(x * (W / 2 + 0.005), bodyY + s.bodyH * 0.5, 0);
      g.add(stripe);
    }
  } else if (type === 'sport') {
    const wing = new THREE.Mesh(gbox(W * 0.86, 0.06, 0.36), bm);
    wing.position.set(0, bodyY + s.bodyH + 0.3, -L * 0.46);
    wing.castShadow = true;
    g.add(wing);
    for (const x of [-1, 1]) {
      const strut = new THREE.Mesh(gbox(0.08, 0.3, 0.12), TRIM);
      strut.position.set(x * W * 0.33, bodyY + s.bodyH + 0.15, -L * 0.46);
      g.add(strut);
    }
  }

  return g;
}

// ----- Машина -----
const CAR_OFFS = [-0.38, -0.19, 0, 0.19, 0.38];
let NEXT_ID = 1;

export class Car {
  constructor(type, color, x = 0, z = 0, h = 0) {
    this.id = NEXT_ID++;
    this.type = type;
    this.spec = CAR_SPECS[type];
    this.color = color;
    this.group = createCarMesh(type, color);
    this.pos = { x, z };
    this.h = h;
    this.vx = 0;
    this.vz = 0;
    this.vF = 0;
    this.steerVisual = 0;
    this.intact = 100;
    this.driver = null; // 'player' | 'ai' | null
    this.bot = null;
    this.traffic = false;
    this.spin = 0;
    this.cool = 0;
    this.sync();
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }

  sync() {
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.h;
  }

  reset(x, z, h) {
    this.pos.x = x;
    this.pos.z = z;
    this.h = h;
    this.vx = 0;
    this.vz = 0;
    this.vF = 0;
    this.bot = null;
    this.sync();
  }

  stop() {
    this.vx = 0;
    this.vz = 0;
    this.vF = 0;
  }

  // Аркадная физика: ctrl = {throttle:-1..1, steer:-1..1 (+влево), handbrake:bool}
  move(dt, ctrl) {
    const s = this.spec;
    let th = ctrl.throttle || 0;
    if (this.intact <= 0 && this.driver !== 'ai') th = Math.min(th, 0.15); // разбитая машина еле ползёт
    const st = ctrl.steer || 0;
    const hb = !!ctrl.handbrake;

    let fx = Math.sin(this.h);
    let fz = Math.cos(this.h);
    let rx = -fz;
    let rz = fx;
    let vF = this.vx * fx + this.vz * fz;
    let vR = this.vx * rx + this.vz * rz;

    if (th > 0) {
      if (vF < -0.4) vF += s.brake * th * dt;
      else vF += s.accel * th * (1 - Math.max(0, vF) / s.maxSpeed) * dt;
    } else if (th < 0) {
      if (vF > 0.4) vF += s.brake * th * dt;
      else vF += s.accel * 0.55 * th * (1 - Math.max(0, -vF) / (s.maxSpeed * 0.32)) * dt;
    }

    // сопротивление
    vF -= vF * 0.45 * dt;
    if (th === 0) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 1.2 * dt);
    if (hb) vF -= Math.sign(vF) * Math.min(Math.abs(vF), s.brake * 0.8 * dt);
    vF = Math.max(-s.maxSpeed * 0.35, Math.min(s.maxSpeed * 1.02, vF));

    // руль
    const spd = Math.abs(vF);
    const rate = 2.5 / (1 + spd * 0.06);
    const dir = vF >= 0 ? 1 : -1;
    this.h += st * rate * Math.min(1, spd / 3.5) * dir * dt; // steer > 0 — влево (h растёт)
    this.steerVisual += (st - this.steerVisual) * Math.min(1, dt * 10);

    // сцепление с дорогой
    const grip = hb ? 1.3 : s.grip;
    vR *= Math.exp(-grip * dt);

    fx = Math.sin(this.h);
    fz = Math.cos(this.h);
    rx = -fz;
    rz = fx;
    this.vx = fx * vF + rx * vR;
    this.vz = fz * vF + rz * vR;
    this.vF = vF;

    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;

    if (this.cool > 0) this.cool -= dt;
    const impact = collideCarWorld(this);
    if (impact > 4 && this.cool <= 0) {
      this.intact = Math.max(0, this.intact - (impact - 4) * 1.5);
      this.cool = 0.1;
    }

    this.sync();

    // колёса
    this.spin += (vF * dt) / 0.36;
    const w = this.group.userData.wheels;
    for (let i = 0; i < w.length; i++) w[i].rotation.x = this.spin;
    const fw = this.group.userData.frontWheels;
    for (let i = 0; i < fw.length; i++) fw[i].rotation.y = this.steerVisual * 0.45;
  }
}

function collideCarWorld(car) {
  const s = car.spec;
  const fx = Math.sin(car.h);
  const fz = Math.cos(car.h);
  const r = s.width * 0.46;
  let cx = 0;
  let cz = 0;
  let nx = 0;
  let nz = 0;
  let hitAny = false;
  for (let i = 0; i < 4; i++) {
    const o = CAR_OFFS[i + 1] * s.length;
    const ox = car.pos.x + fx * o;
    const oz = car.pos.z + fz * o;
    const p = { x: ox, z: oz };
    const hit = resolveCircleWorld(p, r);
    if (hit) {
      hitAny = true;
      cx += p.x - ox;
      cz += p.z - oz;
      nx += hit.nx;
      nz += hit.nz;
    }
  }
  if (!hitAny) return 0;
  car.pos.x += cx;
  car.pos.z += cz;
  const nl = Math.hypot(nx, nz) || 1;
  nx /= nl;
  nz /= nl;
  const vn = car.vx * nx + car.vz * nz;
  if (vn < 0) {
    car.vx -= nx * vn * 1.15;
    car.vz -= nz * vn * 1.15;
    return -vn;
  }
  return 0;
}

// Столкновение двух машин. Возвращает скорость сближения (для урона) или 0.
export function collideCars(a, b) {
  const reach = (a.spec.length + b.spec.length) * 0.5 + 1.5;
  const dxc = b.pos.x - a.pos.x;
  const dzc = b.pos.z - a.pos.z;
  if (dxc * dxc + dzc * dzc > reach * reach) return 0;

  const fax = Math.sin(a.h);
  const faz = Math.cos(a.h);
  const fbx = Math.sin(b.h);
  const fbz = Math.cos(b.h);
  const rr = (a.spec.width + b.spec.width) * 0.35;
  const rr2 = rr * rr;

  let best = null;
  for (let ia = 0; ia < CAR_OFFS.length; ia++) {
    const ax = a.pos.x + fax * CAR_OFFS[ia] * a.spec.length;
    const az = a.pos.z + faz * CAR_OFFS[ia] * a.spec.length;
    for (let ib = 0; ib < CAR_OFFS.length; ib++) {
      const bx = b.pos.x + fbx * CAR_OFFS[ib] * b.spec.length;
      const bz = b.pos.z + fbz * CAR_OFFS[ib] * b.spec.length;
      const ex = bx - ax;
      const ez = bz - az;
      const d2 = ex * ex + ez * ez;
      if (d2 >= rr2) continue;
      let d = Math.sqrt(d2);
      let nx;
      let nz;
      if (d > 1e-4) {
        nx = ex / d;
        nz = ez / d;
      } else {
        const l = Math.hypot(dxc, dzc) || 1;
        nx = dxc / l;
        nz = dzc / l;
        d = 0;
      }
      const pen = rr - d;
      if (!best || pen > best.pen) best = { pen, nx, nz };
    }
  }
  if (!best) return 0;

  a.pos.x -= best.nx * best.pen * 0.5;
  a.pos.z -= best.nz * best.pen * 0.5;
  b.pos.x += best.nx * best.pen * 0.5;
  b.pos.z += best.nz * best.pen * 0.5;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const vn = rvx * best.nx + rvz * best.nz;
  if (vn < 0) {
    const j = -vn * 0.55;
    a.vx -= best.nx * j;
    a.vz -= best.nz * j;
    b.vx += best.nx * j;
    b.vz += best.nz * j;
    return -vn;
  }
  return 0;
}
