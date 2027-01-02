import * as THREE from 'three';
import './style.css';
import { createCity, resolveCircleWorld, insideBuilding, LIMIT, BLOCK, LANE } from './city.js';
import { Car, collideCars } from './vehicles.js';
import { Player, createHuman, animateHuman } from './characters.js';
import { TrafficSystem, driveBot } from './traffic.js';
import { UI } from './ui.js';
import { AudioSys } from './audio.js';
import { MissionManager } from './missions.js';
import { clamp, damp, dampAngle } from './util.js';

const ACTOR_LOOKS = {
  alex: { jacket: '#7a4326', pants: '#2b3442', shoes: '#141518', hair: '#1c1511', skin: '#e3b48d' },
  lena: { jacket: '#3f7d5a', pants: '#2a2f3a', shoes: '#1a1a1e', hair: '#5a3a22', skin: '#e8bd97', stripe: '#e8e2d2' },
  marlow: { jacket: '#7a6045', pants: '#33302c', shoes: '#1b1a18', hair: '#b9b3a8', skin: '#d9a988', stripe: '#4a3a2a' },
  vera: { jacket: '#a8323e', pants: '#2a2c35', shoes: '#1a1a1e', hair: '#3a2418', skin: '#eac09a', stripe: '#1c1c22' },
  dino: { jacket: '#e0b02a', pants: '#2b2f38', shoes: '#151517', hair: '#141210', skin: '#c9936b', stripe: '#1c1c1c' },
  kane: { jacket: '#1e1e28', pants: '#16161c', shoes: '#0f0f12', hair: '#9a9a9c', skin: '#d8a888', stripe: '#8a1c1c' },
};

class Game {
  constructor() {
    this.container = document.getElementById('app');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 1400);

    // Карта окружения: мягкие отражения на машинах, стёклах и металле
    this.scene.environment = this.makeEnvironment();
    this.scene.environmentIntensity = 0.5;

    this.world = createCity(this.scene);
    this.ui = new UI();
    this.audio = new AudioSys();

    this.player = new Player(this.scene);
    this.player.group.visible = false;
    this.playerCar = null;
    this.cars = [];

    this.actors = new Map();
    this.traffic = new TrafficSystem(this.scene);
    this.cars.push(...this.traffic.spawnTraffic({ x: 5.5, z: 38 }));
    this.traffic.spawnWalkers(28);

    this.marker = null;
    this.markerMesh = this.makeMarker();

    this.state = 'menu';
    this.money = 0;
    this.menuAngle = 0.7;
    this.cam = { yaw: Math.PI, pitch: 0.26, lastMouse: -9999 };
    this.keys = new Set();
    this.jumpQueued = false;
    this.dialogue = null;
    this.hurtCool = 0;
    this.elapsed = 0;
    this.currentCutscene = null;

    this.mm = new MissionManager(this);

