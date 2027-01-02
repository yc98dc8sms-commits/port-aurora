// Сюжет, кат-сцены и логика заданий игры «Порт-Аврора»
const PI = Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const MARK = {
  garage: { x: 5.5, z: 36 },
  depot: { x: -108, z: 77.5 },
  hotel: { x: 66.5, z: -36.5 },
  station: { x: 36, z: -138.5 },
  docks: { x: 77.5, z: 180 },
  dealer: { x: 108, z: -76 },
  club: { x: 36, z: 66.5 },
};

// ----- Построение кат-сцен -----
// center — точка сцены; actors — смещения от центра; script — [кто, реплика, на кого камера | 'wide']
function makeCut(center, actors, script) {
  const A = {};
  for (const a of actors) A[a.name] = { x: center.x + a.ox, z: center.z + a.oz, h: a.h };
  const lines = script.map(([who, text, focus]) => {
    const a = focus && focus !== 'wide' ? actors.find((x) => x.name === focus) : null;
    if (!a) return { who, text, cam: [0.4, 2.15, -7.2], look: [0.6, 1.3, 0.4] };
    const fx = Math.sin(a.h);
    const fz = Math.cos(a.h);
    const rx = -Math.cos(a.h);
    const rz = Math.sin(a.h);
    return {
      who,
      text,
      cam: [a.ox + fx * 3.2 + rx * 0.75, 1.62, a.oz + fz * 3.2 + rz * 0.75],
      look: [a.ox, 1.52, a.oz],
    };
  });
  return { center, actors: A, lines };
}

const GARAGE = { x: 5.5, z: 38.5 };
const DEPOT = { x: -108.5, z: 80.5 };
const STATION = { x: 36, z: -136.5 };
const DOCKS = { x: 77.5, z: 177.5 };
const CLUB = { x: 36, z: 64.5 };
const END = { x: 77.5, z: 176.0 };

const ALEX_G = { name: 'alex', ox: -1.3, oz: -0.2, h: 1.5 };

const CS_M1 = makeCut(GARAGE, [ALEX_G, { name: 'lena', ox: 1.9, oz: 0.5, h: -1.5 }], [
  ['ЛЕНА', 'Алекс? Ты правда приехал.', 'wide'],
  ['АЛЕКС', 'Пять лет не был дома. Думал, тут всё изменилось.', 'alex'],
  ['ЛЕНА', 'Гараж «Ренн-Моторс» в долгах. Кейн требует двадцать пять тысяч до конца недели.', 'lena'],
  ['АЛЕКС', 'Значит, найдём работу. Позвони своим.', 'alex'],
  ['ЛЕНА', 'Старик Марлоу из «Аврора-Такси» звонил. Просил, чтобы ты заехал в депо.', 'lena'],
  ['МАРЛОУ', 'Ренн? Это Марлоу, по громкой связи. Гараж ещё дышит? Приезжай в депо, работа есть.', 'alex'],
]);

const CS_M1_OUT = makeCut(DEPOT, [{ name: 'alex', ox: 2.3, oz: -0.3, h: -1.5 }, { name: 'marlow', ox: -2.3, oz: 0.5, h: 1.5 }], [
  ['МАРЛОУ', 'Живой! А я думал, ты уже забыл дорогу домой.', 'marlow'],
  ['АЛЕКС', 'Мне нужна работа, Марлоу.', 'alex'],
  ['МАРЛОУ', 'Такси «Аврора» всегда рада хорошему водителю. Начни с ночной смены.', 'marlow'],
  ['АЛЕКС', 'С чего начнём?', 'alex'],
  ['МАРЛОУ', 'Увидишь. Машина у депо, жди заказ.', 'marlow'],
]);

const CS_M2 = makeCut(DEPOT, [{ name: 'alex', ox: 2.3, oz: -0.3, h: -1.5 }, { name: 'marlow', ox: -2.3, oz: 0.5, h: 1.5 }], [
  ['МАРЛОУ', 'Клиентка — Вера. Ждёт у отеля «Гранд-Порт».', 'marlow'],
  ['АЛЕКС', 'Почему она не вызвала обычное такси?', 'alex'],
  ['МАРЛОУ', 'Потому что ей нужен водитель, который не задаёт вопросов. Такси вон там.', 'marlow'],
]);

