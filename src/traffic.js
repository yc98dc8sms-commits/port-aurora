import * as THREE from 'three';
import { BLOCK, LANE, GRID_MIN, GRID_MAX, resolveCircleWorld } from './city.js';
import { Car, CAR_COLORS, randomCarType } from './vehicles.js';
import { createHuman, animateHuman } from './characters.js';
import { clamp, wrapAngle, rand, pick, randInt } from './util.js';

const DIRS = [
  { di: 1, dj: 0 },
  { di: 0, dj: 1 },
  { di: -1, dj: 0 },
  { di: 0, dj: -1 },
];

function clampNode(v) {
  return Math.max(GRID_MIN, Math.min(GRID_MAX, v));
}

function neighbors(node) {
  const out = [];
  for (const d of DIRS) {
    const i = node.i + d.di;
    const j = node.j + d.dj;
    if (i >= GRID_MIN && i <= GRID_MAX && j >= GRID_MIN && j <= GRID_MAX) out.push({ i, j });
  }
  return out;
}

// Выбор следующего узла на перекрёстке
function chooseNext(car, bot) {
  const prev = bot.prev;
  const cur = bot.next;
  const stepI = cur.i - prev.i;
  const stepJ = cur.j - prev.j;

  if (bot.kind === 'traffic' && bot.loop) {
    bot.loopIdx = (bot.loopIdx + 1) % bot.loop.length;
    const nn = bot.loop[bot.loopIdx];
    bot.prev = { i: cur.i, j: cur.j };
    bot.next = { i: nn.i, j: nn.j };
    return;
  }

  const options = neighbors(cur).filter((n) => !(n.i === prev.i && n.j === prev.j));
  if (!options.length) {
    bot.prev = { i: cur.i, j: cur.j };
    bot.next = { i: prev.i, j: prev.j };
    return;
  }

  let chosen = null;
  if (bot.kind === 'traffic') {
    const straight = options.find((n) => n.i - cur.i === stepI && n.j - cur.j === stepJ);
    if (straight && Math.random() < 0.62) chosen = straight;
    else chosen = pick(options);
  } else {
    const t = bot.getTarget();
    const ti = clampNode(Math.round(t.x / BLOCK));
    const tj = clampNode(Math.round(t.z / BLOCK));
    let bestScore = bot.kind === 'flee' ? -Infinity : Infinity;
    for (const n of options) {
      const isStraight = n.i - cur.i === stepI && n.j - cur.j === stepJ;
      const md = Math.abs(n.i - ti) + Math.abs(n.j - tj);
      const noise = rand(0, 1.4);
      const score = bot.kind === 'flee' ? md - (isStraight ? 0 : 1.0) + noise : md + (isStraight ? 0 : 0.8) + noise;
      if (bot.kind === 'flee' ? score > bestScore : score < bestScore) {
        bestScore = score;
        chosen = n;
      }
    }
  }

  bot.prev = { i: cur.i, j: cur.j };
  bot.next = { i: chosen.i, j: chosen.j };
}

