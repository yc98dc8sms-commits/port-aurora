import * as THREE from 'three';
import { resolveCircleWorld } from './city.js';
import { clamp, damp, dampAngle } from './util.js';

const matCache = new Map();
function cmat(color) {
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05 }));
  return matCache.get(color);
}
const geoCache = new Map();
function gbox(w, h, d) {
  const key = `${w}_${h}_${d}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}

// Простой низкополигональный человек (смотрит в +Z)
export function createHuman(opts = {}) {
  const { skin = '#e0b08a', jacket = '#6b3a2a', pants = '#2c3440', shoes = '#16181c', hair = '#1d1712', stripe = null } = opts;
  const g = new THREE.Group();

  const mkLeg = (x) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0.92, 0);
    const leg = new THREE.Mesh(gbox(0.19, 0.82, 0.21), cmat(pants));
    leg.position.y = -0.41;
    leg.castShadow = true;
    grp.add(leg);
    const shoe = new THREE.Mesh(gbox(0.21, 0.12, 0.3), cmat(shoes));
    shoe.position.set(0, -0.84, 0.04);
    grp.add(shoe);
    return grp;
  };
  const legL = mkLeg(-0.13);
  const legR = mkLeg(0.13);
  g.add(legL, legR);

  const torso = new THREE.Mesh(gbox(0.5, 0.62, 0.28), cmat(jacket));
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  const hem = new THREE.Mesh(gbox(0.52, 0.12, 0.3), cmat(jacket));
  hem.position.y = 0.95;
  g.add(hem);

  if (stripe) {
    const st = new THREE.Mesh(gbox(0.53, 0.08, 0.3), cmat(stripe));
    st.position.y = 1.3;
    g.add(st);
  }

  const mkArm = (x) => {
    const grp = new THREE.Group();
    grp.position.set(x, 1.5, 0);
    const arm = new THREE.Mesh(gbox(0.14, 0.6, 0.16), cmat(jacket));
    arm.position.y = -0.3;
    arm.castShadow = true;
    grp.add(arm);
    const hand = new THREE.Mesh(gbox(0.13, 0.13, 0.15), cmat(skin));
    hand.position.y = -0.66;
    grp.add(hand);
    return grp;
  };
  const armL = mkArm(-0.33);
  const armR = mkArm(0.33);
  g.add(armL, armR);

  const head = new THREE.Mesh(gbox(0.29, 0.31, 0.29), cmat(skin));
  head.position.y = 1.7;
  head.castShadow = true;
  g.add(head);

  const hairTop = new THREE.Mesh(gbox(0.31, 0.11, 0.31), cmat(hair));
  hairTop.position.y = 1.86;
  g.add(hairTop);
  const hairBack = new THREE.Mesh(gbox(0.31, 0.2, 0.08), cmat(hair));
  hairBack.position.set(0, 1.76, -0.12);
  g.add(hairBack);

  const eyeMat = cmat('#1b1b1b');
  for (const x of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(gbox(0.045, 0.05, 0.02), eyeMat);
    eye.position.set(x, 1.72, 0.15);
    g.add(eye);
  }

  g.userData = { legL, legR, armL, armR };
  return g;
}

export function animateHuman(human, phase, amount = 1) {
  const u = human.userData;
  const s = Math.sin(phase) * 0.75 * amount;
  u.legL.rotation.x = s;
  u.legR.rotation.x = -s;
  u.armL.rotation.x = -s * 0.8;
  u.armR.rotation.x = s * 0.8;
}

// ----- Игрок -----
export class Player {
  constructor(scene) {
    this.group = createHuman({ jacket: '#7a4326', pants: '#2b3442', shoes: '#141518', hair: '#1c1511', skin: '#e3b48d' });
    scene.add(this.group);
    this.pos = { x: 5.5, z: 40 };
    this.vel = { x: 0, z: 0 };
    this.h = 0;
    this.y = 0;
    this.vy = 0;
    this.onGround = true;
    this.inCar = null;
    this.phase = 0;
    this.speed = 0;
    this.health = 100;
    this.sync();
  }

  sync() {
    this.group.position.set(this.pos.x, this.y, this.pos.z);
    this.group.rotation.y = this.h;
  }

  place(x, z, h = 0) {
    this.pos.x = x;
    this.pos.z = z;
    this.h = h;
    this.y = 0;
    this.vy = 0;
    this.onGround = true;
    this.vel.x = 0;
    this.vel.z = 0;
    this.sync();
  }

  // move = {f, s} (вперёд/назад, вправо/влево) относительно камеры
  update(dt, move, camYaw, run, jump) {
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    const rx = -fz;
    const rz = fx;
    let dx = fx * move.f + rx * move.s;
    let dz = fz * move.f + rz * move.s;
    const len = Math.hypot(dx, dz);
    const maxSp = run ? 7.4 : 4.4;

    if (len > 0.01) {
      dx /= len;
      dz /= len;
      this.vel.x = damp(this.vel.x, dx * maxSp, 12, dt);
      this.vel.z = damp(this.vel.z, dz * maxSp, 12, dt);
      this.h = dampAngle(this.h, Math.atan2(dx, dz), 14, dt);
    } else {
      this.vel.x = damp(this.vel.x, 0, 14, dt);
      this.vel.z = damp(this.vel.z, 0, 14, dt);
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    resolveCircleWorld(this.pos, 0.42);

    if (jump && this.onGround) {
      this.vy = 6.8;
      this.onGround = false;
    }
    if (!this.onGround) {
      this.vy -= 20 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.onGround = true;
      }
    }

    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.speed = sp;
    this.phase += sp * dt * 2.4;
    animateHuman(this.group, this.phase, clamp(sp / 4.4, 0, 1.15));
    this.sync();
  }
}