const CS_M2_OUT = makeCut(STATION, [{ name: 'alex', ox: 2.3, oz: -0.3, h: -1.5 }, { name: 'vera', ox: -2.3, oz: 0.5, h: 1.5 }], [
  ['ВЕРА', 'Ты водишь лучше, чем о тебе говорят, Ренн.', 'vera'],
  ['АЛЕКС', 'Просто не люблю опаздывать.', 'alex'],
  ['ВЕРА', 'Кейн забрал у твоей сестры больше, чем деньги. У меня есть работа. Сама найду тебя.', 'vera'],
]);

const CS_M3 = makeCut(GARAGE, [ALEX_G, { name: 'lena', ox: 1.9, oz: 0.5, h: -1.5 }], [
  ['ЛЕНА', 'Кейн прислал список. Сначала — ящик в порт. И быстро: его человек Дино уже выехал.', 'lena'],
  ['АЛЕКС', 'Значит, устроим гонку.', 'alex'],
  ['ЛЕНА', 'Фургон у гаража. Не разбей его.', 'lena'],
]);

const CS_M3_OUT = makeCut(DOCKS, [{ name: 'alex', ox: 2.3, oz: -0.3, h: -1.5 }, { name: 'dino', ox: -2.3, oz: 0.4, h: 1.5 }], [
  ['ДИНО', 'Ты опоздал... или это я слишком медленный?', 'dino'],
  ['АЛЕКС', 'Кажется, ты слишком медленный.', 'alex'],
  ['ДИНО', 'Кейн ждёт деньги. Или гараж. Выбирай.', 'dino'],
]);

const CS_M4 = makeCut(GARAGE, [
  { name: 'alex', ox: -1.6, oz: -0.3, h: 1.5 },
  { name: 'dino', ox: 1.9, oz: 0.4, h: -1.5 },
  { name: 'lena', ox: -2.7, oz: 2.3, h: -0.7 },
], [
  ['ДИНО', 'Кейн передаёт привет. Неделя, Ренн. Ни днём позже.', 'dino'],
  ['АЛЕКС', 'Передай Кейну: гараж он не получит.', 'alex'],
  ['ДИНО', 'Посмотрим, как ты заговоришь, когда я вернусь.', 'dino'],
  ['ЛЕНА', 'Он просто так не уедет. Проучи его: тарань его машину, пока не сдастся.', 'lena'],
]);

const csM4Out = (p) =>
  makeCut({ x: p.x, z: p.z }, [{ name: 'alex', ox: 2.3, oz: -0.4, h: -1.5 }, { name: 'dino', ox: -2.3, oz: 0.4, h: 1.5 }], [
    ['ДИНО', 'Хватит! Всё, всё! Я понял!', 'dino'],
    ['АЛЕКС', 'Передай Кейну: я приду сам.', 'alex'],
    ['ДИНО', 'Он сам захочет тебя видеть, Ренн. Поверь.', 'dino'],
  ]);

const CS_M5 = makeCut(GARAGE, [ALEX_G, { name: 'vera', ox: 1.9, oz: 0.5, h: -1.5 }], [
  ['ВЕРА', 'Привет, Ренн. Я была бухгалтером Кейна. Теперь я его должница.', 'vera'],
  ['АЛЕКС', 'Что тебе нужно?', 'alex'],
  ['ВЕРА', 'Спорткар «Аврора ГТ» в салоне «Аврора-Моторс» записан на подставную фирму Кейна. Забери его — и долг сестры уменьшится.', 'vera'],
  ['АЛЕКС', 'Это угон.', 'alex'],
  ['ВЕРА', 'Это справедливость. Только у салона будет охрана. Поторопись.', 'vera'],
]);

const CS_M5_OUT = makeCut(GARAGE, [ALEX_G, { name: 'vera', ox: 1.9, oz: 0.5, h: -1.5 }], [
  ['ВЕРА', 'Блестяще. Кейн в ярости.', 'vera'],
  ['АЛЕКС', 'Значит, всё идёт по плану.', 'alex'],
  ['ВЕРА', 'Он назначил встречу. Клуб «Полночь». Будь осторожен, Ренн.', 'vera'],
]);

