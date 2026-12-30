import { BLOCK, GRID_MIN, GRID_MAX, mapBuildings, mapParks } from './city.js';

const $ = (id) => document.getElementById(id);

function pct(v) {
  return Math.max(0, Math.min(100, v));
}

export class UI {
  constructor() {
    this.hud = $('hud');
    this.money = $('money');
    this.objTitle = $('objTitle');
    this.objText = $('objText');
    this.healthFill = $('healthFill');
    this.carRow = $('carRow');
    this.carName = $('carName');
    this.carFill = $('carFill');
    this.speedo = $('speedo');
    this.speedNum = $('speedNum');
    this.speedCar = $('speedCar');
    this.hint = $('hint');
    this.subtitle = $('subtitle');
    this.subWho = $('subWho');
    this.subText = $('subText');
    this.banner = $('banner');
    this.bannerTitle = $('bannerTitle');
    this.bannerText = $('bannerText');
    this.cut = $('cutscene');
    this.csWho = $('csWho');
    this.csLine = $('csLine');
    this.menu = $('menu');
    this.pauseScreen = $('pause');
    this.end = $('end');
    this.fade = $('fade');
    this.minimap = $('minimap');
    this.mctx = this.minimap.getContext('2d');
    this.bannerT = 0;
    this._hint = null;
  }

  toggle(el, on) {
    el.classList.toggle('hidden', !on);
  }

  showHud(on) {
    this.toggle(this.hud, on);
  }

  showMenu(on) {
    this.toggle(this.menu, on);
  }

  showPause(on) {
    this.toggle(this.pauseScreen, on);
  }

  showEnd(on) {
    this.toggle(this.end, on);
  }

  showCutscene(on) {
    this.toggle(this.cut, on);
    if (!on) this.setCutsceneLine('', '');
  }

  setMoney(v) {
    this.money.textContent = '$' + Math.floor(v).toLocaleString('ru-RU');
  }

  setHealth(p) {
    this.healthFill.style.width = pct(p) + '%';
  }

  setCarBar(name, intact) {
    this.toggle(this.carRow, true);
    this.carName.textContent = name;
    this.carFill.style.width = pct(intact) + '%';
  }

  hideCarBar() {
    this.toggle(this.carRow, false);
  }

  setSpeed(kmh, name) {
    this.speedNum.textContent = String(Math.round(kmh));
    this.speedCar.textContent = name;
  }

  showSpeedo(on) {
    this.toggle(this.speedo, on);
  }

  setObjective(title, text) {
    if (title !== undefined) this.objTitle.textContent = title;
    if (text !== undefined) this.objText.textContent = text;
  }

  setHint(html) {
    if (html === this._hint) return;
    this._hint = html;
    if (!html) {
      this.hint.classList.remove('show');
      return;
    }
    this.hint.innerHTML = html;
    this.hint.classList.add('show');
  }

  setSubtitle(who, text) {
    this.subWho.textContent = who;
    this.subText.textContent = text;
    this.toggle(this.subtitle, true);
  }

  hideSubtitle() {
    this.toggle(this.subtitle, false);
  }

  setCutsceneLine(who, text) {
    this.csWho.textContent = who || '';
    this.csLine.textContent = text || '';
  }

  setBanner(kind, title, text, dur = 3.5) {
    this.banner.className = kind;
    this.bannerTitle.textContent = title;
    this.bannerText.textContent = text || '';
    this.bannerT = dur;
  }

  hideBanner() {
    this.bannerT = 0;
    this.banner.classList.add('hidden');
  }

  tickBanner(dt) {
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.banner.classList.add('hidden');
    }
  }

  fadeThen(fn, ms = 460) {
    this.fade.classList.add('on');
    window.setTimeout(() => {
      try {
        fn();
      } finally {
        this.fade.classList.remove('on');
      }
    }, ms);
  }

  // Карта города и метки
  drawMinimap(px, pz, ph, marker, extras) {
    const ctx = this.mctx;
    const S = 190;
    const RANGE = 236;
    const PAD = 6;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = '#1a2129';
    ctx.fillRect(0, 0, S, S);
    const sc = (S - PAD * 2) / (RANGE * 2);
    const X = (x) => S / 2 + x * sc;
    const Z = (z) => S / 2 + z * sc;

    ctx.fillStyle = '#242c36';
    for (let bx = GRID_MIN; bx < GRID_MAX; bx++) {
      for (let bz = GRID_MIN; bz < GRID_MAX; bz++) {
        const cx = (bx + 0.5) * BLOCK;
        const cz = (bz + 0.5) * BLOCK;
        ctx.fillRect(X(cx - 28), Z(cz - 28), 56 * sc, 56 * sc);
      }
    }
    ctx.fillStyle = '#2e5b36';
    for (const p of mapParks) ctx.fillRect(X(p.x - 25), Z(p.z - 25), 50 * sc, 50 * sc);

    ctx.fillStyle = '#4b5563';
    for (let r = GRID_MIN; r <= GRID_MAX; r++) {
      const c = r * BLOCK;
      ctx.fillRect(X(c - 8), Z(-224), 16 * sc, 448 * sc);
      ctx.fillRect(X(-224), Z(c - 8), 448 * sc, 16 * sc);
    }

    ctx.fillStyle = '#3f4b5c';
    for (const b of mapBuildings) ctx.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), b.w * sc, b.d * sc);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X(-224), Z(-224), 448 * sc, 448 * sc);

    if (extras) {
      for (const e of extras) {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(X(e.x), Z(e.z), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (marker) {
      const t = performance.now() / 300;
      const r = 6 + Math.sin(t) * 1.8;
      ctx.fillStyle = 'rgba(255,207,77,0.22)';
      ctx.beginPath();
      ctx.arc(X(marker.x), Z(marker.z), r + 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffcf4d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(marker.x), Z(marker.z), r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(X(marker.x), Z(marker.z), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // стрелка игрока
    ctx.save();
    ctx.translate(X(px), Z(pz));
    ctx.rotate(Math.PI - ph);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#101318';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 9px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('С', S / 2, 11);
  }
}