    this.lastTime = performance.now();
    this.ui.setMoney(0);
    this.bindInput();
    this.bindUi();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  makeEnvironment() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#2a66b8');
    grad.addColorStop(0.42, '#8dc0ef');
    grad.addColorStop(0.5, '#e9f3fb');
    grad.addColorStop(0.54, '#6e737a');
    grad.addColorStop(1, '#2e3238');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    // Солнце
    const sg = g.createRadialGradient(360, 70, 2, 360, 70, 42);
    sg.addColorStop(0, 'rgba(255,244,214,1)');
    sg.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = sg;
    g.fillRect(300, 10, 120, 120);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    tex.dispose();
    return env;
  }

  // ---------- Ввод ----------
  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.onKeyDown(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const canvas = this.renderer.domElement;
    canvas.addEventListener('click', () => {
      if (this.state === 'play') this.lockPointer();
    });
    document.addEventListener('mousemove', (e) => {
      if (this.state !== 'play') return;
      const locked = document.pointerLockElement === canvas;
      if (locked || (e.buttons & 1)) {
        this.cam.yaw -= e.movementX * 0.0024;
        this.cam.pitch = clamp(this.cam.pitch + e.movementY * 0.0022, -0.15, 1.05);
        this.cam.lastMouse = performance.now();
      }
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas && this.state === 'play') this.pause();
    });
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  bindUi() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('btnResume', () => this.resume());
    on('btnNew', () => this.startStory());
    on('btnFree', () => this.startFreeRoam());
    on('btnRestart', () => window.location.reload());
    on('btnMenu', () => this.pause());
    on('btnEndFree', () => this.endToFree());
    on('btnEndMenu', () => window.location.reload());
  }

  lockPointer() {
    const el = this.renderer.domElement;
    if (document.pointerLockElement === el) return;
    try {
      if (!el.requestPointerLock) return;
      const p = el.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (err) {
      /* захват мыши недоступен — работает перетаскивание */
    }
  }

  onKeyDown(code) {
    if (code === 'Escape') {
      if (this.state === 'cutscene') {
        this.skipCutscene();
        return;
      }
      if (this.state === 'play') {
        this.pause();
        return;
      }
      if (this.state === 'paused') {
        this.resume();
        return;
      }
    }
    if (this.state === 'cutscene') {
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') this.advanceCutscene();
      return;
    }
    if (this.state !== 'play') return;
    if (code === 'KeyF') this.toggleCar();
    else if (code === 'KeyH') {
      if (this.player.inCar) this.audio.horn();
    } else if (code === 'KeyR') this.resetCar();
    else if (code === 'Space') {
      if (!this.player.inCar) this.jumpQueued = true;
    }
  }

  // ---------- Машины и игрок ----------
  toggleCar() {
    if (this.player.inCar) {
      this.dismount();
      return;
    }
    let best = null;
    let bestD = Infinity;
    for (const car of this.cars) {
      const d = Math.hypot(car.pos.x - this.player.pos.x, car.pos.z - this.player.pos.z);
      if (d < car.spec.length * 0.5 + 2.0 && d < bestD) {
        bestD = d;
        best = car;
      }
    }
    if (best) this.enterCar(best);
  }

  enterCar(car) {
    this.player.inCar = car;
    car.driver = 'player';
    car.bot = null;
    this.playerCar = car;
    this.player.group.visible = false;
    this.dialogue = null;
    this.ui.hideSubtitle();
    this.cam.yaw = car.h;
    this.audio.blip();
    this.ui.setHint(null);
  }

  dismount() {
    const car = this.player.inCar;
    if (!car) return;
    const fx = Math.sin(car.h);
    const fz = Math.cos(car.h);
    const lx = Math.cos(car.h);
    const lz = -Math.sin(car.h);
    const off = car.spec.width / 2 + 0.9;
    const back = car.spec.length / 2 + 0.9;
    const spots = [
      [lx * off, lz * off],
      [-lx * off, -lz * off],
      [-fx * back, -fz * back],
      [fx * (back + 0.2), fz * (back + 0.2)],
    ];
    let placed = false;
    for (const [ox, oz] of spots) {
      const x = car.pos.x + ox;
      const z = car.pos.z + oz;
      if (!insideBuilding(x, z, 0.6) && Math.abs(x) < LIMIT - 1 && Math.abs(z) < LIMIT - 1) {
        this.player.place(x, z, car.h);
        placed = true;
        break;
      }
    }
    if (!placed) this.player.place(car.pos.x + lx * 2.6, car.pos.z + lz * 2.6, car.h);
    car.driver = null;
    this.playerCar = null;
    this.player.inCar = null;
    this.player.group.visible = true;
    animateHuman(this.player.group, 0, 0);
  }

  teleportPlayer(x, z, h) {
    if (this.player.inCar) this.dismount();
    this.player.place(x, z, h);
    this.player.group.visible = true;
    this.dialogue = null;
    this.ui.hideSubtitle();
    this.cam.yaw = h;
    this.cam.pitch = 0.26;
    this.cam.lastMouse = -9999;
  }

  resetCar() {
    const car = this.playerCar;
    if (!car) return;
    const nx = Math.round(car.pos.x / BLOCK) * BLOCK;
    const nz = Math.round(car.pos.z / BLOCK) * BLOCK;
    if (Math.abs(car.pos.x - nx) < Math.abs(car.pos.z - nz)) {
      if (Math.cos(car.h) >= 0) {
        car.pos.x = nx - LANE;
        car.h = 0;
      } else {
        car.pos.x = nx + LANE;
        car.h = Math.PI;
      }
      car.pos.z = clamp(car.pos.z, -LIMIT + 6, LIMIT - 6);
    } else {
      if (Math.sin(car.h) >= 0) {
        car.pos.z = nz + LANE;
        car.h = Math.PI / 2;
      } else {
        car.pos.z = nz - LANE;
        car.h = -Math.PI / 2;
      }
      car.pos.x = clamp(car.pos.x, -LIMIT + 6, LIMIT - 6);
    }
    car.stop();
    car.sync();
    this.cam.yaw = car.h;
    this.audio.blip();
  }

  spawnCar(type, color, x, z, h, opts = {}) {
    const car = new Car(type, color, x, z, h);
    car.temp = !!opts.temp;
    this.scene.add(car.group);
    this.cars.push(car);
    return car;
  }

  removeCar(car) {
    if (this.player.inCar === car) this.dismount();
    this.scene.remove(car.group);
    const i = this.cars.indexOf(car);
    if (i >= 0) this.cars.splice(i, 1);
  }

  clearTempCars() {
    if (this.player.inCar && this.player.inCar.temp) this.dismount();
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (!c.temp) continue;
      if (this.player.inCar === c) this.dismount();
      this.scene.remove(c.group);
      this.cars.splice(i, 1);
    }
  }

  // ---------- Метка цели ----------
  makeMarker() {
    const g = new THREE.Group();
    this.markerRingMat = new THREE.MeshBasicMaterial({
      color: '#ffcf4d',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1, 13, 28, 1, true), this.markerRingMat);
    col.position.y = 6.5;
    const discMat = new THREE.MeshBasicMaterial({ color: '#ffcf4d', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.98, 36), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.07;
    g.add(col, disc);
    g.visible = false;
    this.scene.add(g);
    return g;
  }

  setMarker(m) {
    this.marker = m;
    const r = m.r || 6;
    this.markerMesh.visible = true;
    this.markerMesh.position.set(m.x, 0, m.z);
    this.markerMesh.scale.set(r, 1, r);
  }

  clearMarker() {
    this.marker = null;
    this.markerMesh.visible = false;
  }

  // ---------- Актёры и кат-сцены ----------
  getActorMesh(name) {
    if (name === 'alex') return this.player.group;
    if (!this.actors.has(name)) {
      const mesh = createHuman(ACTOR_LOOKS[name] || {});
      mesh.visible = false;
      this.scene.add(mesh);
      this.actors.set(name, mesh);
    }
    return this.actors.get(name);
  }

  showActor(name, x, z, h) {
    const m = this.getActorMesh(name);
    m.visible = true;
    m.position.set(x, 0, z);
    m.rotation.y = h;
    animateHuman(m, 0, 0);
  }

  hideActor(name) {
    if (name === 'alex') return;
    const m = this.actors.get(name);
    if (m) m.visible = false;
  }

  hideActors() {
    for (const [name, mesh] of this.actors) {
      if (name !== 'alex') mesh.visible = false;
    }
  }

  playCutscene(def, onDone) {
    this.hideActors();
    for (const name of Object.keys(def.actors)) {
      const a = def.actors[name];
      const mesh = this.getActorMesh(name);
      mesh.visible = true;
      mesh.position.set(a.x, 0, a.z);
      mesh.rotation.y = a.h;
      animateHuman(mesh, 0, 0);
    }
    this.state = 'cutscene';
    this.currentCutscene = { def, onDone, index: 0 };
    this.dialogue = null;
    this.ui.hideSubtitle();
    this.ui.hideBanner();
    this.ui.setHint(null);
    this.ui.showHud(false);
    this.ui.showCutscene(true);
    this.audio.updateEngine(0, false);
    this.audio.setSiren(false);
    this.applyCutsceneLine();
  }

  applyCutsceneLine() {
    const cs = this.currentCutscene;
    if (!cs) return;
    const line = cs.def.lines[cs.index];
    const C = cs.def.center;
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(C.x + line.cam[0], line.cam[1], C.z + line.cam[2]);
    this.camera.lookAt(C.x + line.look[0], line.look[1], C.z + line.look[2]);
    this.ui.setCutsceneLine(line.who, line.text);
    this.audio.blip();
  }

  advanceCutscene() {
    const cs = this.currentCutscene;
    if (!cs) return;
    cs.index++;
    if (cs.index >= cs.def.lines.length) this.finishCutscene();
    else this.applyCutsceneLine();
  }

  skipCutscene() {
    if (this.currentCutscene) this.finishCutscene();
  }

  finishCutscene() {
    const cs = this.currentCutscene;
    if (!cs) return;
    this.currentCutscene = null;
    this.ui.showCutscene(false);
    this.hideActors();
    if (this.state === 'cutscene') {
      this.state = 'play';
      this.ui.showHud(true);
    }
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    if (cs.onDone) cs.onDone();
  }

  // ---------- Деньги, реплики, баннеры ----------
  addMoney(n) {
    this.money += n;
    this.ui.setMoney(this.money);
  }

  setObjective(text) {
    this.ui.setObjective(undefined, text);
  }

  startDialogue(who, text, dur = 4.5) {
    this.dialogue = { t: dur };
    this.ui.setSubtitle(who, text);
  }

  fadeThen(fn, ms) {
    this.ui.fadeThen(fn, ms);
  }

  // ---------- Сценарии игры ----------
  startStory(skipIntro = false) {
    this.audio.init();
    this.ui.showEnd(false);
    this.ui.showPause(false);
    this.ui.hideBanner();
    this.hideActors();
    this.player.health = 100;
    this.money = 150;
    this.ui.setMoney(this.money);
    this.player.group.visible = true;
    this.state = 'play';
    this.ui.showHud(true);
    this.lastTime = performance.now();
    this.mm.startStory(skipIntro);
    this.lockPointer();
  }

  startFreeRoam() {
    this.audio.init();
    this.ui.showEnd(false);
    this.ui.showPause(false);
    this.ui.hideBanner();
    this.hideActors();
    this.player.health = 100;
    this.money = 150;
    this.ui.setMoney(this.money);
    this.player.group.visible = true;
    this.state = 'play';
    this.mm.startFreeRoam(true);
    this.ui.showHud(true);
    this.lastTime = performance.now();
    this.lockPointer();
  }

  endToFree() {
    this.ui.showEnd(false);
    this.ui.showHud(true);
    this.hideActors();
    this.state = 'play';
    this.mm.startFreeRoam(false);
    this.cam.yaw = this.player.h;
    this.cam.pitch = 0.26;
    this.cam.lastMouse = -9999;
    this.lastTime = performance.now();
    this.lockPointer();
  }

  onStoryDone() {
    this.state = 'screen';
    this.ui.showHud(false);
    this.ui.showEnd(true);
    this.audio.updateEngine(0, false);
    this.audio.setSiren(false);
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  }

  pause() {
    if (this.state !== 'play') return;
    this.state = 'paused';
    this.keys.clear();
    this.ui.showPause(true);
    this.audio.updateEngine(0, false);
    this.audio.setSiren(false);
    if (document.pointerLockElement === this.renderer.domElement && document.exitPointerLock) document.exitPointerLock();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'play';
    this.ui.showPause(false);
    this.lastTime = performance.now();
    this.audio.init();
    this.lockPointer();
  }

  restartMission() {
    this.mm.phase = 'restarting';
    this.dialogue = null;
    this.ui.hideSubtitle();
    this.ui.setHint(null);
    this.audio.setSiren(false);
    this.fadeThen(() => {
      this.player.health = 100;
      this.audio.init();
      this.mm.beginIntro(this.mm.index, false);
    });
  }

  knockout() {
    if (this.mm.phase === 'play') {
      this.mm.fail('Алекс без сознания');
      return;
    }
    this.player.health = 100;
    this.teleportPlayer(4.8, 40, 0);
    this.ui.setBanner('fail', 'ТЫ ВЫРУБЛЕН', 'Алекс очнулся у гаража', 2.5);
  }

  // ---------- Игровой цикл ----------
  frame(now) {
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0.0001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    if (this.state === 'menu') this.updateMenu(dt);
    else if (this.state === 'play') this.updatePlay(dt);
    else if (this.state === 'cutscene') this.updateCutscene(dt);
    this.world.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }

  updateMenu(dt) {
    this.menuAngle += dt * 0.04;
    const r = 225;
    this.camera.fov = 55;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(Math.cos(this.menuAngle) * r, 82, Math.sin(this.menuAngle) * r);
    this.camera.lookAt(0, 6, 0);
  }

  updateCutscene() {
    // сцена статична: камера и актёры стоят, реплики листаются пробелом
  }

  updatePlay(dt) {
    this.elapsed += dt;
    const k = this.keys;
    const inCar = this.player.inCar;

    // --- игрок / его машина
    if (inCar) {
      const ctrl = {
        throttle: (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0),
        steer: (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) - (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0),
        handbrake: k.has('Space'),
      };
      inCar.move(dt, ctrl);
    } else {
      const move = {
        f: (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0),
        s: (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      };
      const run = k.has('ShiftLeft') || k.has('ShiftRight');
      const jump = this.jumpQueued;
      this.jumpQueued = false;
      this.player.update(dt, move, this.cam.yaw, run, jump);
    }

    // --- остальные машины
    for (const car of this.cars) {
      if (car === inCar) continue;
      let ctrl = { throttle: 0, steer: 0, handbrake: false };
      if (car.bot && car.driver === 'ai') ctrl = driveBot(car, car.bot, dt, this.cars);
      car.move(dt, ctrl);
    }

    // --- столкновения машин
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const reach = (a.spec.length + b.spec.length) * 0.5 + 1.5;
        if (dx * dx + dz * dz > reach * reach) continue;
        const impact = collideCars(a, b);
        if (impact > 4) {
          const important =
            a === this.playerCar || b === this.playerCar || (a.bot && a.bot.kind !== 'traffic') || (b.bot && b.bot.kind !== 'traffic');
          if (important) {
            this.applyCrashDamage(a, impact);
            this.applyCrashDamage(b, impact);
          }
          const ppos = inCar ? inCar.pos : this.player.pos;
          if (impact > 7 && (a === this.playerCar || b === this.playerCar || Math.hypot(a.pos.x - ppos.x, a.pos.z - ppos.z) < 22)) {
            this.audio.crash(Math.min(1, impact / 20));
          }
        }
      }
    }

    // --- пешеходы
    this.traffic.updateWalkers(dt, this.cars);

    // --- игрок на ногах: выталкивание из машин
    if (this.hurtCool > 0) this.hurtCool -= dt;
    if (!inCar) {
      const pp = this.player.pos;
      for (const car of this.cars) {
        const fx = Math.sin(car.h);
        const fz = Math.cos(car.h);
        const rr = car.spec.width * 0.5 + 0.45;
        for (const o of [-0.3, 0, 0.3]) {
          const cx = car.pos.x + fx * o * car.spec.length;
          const cz = car.pos.z + fz * o * car.spec.length;
          const ex = pp.x - cx;
          const ez = pp.z - cz;
          const d2 = ex * ex + ez * ez;
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2) || 0.01;
            const push = rr - d;
            pp.x += (ex / d) * push;
            pp.z += (ez / d) * push;
            if (car.speed > 7 && this.hurtCool <= 0) {
              this.hurtCool = 1.1;
              this.player.health = Math.max(0, this.player.health - 14);
              this.audio.crash(0.5);
              if (this.player.health <= 0) {
                this.knockout();
                if (this.state !== 'play') return;
              }
            }
          }
        }
      }
      resolveCircleWorld(pp, 0.42);
      this.player.sync();
    }

    // --- задания
    this.mm.update(dt);
    if (this.state !== 'play') return;

    // --- пульсация метки
    if (this.marker) {
      this.markerMesh.rotation.y += dt * 0.7;
      this.markerRingMat.opacity = 0.3 + 0.13 * Math.sin(this.elapsed * 4);
    }

    // --- камера
    this.updateCamera(dt);

    // --- звук
    const sp01 = inCar ? clamp(Math.abs(inCar.vF) / inCar.spec.maxSpeed, 0, 1) : 0;
    this.audio.updateEngine(sp01, !!inCar);
    const ref = inCar ? inCar.pos : this.player.pos;
    let siren = false;
    for (const c of this.cars) {
      if (c.type === 'police' && c.bot && c.driver === 'ai' && Math.hypot(c.pos.x - ref.x, c.pos.z - ref.z) < 140) {
        siren = true;
        break;
      }
    }
    this.audio.setSiren(siren);
    this.audio.tick();

    // --- тень солнца следует за игроком
    this.world.sun.position.set(ref.x + 90, 150, ref.z + 60);
    this.world.sun.target.position.set(ref.x, 0, ref.z);
    this.world.sun.target.updateMatrixWorld();

    // --- интерфейс
    this.updateHud(dt);
  }

  applyCrashDamage(car, impact) {
    if (car.cool > 0) return;
    const factor = car === this.playerCar ? 1.6 : 2.2;
    car.intact = Math.max(0, car.intact - (impact - 4) * factor);
    car.cool = 0.1;
  }

  updateHud(dt) {
    this.ui.tickBanner(dt);
    if (this.dialogue) {
      this.dialogue.t -= dt;
      if (this.dialogue.t <= 0) {
        this.dialogue = null;
        this.ui.hideSubtitle();
      }
    }
    this.ui.setHealth(this.player.health);

    const car = this.player.inCar;
    if (car) {
      this.ui.showSpeedo(true);
      this.ui.setSpeed(Math.abs(car.vF) * 3.6, car.spec.name);
      this.ui.setCarBar(car.spec.name, car.intact);
      this.ui.setHint(Math.abs(car.vF) < 2.5 ? '<kbd>F</kbd>Выйти из машины' : null);
    } else {
      this.ui.showSpeedo(false);
      this.ui.hideCarBar();
      let near = null;
      let bd = Infinity;
      for (const c of this.cars) {
        const d = Math.hypot(c.pos.x - this.player.pos.x, c.pos.z - this.player.pos.z);
        if (d < c.spec.length * 0.5 + 2.0 && d < bd) {
          bd = d;
          near = c;
        }
      }
      this.ui.setHint(near ? `<kbd>F</kbd>Сесть в машину · ${near.spec.name}` : null);
    }

    const viewer = car || this.player;
    const extras = [];
    for (const c of this.cars) {
      if (c.bot && (c.bot.kind === 'chase' || c.bot.kind === 'flee')) extras.push({ x: c.pos.x, z: c.pos.z, color: '#ff5a5a' });
    }
    this.ui.drawMinimap(viewer.pos.x, viewer.pos.z, viewer.h, this.marker, extras);
  }

  updateCamera(dt) {
    const cam = this.cam;
    const inCar = this.player.inCar;
    const now = performance.now();
    let tx;
    let ty;
    let tz;
    let dist;
    let fovTarget;

    if (inCar) {
      if (now - cam.lastMouse > 1300 && inCar.speed > 2) cam.yaw = dampAngle(cam.yaw, inCar.h, 3.2, dt);
      tx = inCar.pos.x;
      ty = 1.5;
      tz = inCar.pos.z;
      dist = 9.6 + clamp(inCar.speed / inCar.spec.maxSpeed, 0, 1) * 2.2;
      fovTarget = 62 + clamp(inCar.speed / inCar.spec.maxSpeed, 0, 1) * 10;
    } else {
      tx = this.player.pos.x;
      ty = 1.55 + this.player.y * 0.6;
      tz = this.player.pos.z;
      dist = 5.6;
      fovTarget = 62;
    }

    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const dx = Math.sin(cam.yaw) * cp;
    const dz = Math.cos(cam.yaw) * cp;

    // камера не заходит в здания
    if (!inCar) {
      for (let t = 0.3; t <= 1.001; t += 0.14) {
        const sx = tx - dx * dist * t;
        const sz = tz - dz * dist * t;
        if (insideBuilding(sx, sz, 0.5)) {
          dist = dist * Math.max(0.3, t - 0.14);
          break;
        }
      }
    }

    this.camera.position.set(tx - dx * dist, Math.max(0.7, ty + sp * dist), tz - dz * dist);
    this.camera.lookAt(tx, ty + 0.35, tz);
    this.camera.fov = damp(this.camera.fov, fovTarget, 3, dt);
    this.camera.updateProjectionMatrix();
  }
}

const game = new Game();
window.__PA = game;
// Игра стартует сразу после загрузки страницы: задание 1 без вступительного ролика.
game.startStory(true);