const CS_M6 = makeCut(GARAGE, [ALEX_G, { name: 'lena', ox: 1.9, oz: 0.5, h: -1.5 }], [
  ['КЕЙН (по телефону)', 'Алекс Ренн. Ты забрал мою машину.', 'alex'],
  ['АЛЕКС', 'Ты сам предложил сделку, Кейн.', 'alex'],
  ['КЕЙН (по телефону)', 'Приезжай в клуб «Полночь». Один. Иначе твоя сестра не доедет до дома.', 'alex'],
  ['ЛЕНА', 'Алекс, что случилось?', 'lena'],
  ['АЛЕКС', 'Кейн хочет поговорить. Оставайся здесь и запри дверь. Я скоро вернусь.', 'alex'],
  ['ЛЕНА', 'Только вернись, слышишь?', 'lena'],
]);

const CS_CLUB = makeCut(CLUB, [{ name: 'alex', ox: -2.3, oz: 0.2, h: 1.5 }, { name: 'kane', ox: 2.4, oz: 0.5, h: -1.5 }], [
  ['КЕЙН', 'Алекс Ренн. Слава о тебе идёт впереди тебя.', 'kane'],
  ['АЛЕКС', 'Где Лена?', 'alex'],
  ['КЕЙН', 'Я не трогаю семьи, Ренн. Я забираю долги. Или ты докажешь, что умеешь ездить.', 'kane'],
  ['АЛЕКС', 'Гараж останется у Реннов.', 'alex'],
  ['КЕЙН', 'Тогда догони меня. Останови мою машину — и я забуду про долг.', 'kane'],
  ['АЛЕКС', 'Стой!', 'alex'],
]);

const CS_END = makeCut(END, [
  { name: 'alex', ox: 2.4, oz: 0.4, h: -1.6 },
  { name: 'kane', ox: -2.4, oz: 0.6, h: 1.5 },
  { name: 'lena', ox: 4.9, oz: 2.4, h: -2.3 },
  { name: 'vera', ox: -4.6, oz: -1.6, h: 1.0 },
], [
  ['КЕЙН', 'Достаточно. Долг закрыт, Ренн. Гараж твой.', 'kane'],
  ['ПОЛИЦИЯ', 'Полиция! Руки за голову! Кейн, вы арестованы.', 'wide'],
  ['ЛЕНА', 'Алекс! Ты цел?', 'lena'],
  ['АЛЕКС', 'Теперь — да. Поехали домой.', 'alex'],
  ['ВЕРА', 'Спасибо, Ренн. Ты вернул не только гараж.', 'vera'],
]);

// Выезд из машины и кат-сцена
function outro(g, cut, onDone) {
  g.dismount();
  g.clearMarker();
  g.ui.setHint(null);
  g.fadeThen(() => g.playCutscene(cut, onDone));
}

// ----- Задания -----
const M1 = {
  title: 'Возвращение',
  reward: 100,
  intro: CS_M1,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(4.8, 38.2, 0);
    g.spawnCar('sedan', '#2f6f8f', 4.6, 45.5, PI, { temp: true });
    g.setMarker({ x: MARK.depot.x, z: MARK.depot.z, r: 8 });
    return { objective: 'Сядь в машину (F) и доедь до депо «Аврора-Такси»', done: false };
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    const pc = g.playerCar;
    if (pc && dist(pc.pos, MARK.depot) < 8.5) {
      s.done = true;
      g.setObjective('Ты на месте.');
      outro(g, CS_M1_OUT, () => mm.complete());
    }
  },
};