// Автопилот: едет по полосе к целевому узлу
export function driveBot(car, bot, dt, cars) {
  const nx = bot.next.i * BLOCK;
  const nz = bot.next.j * BLOCK;
  if (Math.hypot(car.pos.x - nx, car.pos.z - nz) < 8.5) chooseNext(car, bot);

  const fi = bot.next.i - bot.prev.i;
  const fj = bot.next.j - bot.prev.j;
  // правая сторона движения
  const rx = -fj;
  const rz = fi;
  const tx = bot.next.i * BLOCK + rx * LANE;
  const tz = bot.next.j * BLOCK + rz * LANE;

  const dx = tx - car.pos.x;
  const dz = tz - car.pos.z;
  const desired = Math.atan2(dx, dz);
  const diff = wrapAngle(desired - car.h);
  let steer = clamp(diff * 2.6, -1, 1);

  let wantSpeed = bot.cruise;
  const ad = Math.abs(diff);
  if (ad > 0.5) wantSpeed = Math.min(wantSpeed, 8.5);
  if (ad > 1.2) wantSpeed = Math.min(wantSpeed, 5.5);

  const fx = Math.sin(car.h);
  const fz = Math.cos(car.h);

  // проверка препятствия впереди
  let blocked = false;
  if (bot.kind !== 'flee') {
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o === car) continue;
      const ex = o.pos.x - car.pos.x;
      const ez = o.pos.z - car.pos.z;
      if (ex * ex + ez * ez > 90) continue;
      const fwd = ex * fx + ez * fz;
      if (fwd < 1.8 || fwd > 8.2) continue;
      const lat = Math.abs(ex * -fz + ez * fx);
      if (lat < 1.85) {
        blocked = true;
        break;
      }
    }
  }

  let throttle = 0;
  if (bot.reverse > 0) {
    bot.reverse -= dt;
    throttle = -1;
    steer = -steer;
  } else if (blocked && car.vF < 9) {
    throttle = car.vF > 1.5 ? -0.8 : 0;
  } else if (bot.forceStop) {
    throttle = car.vF > 0.5 ? -1 : 0;
  } else {
    if (car.vF < wantSpeed - 0.5) throttle = 1;
    else if (car.vF > wantSpeed + 1.5) throttle = -0.5;
    else throttle = 0.25;
  }

  // застревание
  if (Math.abs(car.vF) < 0.6 && !blocked) bot.stuck = (bot.stuck || 0) + dt;
  else bot.stuck = 0;
  if (bot.stuck > 2.2) {
    bot.reverse = 0.9;
    bot.stuck = 0;
  }

  return { throttle, steer, handbrake: false };
}

// ----- Уличное движение и пешеходы -----
const LOOPS = [
  { i0: -3, j0: -3, i1: 3, j1: 3, n: 6 },
  { i0: -2, j0: -2, i1: 2, j1: 2, n: 4 },
  { i0: -1, j0: -1, i1: 1, j1: 1, n: 3 },
  { i0: -3, j0: -2, i1: 0, j1: 2, n: 3 },
  { i0: 0, j0: -3, i1: 2, j1: 1, n: 3 },
  { i0: -2, j0: 0, i1: 3, j1: 3, n: 3 },
  { i0: -3, j0: -3, i1: 1, j1: 0, n: 3 },
];

