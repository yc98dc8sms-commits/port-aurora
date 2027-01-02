import * as THREE from 'three';
import { resolveCircleWorld } from './city.js';
import { clamp, damp, dampAngle } from './util.js';

const matCache = new Map();
function cmat(color) {
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.05 }));
  return matCache.get(color);
}
const geoCache = new Map();
function gbox(w, h, d) {
  const key = `${w}_${h}_${d}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}
const capCache = new Map();
function gcap(r, len) {
  const key = `${r}_${len}`;
  if (!capCache.has(key)) capCache.set(key, new THREE.CapsuleGeometry(r, len, 4, 10));
  return capCache.get(key);
}
const sphGeo = new THREE.SphereGeometry(1, 18, 14);

// Человек с округлыми формами (смотрит в +Z)
export function createHuman(opts = {}) {
  const { skin = '#e0b08a', jacket = '#6b3a2a', pants = '#2c3440', shoes = '#16181c', hair = '#1d1712', stripe = null } = opts;
  const g = new THREE.Group();
  const skinMat = cmat(skin);
  const jacketMat = cmat(jacket);
  const pantsMat = cmat(pants);

  const mkLeg = (x) => {
    const grp = new THREE.Group();
    grp.position.set(x, 0.92, 0);
    const leg = new THREE.Mesh(gcap(0.095, 0.56), pantsMat);
    leg.position.y = -0.42;
    leg.castShadow = true;
    grp.add(leg);
    const shoe = new THREE.Mesh(gbox(0.2, 0.11, 0.32), cmat(shoes));
    shoe.position.set(0, -0.855, 0.045);
    grp.add(shoe);
    return grp;
  };
  const legL = mkLeg(-0.125);
  const legR = mkLeg(0.125);
  g.add(legL, legR);

  // Бёдра
  const hips = new THREE.Mesh(gcap(0.19, 0.16), pantsMat);
  hips.scale.set(1, 0.9, 0.72);
  hips.position.y = 0.94;
  hips.castShadow = true;
  g.add(hips);

  // Куртка
  const torso = new THREE.Mesh(gcap(0.245, 0.34), jacketMat);
  torso.scale.set(1, 1, 0.66);
  torso.position.y = 1.24;
  torso.castShadow = true;
  torso.receiveShadow = true;
  g.add(torso);

  if (stripe) {
    const st = new THREE.Mesh(gcap(0.255, 0.05), cmat(stripe));
    st.scale.set(1, 1, 0.7);
    st.position.y = 1.3;
    g.add(st);
  }

  const mkArm = (x) => {
    const grp = new THREE.Group();
    grp.position.set(x, 1.52, 0);
    const arm = new THREE.Mesh(gcap(0.072, 0.42), jacketMat);
    arm.position.y = -0.3;
    arm.castShadow = true;
    grp.add(arm);
    const hand = new THREE.Mesh(sphGeo, skinMat);
    hand.scale.setScalar(0.075);
    hand.position.y = -0.63;
    grp.add(hand);
    return grp;
  };
  const armL = mkArm(-0.31);
  const armR = mkArm(0.31);
  g.add(armL, armR);

  // Шея и голова
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), skinMat);
  neck.position.y = 1.62;
  g.add(neck);

  const head = new THREE.Mesh(sphGeo, skinMat);
  head.scale.set(0.165, 0.19, 0.175);
  head.position.y = 1.77;
  head.castShadow = true;
  g.add(head);

  // Волосы: шапка сверху и сзади
  const hairMat = cmat(hair);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.178, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
  hairTop.scale.set(0.98, 1.02, 1.0);
  hairTop.position.y = 1.78;
  hairTop.rotation.x = -0.18;
  hairTop.castShadow = true;
  g.add(hairTop);
  const hairBack = new THREE.Mesh(sphGeo, hairMat);
  hairBack.scale.set(0.15, 0.14, 0.1);
  hairBack.position.set(0, 1.74, -0.1);
  g.add(hairBack);

  // Глаза и брови
  const eyeMat = cmat('#1b1b1b');
  for (const x of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(sphGeo, eyeMat);
    eye.scale.set(0.022, 0.026, 0.016);
    eye.position.set(x, 1.79, 0.158);
    g.add(eye);
    const brow = new THREE.Mesh(gbox(0.05, 0.012, 0.015), hairMat);
    brow.position.set(x, 1.835, 0.16);
    g.add(brow);
  }
  const nose = new THREE.Mesh(gbox(0.035, 0.05, 0.04), skinMat);
  nose.position.set(0, 1.755, 0.172);
  g.add(nose);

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