const M2 = {
  title: 'Первый заказ',
  reward: 350,
  intro: CS_M2,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(-106.5, 76.4, PI / 2);
    g.spawnCar('taxi', '#f2c230', -103.2, 76.2, PI / 2, { temp: true });
    g.showActor('vera', MARK.hotel.x, MARK.hotel.z, -PI / 2);
    g.setMarker({ x: MARK.hotel.x, z: MARK.hotel.z, r: 6.5 });
    return { objective: 'Возьми такси «Аврора» и забери Веру у отеля «Гранд-Порт»', picked: false, timer: 0, done: false };
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    const pc = g.playerCar;
    if (!s.picked) {
      if (pc && dist(pc.pos, MARK.hotel) < 6.5 && pc.speed < 4) {
        s.picked = true;
        s.timer = 80;
        g.hideActor('vera');
        g.audio.pickup();
        g.startDialogue('ВЕРА', 'Вокзал, и побыстрее. Поезд через полторы минуты.', 5);
        g.setMarker({ x: MARK.station.x, z: MARK.station.z, r: 8 });
        g.setObjective('Довези Веру до вокзала · осталось 80 с');
      }
      return;
    }
    s.timer -= dt;
    g.setObjective(`Довези Веру до вокзала · осталось ${Math.max(0, Math.ceil(s.timer))} с`);
    if (s.timer <= 0) {
      mm.fail('Поезд ушёл без Веры');
      return;
    }
    if (pc && dist(pc.pos, MARK.station) < 8.5) {
      s.done = true;
      g.setObjective('Вокзал. Вера успела на поезд.');
      outro(g, CS_M2_OUT, () => mm.complete());
    }
  },
};

const M3 = {
  title: 'Срочная доставка',
  reward: 600,
  intro: CS_M3,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(4.6, 38.5, 0);
    g.spawnCar('van', '#e8e8e8', 4.6, 45.5, PI, { temp: true });
    g.setMarker({ x: MARK.docks.x, z: MARK.docks.z, r: 8.5 });
    return { timer: 70, done: false, objective: 'Доставь груз в порт, пока Дино не опередил тебя · 70 с' };
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    s.timer -= dt;
    g.setObjective(`Доставь груз в порт, пока Дино не опередил тебя · ${Math.max(0, Math.ceil(s.timer))} с`);
    if (s.timer <= 0) {
      mm.fail('Дино доставил груз первым');
      return;
    }
    const pc = g.playerCar;
    if (pc && dist(pc.pos, MARK.docks) < 9) {
      s.done = true;
      g.setObjective('Груз в порту.');
      outro(g, CS_M3_OUT, () => mm.complete());
    }
  },
};

const M4 = {
  title: 'Тень на хвосте',
  reward: 800,
  intro: CS_M4,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(-3.2, 36.5, 0);
    g.spawnCar('sedan', '#2f6f8f', -3.2, 42.5, 0, { temp: true });
    const dino = g.spawnCar('sport', '#d92b2b', -3.2, 64, 0, { temp: true });
    dino.driver = 'ai';
    dino.bot = { kind: 'flee', prev: { i: 0, j: 0 }, next: { i: 0, j: 1 }, cruise: 19.5, stuck: 0, reverse: 0, getTarget: () => g.player.pos };
    g.setMarker({ x: dino.pos.x, z: dino.pos.z, r: 5 });
    return { target: dino, done: false, objective: 'Догони Дино и разбей его машину тараном\nПрочность машины Дино: 100%' };
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    const d = s.target;
    if (d.intact <= 0) {
      s.done = true;
      d.bot = null;
      d.stop();
      g.clearMarker();
      g.setObjective('Дино сдался.');
      outro(g, csM4Out({ x: d.pos.x, z: d.pos.z }), () => mm.complete());
      return;
    }
    g.setMarker({ x: d.pos.x, z: d.pos.z, r: 5 });
    g.setObjective(`Догони Дино и разбей его машину тараном\nПрочность машины Дино: ${Math.max(0, Math.round(d.intact))}%`);
  },
};