const WALKER_PALETTES = [
  { jacket: '#3a5f8f', pants: '#23272e', hair: '#2a1d14' },
  { jacket: '#8f3a3a', pants: '#2e2a34', hair: '#3b2a1c' },
  { jacket: '#3f7d5a', pants: '#262b33', hair: '#1d1712' },
  { jacket: '#c9a23a', pants: '#2b2f38', hair: '#4a3320' },
  { jacket: '#7a5aa0', pants: '#22262e', hair: '#1a1512' },
  { jacket: '#d0d4da', pants: '#3a4150', hair: '#5a4630' },
  { jacket: '#2f8f8f', pants: '#2c3038', hair: '#241a12' },
  { jacket: '#6b4a3a', pants: '#252a33', hair: '#120f0d' },
  { jacket: '#b55d8a', pants: '#2a2e39', hair: '#3a2618' },
];
const SKINS = ['#e0b08a', '#c98f66', '#f0c8a0', '#9a6a48', '#d9a37a'];
const HAIRS = ['#1d1712', '#2a1d14', '#3b2a1c', '#5a4630', '#120f0d', '#6b6258'];

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.walkers = [];
  }

  spawnTraffic(playerPos) {
    const cars = [];
    for (const loop of LOOPS) {
      const nodes = [
        { i: loop.i0, j: loop.j0 },
        { i: loop.i1, j: loop.j0 },
        { i: loop.i1, j: loop.j1 },
        { i: loop.i0, j: loop.j1 },
      ];
      for (let k = 0; k < loop.n; k++) {
        const e = k % 4;
        const prev = nodes[e];
        const next = nodes[(e + 1) % 4];
        const fi = next.i - prev.i;
        const fj = next.j - prev.j;
        const edgeLen = BLOCK * Math.hypot(fi, fj);
        const t = rand(0.08, 0.72) * edgeLen;
        const rx = -Math.sign(fj);
        const rz = Math.sign(fi);
        const x = prev.i * BLOCK + Math.sign(fi) * t + rx * LANE;
        const z = prev.j * BLOCK + Math.sign(fj) * t + rz * LANE;
        if (Math.hypot(x - playerPos.x, z - playerPos.z) < 26) continue;
        const type = randomCarType();
        const car = new Car(type, pick(CAR_COLORS[type]), x, z, Math.atan2(Math.sign(fi), Math.sign(fj)));
        car.driver = 'ai';
        car.traffic = true;
        car.bot = {
          kind: 'traffic',
          loop: nodes,
          loopIdx: (e + 1) % 4,
          prev: { i: prev.i, j: prev.j },
          next: { i: next.i, j: next.j },
          cruise: rand(10.5, 14),
          stuck: 0,
          reverse: 0,
        };
        this.scene.add(car.group);
        cars.push(car);
      }
    }
    return cars;
  }

  spawnWalkers(count = 28) {
    for (let k = 0; k < count; k++) {
      const bx = randInt(-3, 2);
      const bz = randInt(-3, 2);
      const cx = (bx + 0.5) * BLOCK;
      const cz = (bz + 0.5) * BLOCK;
      const off = 26.2;
      const group = createHuman({
        skin: pick(SKINS),
        jacket: pick(WALKER_PALETTES).jacket,
        pants: pick(WALKER_PALETTES).pants,
        hair: pick(HAIRS),
        shoes: '#141518',
        stripe: Math.random() < 0.3 ? '#e8e2d2' : null,
      });
      this.scene.add(group);
      const corner = randInt(0, 3);
      const corn = [
        [-off, -off],
        [off, -off],
        [off, off],
        [-off, off],
      ];
      const startX = cx + corn[corner][0] + (corner % 2 === 0 ? 1 : -1) * rand(2, off * 1.8);
      const w = {
        group,
        cx,
        cz,
        off,
        corner,
        pos: { x: startX, z: cz + corn[corner][1] },
        h: 0,
        speed: rand(1.15, 1.7),
        phase: rand(0, 6),
        push: { x: 0, z: 0 },
        idle: 0,
      };
      // ставим на ребро периметра
      this.walkerTarget(w);
      w.h = Math.atan2(w.tx - w.pos.x, w.tz - w.pos.z);
      group.position.set(w.pos.x, 0, w.pos.z);
      group.rotation.y = w.h;
      this.walkers.push(w);
    }
  }

  walkerTarget(w) {
    const o = w.off;
    const corn = [
      [-o, -o],
      [o, -o],
      [o, o],
      [-o, o],
    ];
    w.tx = w.cx + corn[w.corner][0];
    w.tz = w.cz + corn[w.corner][1];
  }

  updateWalkers(dt, cars) {
    for (const w of this.walkers) {
      // уступаем машинам
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        if (c.speed < 3) continue;
        const ex = w.pos.x - c.pos.x;
        const ez = w.pos.z - c.pos.z;
        const d2 = ex * ex + ez * ez;
        if (d2 < 11) {
          const d = Math.sqrt(d2) || 0.01;
          const push = (3.3 - d) * 0.55;
          w.pos.x += (ex / d) * push;
          w.pos.z += (ez / d) * push;
        }
      }

      const dx = w.tx - w.pos.x;
      const dz = w.tz - w.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.7) {
        w.corner = (w.corner + 1) % 4;
        this.walkerTarget(w);
      } else {
        w.pos.x += (dx / d) * w.speed * dt;
        w.pos.z += (dz / d) * w.speed * dt;
        const targetH = Math.atan2(dx, dz);
        const diff = wrapAngle(targetH - w.h);
        w.h += diff * Math.min(1, dt * 6);
      }
      resolveCircleWorld(w.pos, 0.3);
      w.phase += w.speed * dt * 3.6;
      animateHuman(w.group, w.phase, 0.85);
      w.group.position.set(w.pos.x, 0, w.pos.z);
      w.group.rotation.y = w.h;
    }
  }
}