const M5 = {
  title: 'Чужая тачка',
  reward: 1200,
  intro: CS_M5,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(104, -70.5, 2.5);
    const car = g.spawnCar('sport', '#d7dbe0', 108, -76, PI / 2, { temp: true });
    g.setMarker({ x: 108, z: -76, r: 5.5 });
    return { car, stage: 0, cops: [], done: false, objective: 'Угони спорткар «Аврора ГТ» из салона «Аврора-Моторс»' };
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    if (s.stage === 0) {
      if (g.playerCar === s.car) {
        s.stage = 1;
        s.car.bot = null;
        g.audio.pickup();
        g.startDialogue('ДИСПЕТЧЕР', 'Внимание! Угон в салоне «Аврора-Моторс»! Перехватить нарушителя!', 5);

        const c1 = g.spawnCar('police', '#f2f4f8', 126, -75.2, -PI / 2, { temp: true });
        c1.driver = 'ai';
        c1.bot = { kind: 'chase', prev: { i: 2, j: -1 }, next: { i: 1, j: -1 }, cruise: 24, stuck: 0, reverse: 0, getTarget: () => s.car.pos };

        const c2 = g.spawnCar('police', '#f2f4f8', 68.8, 12, 0, { temp: true });
        c2.driver = 'ai';
        c2.bot = { kind: 'chase', prev: { i: 1, j: -1 }, next: { i: 1, j: 0 }, cruise: 24, stuck: 0, reverse: 0, getTarget: () => s.car.pos };

        s.cops = [c1, c2];
        g.setMarker({ x: MARK.garage.x, z: MARK.garage.z, r: 8 });
        g.setObjective('Довези спорткар до гаража «Ренн-Моторс»\nПолиция в погоне! Следи за прочностью машины.');
      }
      return;
    }

    if (s.car.intact <= 0) {
      s.done = true;
      mm.fail('Спорткар уничтожен');
      return;
    }
    if (g.playerCar === s.car && dist(s.car.pos, MARK.garage) < 8.5) {
      s.done = true;
      for (const c of s.cops) g.removeCar(c);
      g.setObjective('Спорткар в гараже.');
      outro(g, CS_M5_OUT, () => mm.complete());
    }
  },
};

const M6 = {
  title: 'Полночь',
  reward: 25000,
  intro: CS_M6,
  begin(g) {
    g.clearTempCars();
    g.teleportPlayer(4.6, 38.5, 0);
    g.spawnCar('sedan', '#2f6f8f', 4.6, 45.5, PI, { temp: true });
    g.setMarker({ x: MARK.club.x, z: MARK.club.z, r: 7.5 });
    return { stage: 0, kane: null, done: false, objective: 'Приезжай в клуб «Полночь»' };
  },
  startChase(g, s) {
    g.teleportPlayer(38.0, 73.0, -PI / 2);
    g.spawnCar('sport', '#d7dbe0', 42.5, 74.5, -PI / 2, { temp: true });
    const kane = g.spawnCar('sport', '#26262f', 3.2, 55, PI, { temp: true });
    kane.driver = 'ai';
    kane.bot = { kind: 'flee', prev: { i: 0, j: 1 }, next: { i: 0, j: 0 }, cruise: 23.5, stuck: 0, reverse: 0, getTarget: () => g.player.pos };
    s.kane = kane;
    s.stage = 2;
    g.setMarker({ x: kane.pos.x, z: kane.pos.z, r: 5 });
    g.setObjective('Догони Кейна и останови его машину тараном\nПрочность машины Кейна: 100%');
    g.startDialogue('АЛЕКС', 'Он уходит на юг по Центральной. Я знаю эти улицы лучше него.', 4);
  },
  update(g, dt, s, mm) {
    if (s.done) return;
    const pc = g.playerCar;
    if (s.stage === 0) {
      if (pc && dist(pc.pos, MARK.club) < 8) {
        s.stage = 1;
        g.setObjective('Клуб «Полночь».');
        g.ui.setHint(null);
        g.dismount();
        g.clearMarker();
        g.fadeThen(() =>
          g.playCutscene(CS_CLUB, () => {
            mm.m.startChase(g, s);
          })
        );
      }
      return;
    }
    if (s.stage === 2) {
      const k = s.kane;
      if (k.intact <= 0) {
        s.done = true;
        k.bot = null;
        k.stop();
        g.clearMarker();
        g.setObjective('Кейн остановлен.');
        g.ui.setHint(null);
        g.dismount();
        g.fadeThen(() => g.playCutscene(CS_END, () => mm.complete()));
        return;
      }
      g.setMarker({ x: k.pos.x, z: k.pos.z, r: 5 });
      g.setObjective(`Догони Кейна и останови его машину тараном\nПрочность машины Кейна: ${Math.max(0, Math.round(k.intact))}%`);
    }
  },
};

export const MISSIONS = [M1, M2, M3, M4, M5, M6];

// ----- Менеджер заданий -----
export class MissionManager {
  constructor(game) {
    this.g = game;
    this.index = -1;
    this.phase = 'idle'; // idle | intro | play | cooldown | failed | restarting | done | free
    this.m = null;
    this.s = null;
    this.timer = 0;
  }

  startStory(skipIntro = false) {
    if (!skipIntro) {
      this.beginIntro(0, false);
      return;
    }
    // Быстрый старт: игрок сразу управляет Алексом в первом задании.
    this.index = 0;
    this.m = MISSIONS[0];
    this.phase = 'intro';
    this.s = null;
    this.timer = 0;
    this.g.clearMarker();
    this.g.ui.hideBanner();
    this.g.ui.setHint(null);
    this.g.player.health = 100;
    this.beginPlay(0);
  }

  beginIntro(i, withFade = true) {
    this.index = i;
    this.m = MISSIONS[i];
    this.phase = 'intro';
    this.s = null;
    this.g.clearMarker();
    this.g.ui.hideBanner();
    this.g.ui.setHint(null);
    this.g.player.health = 100;
    const go = () => {
      if (this.m.intro) this.g.playCutscene(this.m.intro, () => this.beginPlay(i));
      else this.beginPlay(i);
    };
    if (withFade) this.g.fadeThen(go);
    else go();
  }

  beginPlay(i) {
    this.phase = 'play';
    this.s = MISSIONS[i].begin(this.g) || {};
    this.g.ui.setObjective(`ЗАДАНИЕ ${i + 1} · ${MISSIONS[i].title.toUpperCase()}`, this.s.objective || '');
  }

  startFreeRoam(teleport = true) {
    this.phase = 'free';
    this.index = -1;
    this.m = null;
    this.s = null;
    this.g.clearMarker();
    this.g.ui.hideBanner();
    if (teleport) {
      this.g.clearTempCars();
      this.g.teleportPlayer(4.8, 40, 0);
      this.g.spawnCar('sedan', '#2f6f8f', 4.6, 46, PI, { temp: true });
      this.g.cam.yaw = 0;
      this.g.cam.pitch = 0.26;
    }
    this.g.ui.setObjective('СВОБОДНЫЙ РЕЖИМ', 'Катайся по городу. Сюжетные задания не активны.');
  }

  update(dt) {
    if (this.phase === 'play') {
      if (this.m && this.s) this.m.update(this.g, dt, this.s, this);
    } else if (this.phase === 'cooldown') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.index + 1 < MISSIONS.length) this.beginIntro(this.index + 1, true);
        else {
          this.phase = 'done';
          this.g.onStoryDone();
        }
      }
    } else if (this.phase === 'failed') {
      this.timer -= dt;
      if (this.timer <= 0) this.g.restartMission();
    }
  }

  complete() {
    if (this.phase !== 'play') return;
    const m = this.m;
    this.phase = 'cooldown';
    this.timer = 4.2;
    this.g.addMoney(m.reward || 0);
    this.g.ui.setBanner('success', 'ЗАДАНИЕ ВЫПОЛНЕНО', `${m.title} · награда $${(m.reward || 0).toLocaleString('ru-RU')}`, 3.6);
    this.g.audio.complete();
    this.g.clearMarker();
    this.g.ui.setHint(null);
  }

  fail(reason) {
    if (this.phase !== 'play') return;
    this.phase = 'failed';
    this.timer = 3.2;
    this.g.ui.setBanner('fail', 'ЗАДАНИЕ ПРОВАЛЕНО', reason || '', 3.0);
    this.g.audio.fail();
    this.g.clearMarker();
    this.g.ui.setHint(null);
  }

  abort() {
    this.phase = 'idle';
    this.index = -1;
    this.m = null;
    this.s = null;
    this.timer = 0;
  }
}
