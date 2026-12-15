/* ТРЕТЬЯ ОПЦИЯ — глава 1 «Сыклонить». Вечір: дім, передача по ТВ, дзвінок друга, сон.
   Ніч: дзвінок о третій, три кнопки. Тріан: зелений світ, трикутник, істота, втеча додому.
   Координати — рушій (x, y вгору, z = −Y Blender). */
'use strict';
(function () {
  const TO = window.TO, U = TO.UI, A = TO.Audio, I = TO.Input;
  const S = () => TO.Sfx;
  const VO = '/game/vo/ch1/';
  const CP_KEY = 'to.ch1.cp';
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const E = (x, y, z) => [x, z, -y];                       // Blender → рушій
  const FL = 0.75;

  const LINES = {
    h_home: ['Ник', 'Дом. Наконец-то.'],
    h_head: ['Ник', 'Голова раскалывается... Как я вообще сюда добрался?'],
    d_1: ['Дэнни', 'Ник, здорово! Ты куда пропал? Весь день трубку не берёшь.'],
    h_1: ['Ник', 'Не знаю... Вообще не помню, где был. Голова гудит.'],
    d_2: ['Дэнни', 'Отоспишься. Слушай, видел тренд? Тебе звонят, а на экране три кнопки. Принять, отклонить... и сыклонить.'],
    h_2: ['Ник', 'Сыклонить?'],
    d_3: ['Дэнни', 'Третья опция, брат! Ладно, отсыпайся. Завтра наберу.'],
    h_3: ['Ник', 'Давай.'],
    h_sleep: ['Ник', 'Спать. Срочно.'],
    h_night: ['Ник', 'Кто звонит в три часа ночи...'],
    h_buttons: ['Ник', 'Три кнопки?..'],
    h_wake: ['Ник', 'Что... Почему всё зелёное?'],
    h_sky: ['Ник', 'Это что... треугольник?'],
    h_hey: ['Ник', 'Эй?.. Вы меня слышите?'],
    h_run: ['Ник', 'Нет-нет-нет...'],
    h_door: ['Ник', 'Что это было...'],
    h_light: ['Ник', 'Кладовка открыта?..'],
    h_bat: ['Ник', 'Ну, давай.'],
    h_crumble: ['Ник', 'Рассыпалось?..'],
    h_again: ['Ник', 'Да ты издеваешься...'],
    h_camera: ['Ник', 'Фотоаппарат...'],
    h_solid: ['Ник', 'Оно... настоящее.'],
    h_down: ['Ник', 'Всё... Лежит.'],
    h_second: ['Ник', 'Ещё один?!'],
    h_gone: ['Ник', 'Исчез...'],
    h_neighbor: ['Ник', 'У соседей открыто...'],
    // глава 2 (game/vo/ch2)
    h2_wake: ['Ник', 'Сон... Просто сон.'],
    h2_sky: ['Ник', 'Обычное небо. Ну конечно.'],
    d2_1: ['Дэнни', 'Ник, живой? Вчера ты вообще никакой был.'],
    h2_1: ['Ник', 'Живой. Снилась ерунда какая-то... всю ночь.'],
    d2_2: ['Дэнни', 'Бывает. Ладно, вечером наберу.'],
    h2_2: ['Ник', 'Ага.'],
    h2_think: ['Ник', 'Университет Оларп...'],
    h2_search: ['Ник', 'Он правда существует?..'],
    h2_go: ['Ник', 'Ладно. Съезжу. Просто посмотреть.'],
    h2_arrive: ['Ник', 'Университет Оларп. Настоящий...'],
    h2_empty: ['Ник', 'И ни души.'],
    h2_locked: ['Ник', 'Закрыто.'],
    // глава 2: лабораторія (сутність — голос без імені) і повернення додому
    e2_1: ['', 'Вот, наконец-то... ты вспомнил.'],
    e2_2: ['', 'Ты сам пошёл на эксперимент. И он помог нам установить связь с реальным миром.'],
    e2_3: ['', 'Ещё чуть-чуть... и у всего будет третий вариант.'],
    h2_break: ['Ник', 'Это же разрушит весь привычный мир...'],
    h2_home1: ['Ник', 'Я же его сломал... Почему ничего не закончилось?'],
    h2_home2: ['Ник', 'Значит, ломать надо и там... куда меня утаскивает этот звонок.'],
    h2_c1: ['Ник', 'Дэнни, это я. Слушай... позвони мне сегодня ночью. Ровно в три.'],
    d2_3: ['Дэнни', 'В три ночи? Ты чего, серьёзно?'],
    h2_c2: ['Ник', 'Серьёзно. Не спрашивай. Просто позвони.'],
    d2_4: ['Дэнни', 'Ладно... Странный ты сегодня. Позвоню.'],
    h2_c3: ['Ник', 'Спасибо.'],
  };
  const voUrl = (id) => (/^[hde]2_/.test(id) ? '/game/vo/ch2/' : VO) + id + '.ogg';

  // ── точки сцени ──
  const PT = {
    spawnEvening: { pos: E(6.0, -6.0, 0), yaw: 0 },
    phone: E(11.3, 4.56, 1.40),
    bed: E(9.7, 3.6, 1.25),
    tv: E(6.95, 2.2, 1.93),
    tvLight: E(7.6, 2.2, 1.8),
    night: { pos: E(10.9, 2.9, FL), yaw: Math.atan2(-0.4, 1.66) },
    trianWake: { pos: E(10.4, 2.6, FL), yaw: Math.PI * 0.5 },
    trianRetry: { pos: E(6.0, 1.3, FL), yaw: Math.PI },
    creature0: [-7.0, 0, 21.0],
    triangle: [12, 135, 240],
    bulb: E(8.0, 8.6, 3.12),                 // лампочка-патрон у коморі
    laundryDoor: E(6.8, 8.42, FL),
    doorOut: [6.0, 0, 1.0],                  // ґанок перед вхідними дверима
    tvWatch: E(9.0, 2.2, FL + 1.62),
    // сусіди (будинок s_0 через дорогу; координати рушія): двері, записка на столі, лампа, лампочка в передпокої
    nbDoor: [-10.77, 0.64, 38.2],
    note: [-5.86, 1.43, 42.15],
    nbLamp: [-5.72, 1.96, 41.65],
    nbHall: [-10.65, 2.95, 40.3],
  };
  const inNb = (p) => p[0] > -11.8 && p[0] < -5.2 && p[2] > 38.45 && p[2] < 44.6 && p[1] < 3.3;
  // чекпоінти другої половини глави (Тріан): де стає гравець
  const CPS = {
    home: { pos: E(6.0, 1.3, FL), yaw: 0 },                  // хол біля вхідних дверей, обличчям углиб
    bat: { pos: E(7.7, 8.4, FL), yaw: Math.PI / 2 },         // комора, обличчям до дверей
    tv: { pos: E(9.0, 2.2, FL), yaw: Math.PI / 2 },          // спальня перед телевізором
    cam: { pos: E(9.0, 2.2, FL), yaw: -Math.PI / 2 },
    street: { pos: [6.0, FL, 1.7], yaw: Math.PI },           // ґанок героя, обличчям до вулиці
  };
  // маршрут, яким істота блукає, поки гравець у домі: по краю ділянки й уздовж тротуару, за 7–13 м від стін
  // (рушій x, z; дім — x 0…12, z −10…0, тротуар z ≈ 12…13.5)
  const WANDER = [[-8.0, 0, -8.0], [-8.5, 0, 5.0], [-3.0, 0, 12.6], [6.0, 0, 12.8], [15.0, 0, 12.6], [21.0, 0, 5.0], [21.0, 0, -8.0],
    [21.0, 0, 5.0], [15.0, 0, 12.6], [6.0, 0, 12.8], [-3.0, 0, 12.6], [-8.5, 0, 5.0]];
  const inHouse = (p) => p[0] > 0.3 && p[0] < 11.7 && p[2] > -9.7 && p[2] < -0.3 && p[1] < 3.0;
  // поверхня під ногами для кроків: дім — дерево; дорога, тротуари, доріжка й під'їзд — асфальт/бетон; решта — трава
  function surfaceAt(p) {
    if (inHouse(p) || inNb(p)) return 'wood';
    const x = p[0], z = p[2];
    if (z > 14.8 && z < 24.2) return 'asphalt';
    if ((z > 11.9 && z < 13.6) || (z > 25.4 && z < 27.1)) return 'asphalt';
    if (z > -0.5 && z < 12 && ((x > 5.2 && x < 6.8) || (x > 12.7 && x < 16.3))) return 'asphalt';
    return 'grass';
  }
  const inBedroom = (p) => p[0] > 6.86 && p[0] < 11.8 && p[2] > -4.94 && p[2] < -0.2 && p[1] < 3.0;
  const light = (n) => lights.find(l => l.name === n);
  const setLight = (n, v) => { const l = light(n); if (l) l.intensity = v; };
  const doorBy = (n) => TO.World.doors.find(d => d.name === n);
  // Спавн від ЗАДАНОЇ висоти (підлога), а не «найвища опора над точкою» — інакше в домі ставить на дах
  function spawnAt(s) {
    const P = TO.Player; P.pos = s.pos.slice(); P.yaw = s.yaw || 0; P.pitch = 0; P.vel = [0, 0, 0];
    P.pos[1] = TO.World.ground(P.pos[0], P.pos[2], TO.PCFG.radius, s.pos[1] + 0.05, 0.6);
  }

  /* «Номер» експерименту чужими знаками: накреслені тим самим чорнилом (шрифтам із такими гліфами не довіряємо) */
  function alienNumber() {
    const G = ['M4 4 L4 24 M4 14 Q12 6 18 14', 'M4 22 L12 6 L20 22 Z M10.5 17 a1.5 1.5 0 1 0 3 0 a1.5 1.5 0 1 0 -3 0',
      'M5 6 Q19 6 12 15 Q5 24 19 24', 'M12 4 L12 24 M5 9 L19 9 M7 19 Q12 13 17 19', 'M6 10 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M18 10 L20 24',
      'M5 24 L5 8 Q12 2 19 8 M12 12 L12 24 M9 24 L15 24', 'M4 14 Q8 4 12 14 T20 14 M12 18 L12 25'];
    const order = [2, 5, 0, 6, 1, 4, 3];
    return '<svg class="alien" viewBox="0 0 ' + (order.length * 22 + 4) + ' 30" width="' + (order.length * 22 + 4) + '" height="30">' +
      order.map((k, i) => '<path transform="translate(' + (i * 22) + ' 2) rotate(' + ((i * 37) % 9 - 4) + ' 12 14)" d="' + G[k] + '"/>').join('') + '</svg>';
  }

  /* ── оверлеї: затемнення, меню, телефон, фінальна картка ── */
  const OV = {};
  function buildOverlays() {
    const d = document.createElement('div');
    d.innerHTML =
      '<div id="to-fade"></div>' +
      '<div id="to-menu"><div class="m-bg"></div><nav><button id="m-cont">Продолжить</button><button id="m-new">Новая игра</button></nav></div>' +
      '<div id="to-card"></div><div id="to-bars"></div><div id="to-hint"></div>' +
      '<div id="to-vf"><i></i><i></i><i></i><i></i></div><div id="to-dmg"></div><div id="to-flash"></div>' +
      '<div id="to-note"><div class="pg">' +
        '<p>Доктор Эрскин</p><p>Отчёт об эксперименте № ' + alienNumber() + '</p>' +
        '<p>Время: 31:96</p><p>Дата: 01.07.−2097</p><div class="gap"></div>' +
        '<p>Проведён эксперимент по квантовому туннелированию.</p><p>Эксперимент завершился неудачей.</p>' +
        '<p>Участнику эксперимента стёрта память.</p><p>Участник доставлен на порог своего дома.</p>' +
        '<div class="sign"><p>д-р Эрскин</p><p>Университет Оларп</p></div>' +
      '</div><div class="close"><b>E</b>закрыть</div></div>';
    for (const el of [...d.children]) document.body.appendChild(el);
    for (const id of ['to-fade', 'to-menu', 'to-card', 'to-bars', 'to-hint', 'to-vf', 'to-dmg', 'to-flash', 'to-note', 'm-cont', 'm-new']) OV[id] = document.getElementById(id);
  }
  // підказка керування: [['ПКМ', 'ударить'], ...] — кожна пара окремим рядком
  let _hintTm = null;
  function hint(rows, secs) {
    const h = OV['to-hint'];
    clearTimeout(_hintTm);
    if (!rows) { h.classList.remove('on'); return; }
    h.innerHTML = rows.map(([k, t]) => '<div><b>' + k + '</b>' + t + '</div>').join('');
    h.classList.add('on');
    _hintTm = setTimeout(() => h.classList.remove('on'), (secs || 8) * 1000);
  }
  function fade(to, secs, color) {
    const f = OV['to-fade'];
    f.style.background = color || '#000';
    f.style.transition = 'opacity ' + (secs || 0) + 's ease';
    f.style.opacity = to;
    return sleep((secs || 0) * 1000);
  }
  function card(text, on) { const c = OV['to-card']; c.textContent = text || ''; c.classList.toggle('on', !!on); }

  /* ── репліки: VO + субтитр, чекаємо кінця ── */
  async function say(id) {
    const [who, text] = LINES[id];
    const url = voUrl(id);
    const buf = await A.load(url);
    const dur = buf ? buf.duration : Math.max(1.5, text.length * 0.06);
    // Дэнни в трубці — через динамік телефону
    if (buf) A.play(url, who !== 'Ник' && PH.held === 'ear' ? { vol: 0.85, phone: true } : { vol: 1 });
    U.sub(who, text, dur + 0.4);
    await sleep(dur * 1000 + 250);
  }
  function preloadVO() { for (const id in LINES) A.load(voUrl(id)); }

  /* ── взаємодії (E) ── */
  const interact = (o) => { o.enabled = false; TO.World.interact.push(o); return o; };

  /* ── ТЕЛЕВІЗОР: відео на екрані (emissive-текстура), звук із ТВ, мерехтливе світло ── */
  const TV = { video: null, tex: null, mat: null, on: false, light: null, src: null, W: 960, H: 540 };
  function tvFindMaterial() {
    const a = TO.actor('Телевизор'); if (!a) return null;
    let found = null;
    const walk = (ns) => { for (const n of ns || []) { for (const p of n.prims || []) if (p.material && /tv_screen/i.test(p.material.name || '')) found = p.material; walk(n.children); } };
    walk(a.nodes);
    TV.actor = a;
    return found;
  }
  function tvOn(onEnd, src) {
    if (TV.on) return;
    TV.mat = TV.mat || tvFindMaterial();
    const v = TV.video = document.createElement('video');
    v.src = src || '/game/video/intro_tv.webm'; v.playsInline = true; v.preload = 'auto';
    TV.tex = device.createTexture({ size: [TV.W, TV.H], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.writeTexture({ texture: TV.tex }, new Uint8Array(TV.W * TV.H * 4), { bytesPerRow: TV.W * 4 }, [TV.W, TV.H]);   // чорні поля 16:9
    if (TV.mat) {
      TV.mat.maps = TV.mat.maps || {};
      TV.mat.maps.emissive = { tex: TV.tex, view: TV.tex.createView(), src: 'video', bitmap: null, needsWrite: false };
      TV.mat.emissive = [1, 1, 1]; TV.mat.emissiveStrength = 1.6;
      if (TV.actor) TV.actor.__mergedDirty = true;
      markBatchesDirty();
    }
    try {   // звук — з екрана (3D)
      const c = A.ensure(); const src = c.createMediaElementSource(v);
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 1.1;
      p.positionX.value = PT.tv[0]; p.positionY.value = PT.tv[1]; p.positionZ.value = PT.tv[2];
      const g = c.createGain(); g.gain.value = 0.9; src.connect(g); g.connect(p); p.connect(A.master);
    } catch (e) { devlog('warn', 'ТВ звук: ' + e.message); }
    TV.light = makeLight('point', { name: 'Свет ТВ', pos: PT.tvLight, color: [0.55, 0.65, 1.0], intensity: 6, radius: 4.5 });
    TV.light.castShadow = false; lights.push(TV.light);
    TV.on = true; TV.t = 0;
    v.addEventListener('ended', () => { tvOff(); onEnd && onEnd(); }, { once: true });
    v.play().catch(e => { devlog('warn', 'ТВ: ' + e.message); setTimeout(() => { tvOff(); onEnd && onEnd(); }, 1500); });
  }
  function tvUpdate(dt) {
    if (!TV.on) return;
    const v = TV.video;
    if (v.readyState >= 2 && v.videoWidth) {
      const w = Math.min(TV.W, Math.round(TV.H * v.videoWidth / v.videoHeight));
      try { device.queue.copyExternalImageToTexture({ source: v }, { texture: TV.tex, origin: [((TV.W - w) / 2) | 0, 0] }, [w, TV.H]); } catch (e) { }
    }
    TV.t += dt;
    if (TV.light) TV.light.intensity = 4.5 + 2.5 * Math.abs(Math.sin(TV.t * 7.1) * Math.sin(TV.t * 2.3 + 1));
  }
  function tvOff() {
    if (!TV.on) return;
    TV.on = false;
    try { TV.video.pause(); } catch (e) { }
    if (TV.mat) { TV.mat.emissive = [0, 0, 0]; delete TV.mat.maps.emissive; if (TV.actor) TV.actor.__mergedDirty = true; markBatchesDirty(); }
    const i = lights.indexOf(TV.light); if (i >= 0) lights.splice(i, 1);
    TV.light = null;
  }

  async function glitch(sec) {
    document.body.classList.add('to-glitch'); S().glitch(sec);
    await sleep(sec * 1000); document.body.classList.remove('to-glitch');
  }

  /* ── ІСТОТА: суперпозиція двох тіл (людина / чуже), мерехтить ── */
  /* Стани: idle | walk | run (до гравця або CR.tgt) | wander (довкола дому) | linger (стоїть) | lunge (замах перед хапанням) |
     stagger (відкинуло ударом) | scatter (розсипається) | gone (немає) | form (збирається) | dead.
     solid — після фото: одне тіло, без мерехтіння, його можна вбити битою (hp). */
  const CR = { on: false, pos: [0, 0, 0], yaw: 0, t: 0, mode: 0, state: 'idle', snd: null, sw: 0,
    kind: 'A', solid: false, hp: 3, alive: true, tgt: null, sp: 4.3, head: 0, fx: 0, lt: 0, kb: null, wi: 0,
    stk: 0, stkT: 0, stkD: 1e9, offs: null, fall: 0, vanish: false };
  const HIDE = [0, -500, 0];
  const ONE = [1, 1, 1];
  // здоров'я гравця (з битою в руках): 4–5 ударів істоти; червоні краї кадру, відкидання, тремтіння
  const HP = { on: false, v: 100, last: 0, flash: 0, shake: 0, kb: null, ring: false, dead: false };
  const ALIVE_ST = ['run', 'walk', 'lunge', 'attack', 'stagger', 'wander', 'linger', 'idle'];
  function crActors() { return ['Существо А', 'Существо Б', 'Существо В'].map(n => TO.actor(n)).filter(Boolean); }
  function crPlace(a, p, yaw, sc, rot) { a.pos = p.slice(); a.rot = rot || TO.qyaw(yaw); a.scale = (sc || ONE).slice(); markTransformDirty(a); }
  function crShow(on) {
    CR.on = on;
    if (!on) { for (const a of crActors()) crPlace(a, HIDE, 0); if (CR.snd) { CR.snd.stop(); CR.snd = null; } }
    else if (!CR.snd) CR.snd = S().creature();
  }
  // нова істота (або та сама після чекпоінта): суперпозиція, повне здоров'я
  function crReset(kind, pos, state) {
    Object.assign(CR, { kind, solid: false, hp: 3, alive: true, tgt: null, sp: 4.3, fx: 0, lt: 0, kb: null, stk: 0, stkT: 0, stkD: 1e9, fall: 0, vanish: false });
    CR.pos = pos.slice(); CR.state = state || 'wander';
    CR.wi = nearestWander(pos);
    crShow(true);
  }
  function nearestWander(p) { let bi = 0, bd = 1e9; WANDER.forEach((w, i) => { const d = Math.hypot(w[0] - p[0], w[2] - p[2]); if (d < bd) { bd = d; bi = i; } }); return bi; }
  // у дім істота не заходить: виштовхуємо з прямокутника стін (з запасом)
  function keepOut(p) {
    const x0 = -0.45, x1 = 12.45, z0 = -10.45, z1 = 0.5;
    if (p[0] <= x0 || p[0] >= x1 || p[2] <= z0 || p[2] >= z1) return;
    const m = Math.min(p[0] - x0, x1 - p[0], p[2] - z0, z1 - p[2]);
    if (m === p[0] - x0) p[0] = x0; else if (m === x1 - p[0]) p[0] = x1; else if (m === p[2] - z0) p[2] = z0; else p[2] = z1;
  }
  const outside = (p) => p[0] < -0.45 || p[0] > 12.45 || p[2] < -10.45 || p[2] > 0.5;
  // крок до цілі з колізіями (паркани, машини, дерева); повертає відстань до цілі. stk — скільки секунд поспіль немає поступу
  function crMove(tg, sp, dt) {
    const vx = tg[0] - CR.pos[0], vz = tg[2] - CR.pos[2], L = Math.hypot(vx, vz);
    if (L > 0.05) { const s = Math.min(L, sp * dt); CR.pos[0] += vx / L * s; CR.pos[2] += vz / L * s; CR.head = Math.atan2(vx, vz); }
    TO.World.collide(CR.pos, 0.32, CR.pos[1], 0.45, 1.8);
    keepOut(CR.pos);
    CR.stkT += dt;
    if (CR.stkT >= 1) { CR.stk = (CR.stkD - L < 0.35 && L > 1.6) ? CR.stk + 1 : 0; CR.stkD = L; CR.stkT = 0; }
    return L;
  }
  // місце, де істота збирається знову: ~dist м від гравця, у бік від нього, надворі й не в перешкоді
  function reformSpot(dist) {
    const P = TO.Player.pos;
    let a0 = Math.atan2(CR.pos[0] - P[0], CR.pos[2] - P[2]);
    for (const da of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      for (const r of [dist, dist * 0.75, dist * 1.3]) {
        const q = [P[0] + Math.sin(a0 + da) * r, 0, P[2] + Math.cos(a0 + da) * r];
        if (!outside(q)) continue;
        const t = q.slice(); TO.World.collide(t, 0.4, TO.World.ground(q[0], q[2], 0.3, 2, 3), 0.45, 1.8);
        if (Math.hypot(t[0] - q[0], t[2] - q[2]) < 0.05) return q;
      }
    }
    return [P[0] + 9, 0, P[2] + 9];
  }
  function crScatter(vanish) {
    CR.state = 'scatter'; CR.fx = 0; CR.vanish = !!vanish; CR.kb = null;
    CR.offs = [0, 1, 2].map(() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a), 0.3 + Math.random() * 0.6, Math.sin(a)]; });
    S().crShatter([CR.pos[0], CR.pos[1] + 1.2, CR.pos[2]]); S().glitch(0.45);
  }
  function crUpdate(dt) {
    if (!CR.on) return 1e9;
    const P = TO.Player;
    const dx = P.pos[0] - CR.pos[0], dz = P.pos[2] - CR.pos[2], d = Math.hypot(dx, dz);
    CR.t += dt;
    let face = Math.atan2(dx, dz);
    const st = CR.state;
    if (st === 'walk' || st === 'run') {
      const tg = CR.tgt || P.pos;
      crMove(tg, st === 'run' ? CR.sp : 1.4, dt);
      if (CR.tgt && d > 3) face = CR.head;
    } else if (st === 'wander') {
      const w = WANDER[CR.wi];
      const left = crMove(w, 1.05, dt);
      face = CR.head;
      if (left < 0.7 || CR.stk >= 2) { CR.wi = (CR.wi + 1) % WANDER.length; CR.stk = 0; CR.stkD = 1e9; }
    } else if (st === 'stagger') {
      if (CR.kb) { const k = Math.min(1, dt / Math.max(0.01, CR.kb.t)); CR.pos[0] += CR.kb.x * k; CR.pos[2] += CR.kb.z * k; CR.kb.x *= 1 - k; CR.kb.z *= 1 - k; CR.kb.t -= dt; if (CR.kb.t <= 0) CR.kb = null; TO.World.collide(CR.pos, 0.32, CR.pos[1], 0.45, 1.8); keepOut(CR.pos); }
      CR.lt -= dt; if (CR.lt <= 0) CR.state = 'run';
    } else if (st === 'attack') {
      CR.at += dt;
      if (CR.at > 0.5 && CR.at < 0.66) crMove(P.pos, 2.6, dt);   // ривок уперед разом з ударом
    } else if (st === 'lunge' || st === 'gone') {
      CR.lt -= dt;
    } else if (st === 'scatter' || st === 'form') {
      CR.fx += dt;
    } else if (st === 'dead') {
      CR.fall = Math.min(1, CR.fall + dt / 0.75);
    }
    CR.pos[1] = TO.World.ground(CR.pos[0], CR.pos[2], 0.3, CR.pos[1] + 1.0, 1.5);
    if (st !== 'dead') CR.yaw = CR.yaw + TO.angNorm(face - CR.yaw) * Math.min(1, dt * 10);

    const [a, b, c] = crActors();
    const all = [a, b, c].filter(Boolean);
    if (st === 'gone') { for (const x of all) crPlace(x, HIDE, 0); if (CR.snd) CR.snd.set(CR.pos, 0); return d; }
    if (st === 'dead') {   // лежить: тіло падає навзнак
      const k = ease(CR.fall);
      if (a) crPlace(a, HIDE, 0); if (c) crPlace(c, HIDE, 0);
      if (b) crPlace(b, CR.pos, 0, ONE, Q.mul(TO.qyaw(CR.yaw), Q.axisAngle([1, 0, 0], -k * Math.PI / 2)));
      return d;
    }
    // мерехтіння: людина / чуже / обидва з подвоєнням; після фото — одне тіло
    CR.sw -= dt;
    const fast = st === 'scatter' || st === 'form';
    if (CR.sw <= 0) { CR.sw = fast ? 0.025 : 0.04 + Math.random() * (st === 'idle' || st === 'wander' ? 0.25 : 0.1); CR.mode = Math.random() < 0.45 ? 0 : Math.random() < 0.6 ? 1 : 2; }
    const mode = CR.solid && !fast ? 1 : CR.mode;
    const still = CR.solid || st === 'stagger';
    const bob = still ? 0 : Math.sin(CR.t * 9) * 0.03;
    // розсипання / збирання: тіла розлітаються в різні боки й стискаються, з тремтінням
    let s = 1, spread = 0;
    if (st === 'scatter') { const k = Math.min(1, CR.fx / 0.5); s = 1 - 0.93 * k; spread = k; }
    else if (st === 'form') { const k = Math.min(1, CR.fx / 0.6); s = 0.07 + 0.93 * ease(k); spread = 1 - k; }
    // тілесна анімація (моделі без скелета): замах — відхил назад і підйом, удар — ривок і нахил уперед
    let lean = 0, roll = 0, fwd = 0, rise = 0;
    if (st === 'attack') {
      const k = CR.at;
      if (k < 0.5) { const e = ease(k / 0.5); lean = -0.3 * e; roll = 0.2 * e; fwd = -0.18 * e; rise = 0.07 * e; }
      else if (k < 0.66) { const e = ease((k - 0.5) / 0.16); lean = TO.lerp(-0.3, 0.55, e); roll = TO.lerp(0.2, -0.25, e); fwd = TO.lerp(-0.18, 0.5, e); rise = TO.lerp(0.07, 0, e); }
      else { const e = ease(Math.min(1, (k - 0.66) / 0.44)); lean = 0.55 * (1 - e); roll = -0.25 * (1 - e); fwd = 0.5 * (1 - e); }
    } else if (st === 'stagger') { const e = Math.min(1, CR.lt / 0.9); lean = -0.35 * e; roll = 0.12 * Math.sin(CR.t * 24) * e; }
    else if (st === 'lunge') lean = 0.25;
    const fx = Math.sin(CR.yaw) * fwd, fz = Math.cos(CR.yaw) * fwd;
    const bodyRot = (y) => (lean || roll) ? Q.mul(TO.qyaw(y), Q.mul(Q.axisAngle([1, 0, 0], lean), Q.axisAngle([0, 0, 1], roll))) : null;
    const P0 = [CR.pos[0] + fx, CR.pos[1] + bob + rise + (1 - s) * 0.9, CR.pos[2] + fz];
    const off = [Math.cos(CR.yaw) * 0.09, 0, -Math.sin(CR.yaw) * 0.09];
    const at = (i, base) => {
      if (!spread) return base;
      const o = CR.offs ? CR.offs[i] : [0, 0, 0], j = () => (Math.random() - 0.5) * 0.3 * spread;
      return [base[0] + o[0] * spread * 1.3 + j(), base[1] + o[1] * spread * 0.8 + j(), base[2] + o[2] * spread * 1.3 + j()];
    };
    const sc = (i) => s === 1 ? ONE : [s * (1 + (Math.random() - 0.5) * spread), s * (1 + (Math.random() - 0.5) * spread * 1.4), s];
    const yb = CR.yaw + (mode === 2 ? 0.25 : 0);
    if (a) crPlace(a, mode !== 1 ? at(0, P0) : HIDE, CR.yaw, sc(0), bodyRot(CR.yaw));
    if (b) crPlace(b, mode !== 0 ? at(1, P0) : HIDE, yb, sc(1), bodyRot(yb));
    if (c) crPlace(c, mode === 2 ? at(2, [P0[0] + off[0], P0[1], P0[2] + off[2]]) : HIDE, CR.yaw - 0.2, sc(2), bodyRot(CR.yaw - 0.2));
    if (CR.snd) CR.snd.set([CR.pos[0], CR.pos[1] + 1.4, CR.pos[2]], fast ? 0.3 : st === 'run' || st === 'lunge' || st === 'attack' ? 1.0 : 0.6);
    return d;
  }

  /* ── ЕФЕКТИ ДОВКОЛА ІСТОТИ: заломлення повітря з розщепленням кольору й темніший контрастний ореол
        (фінальний екранний прохід рушія, window.__gameFx) + аберація й зерно кадру, коли вона поруч ── */
  const POST0 = {};
  function fxTick(dt) {
    const g = window.__gameFx || (window.__gameFx = new Float32Array(8));
    if (window.__toDbg && window.__toDbg.fxOff) { g.fill(0); return; }
    const pc = window.__postCfg;
    if (pc && POST0.grain == null) { POST0.grain = pc.grain; POST0.chroma = pc.chroma || 0; POST0.saturation = pc.saturation == null ? 1 : pc.saturation; }
    g.fill(0);
    let near = 0;
    const live = CR.on && CR.state !== 'gone' && CR.state !== 'dead';
    if (live && typeof viewProjM !== 'undefined' && viewProjM) {
      const ca = getCamActor(), e = ca ? ca.pos : TO.Player.eye();
      const c = [CR.pos[0], CR.pos[1] + 1.0, CR.pos[2]], m = viewProjM;
      const cx = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12];
      const cy = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13];
      const cw = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
      const dist = Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]);
      near = TO.clamp(1 - (dist - 2) / 10, 0, 1);
      if (cw > 0.3) {
        const st = CR.state, wild = st === 'attack' || st === 'scatter' || st === 'form' || st === 'lunge';
        const cv = document.getElementById('gpu');
        g[0] = cx / cw * 0.5 + 0.5; g[1] = 1 - (cy / cw * 0.5 + 0.5);
        g[2] = Math.min(0.95, 1.35 / Math.max(0.5, dist) * (1 / Math.tan(cam.fov / 2)) * 0.5);
        g[3] = (CR.solid ? (st === 'stagger' ? 0.3 : 0.18) : wild ? 1.0 : 0.65) * (0.82 + 0.18 * Math.random());
        g[4] = dist; g[5] = CR.solid ? 0.55 : 0.85; g[6] = cv ? cv.width / Math.max(1, cv.height) : 16 / 9;
      }
    }
    if (pc && POST0.grain != null) {
      const low = HP.on ? TO.clamp((55 - HP.v) / 55, 0, 1) : 0;
      pc.chroma = POST0.chroma + near * (CR.solid ? 0.35 : 0.9) + HP.flash * 2.2;
      pc.grain = POST0.grain + near * 0.03 + low * 0.03;
      pc.saturation = POST0.saturation * (1 - 0.55 * low - 0.3 * HP.flash);
    }
  }
  // поранення: червоні краї, відкидання, тремтіння; при малому здоров'ї краї пульсують у такт серцю
  function hpTick(dt) {
    const P = TO.Player;
    if (HP.kb) {
      const k = Math.min(1, dt / Math.max(0.01, HP.kb.t));
      P.pos[0] += HP.kb.x * k; P.pos[2] += HP.kb.z * k; HP.kb.x *= 1 - k; HP.kb.z *= 1 - k;
      TO.World.collide(P.pos, TO.PCFG.radius, P.pos[1], TO.PCFG.step, TO.PCFG.height);
      HP.kb.t -= dt; if (HP.kb.t <= 0) HP.kb = null;
    }
    if (HP.flash > 0) HP.flash = Math.max(0, HP.flash - dt / 0.7);
    if (HP.shake > 0) HP.shake = Math.max(0, HP.shake - dt);
    if (HP.on && !HP.dead && HP.v < 100 && performance.now() - HP.last > 8000) HP.v = Math.min(100, HP.v + 5 * dt);
    const low = HP.on ? TO.clamp((60 - HP.v) / 60, 0, 1) : 0;
    const beat = 0.75 + 0.25 * Math.pow(Math.abs(Math.sin(performance.now() / 1000 * Math.PI * 1.25)), 6);
    const o = HP.dead ? 1 : Math.max(HP.flash * 0.95, low * 0.6 * beat);
    OV['to-dmg'].style.opacity = o.toFixed(3);
  }

  /* ── КАТ-СЦЕНИ: камера рухається плавно, керування заблоковане, кінематографічні смуги ── */
  const Cine = { on: false, cur: null, seg: null, shake: 0 };
  function cineSet(pos, yaw, pitch) {
    Cine.cur = { pos: pos.slice(), yaw, pitch }; Cine.seg = null;
    Cine.on = true; TO.Player.frozen = true; OV['to-bars'].classList.add('on');
  }
  function cineStart() { const P = TO.Player; cineSet(P.eye(), P.yaw, P.pitch); }
  // walk: камера «йде» — кроки під ногами в такт пройденій відстані
  function cineTo(pos, yaw, pitch, secs, walk) {
    const c = Cine.cur, from = { pos: c.pos.slice(), yaw: c.yaw, pitch: c.pitch };
    const to = { pos: pos.slice(), yaw: from.yaw + TO.angNorm(yaw - from.yaw), pitch };
    return new Promise(res => { Cine.seg = { from, to, t: 0, T: Math.max(0.01, secs), res, walk: !!walk, acc: 0.45 }; });
  }
  function cineTick(dt) {
    if (!Cine.on) {   // поза кат-сценою: тремтіння від удару поверх камери гравця
      if (HP.shake > 0) {
        const ca = getCamActor(), P = TO.Player; if (!ca) return;
        const a = HP.shake * HP.shake * 0.09, sx = (Math.random() - 0.5) * a, sy = (Math.random() - 0.5) * a;
        ca.rot = Q.mul(Q.axisAngle([0, 1, 0], P.yaw + sx), Q.mul(Q.axisAngle([1, 0, 0], P.pitch + sy), Q.axisAngle([0, 0, 1], sx * 0.8)));
      }
      return;
    }
    const s = Cine.seg, c = Cine.cur;
    if (s) {
      s.t += dt; const x = Math.min(1, s.t / s.T), k = x * x * x * (x * (x * 6 - 15) + 10);   // smootherstep
      const px = c.pos[0], pz = c.pos[2];
      for (let i = 0; i < 3; i++) c.pos[i] = TO.lerp(s.from.pos[i], s.to.pos[i], k);
      if (s.walk) { s.acc += Math.hypot(c.pos[0] - px, c.pos[2] - pz); if (s.acc > 0.7) { s.acc -= 0.7; S().step(false, surfaceAt([c.pos[0], c.pos[1] - 1.6, c.pos[2]])); } }
      c.yaw = TO.lerp(s.from.yaw, s.to.yaw, k); c.pitch = TO.lerp(s.from.pitch, s.to.pitch, k);
      if (x >= 1) { Cine.seg = null; s.res(); }
    }
    const t = performance.now() / 1000;
    let sx = 0, sy = 0;
    if (Cine.shake > 0) { Cine.shake = Math.max(0, Cine.shake - dt); const a = Cine.shake * 0.06; sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a; }
    const ca = getCamActor(); if (!ca) return;
    ca.pos = [c.pos[0], c.pos[1] + 0.005 * Math.sin(t * 1.25), c.pos[2]];                     // дихання
    const yaw = c.yaw + sx + 0.004 * Math.sin(t * 0.7), pitch = c.pitch + sy + 0.003 * Math.sin(t * 0.9 + 1);
    ca.rot = Q.mul(Q.axisAngle([0, 1, 0], yaw), Q.axisAngle([1, 0, 0], pitch));
    cam.yaw = yaw; cam.pitch = pitch;
    A.listener(ca.pos, TO.fwd(yaw, pitch));
  }
  // кінець сцени: гравець стає в задану точку (на підлогу), погляд — звідти, куди дивилась камера
  function cineEnd(spawn) {
    const c = Cine.cur;
    spawnAt({ pos: spawn.pos, yaw: c.yaw });
    TO.Player.pitch = TO.clamp(c.pitch, -0.8, 0.8);
    Cine.on = false; Cine.seg = null; TO.Player.frozen = false; OV['to-bars'].classList.remove('on');
  }
  const yawTo = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));
  const pitchTo = (from, to) => Math.atan2(to[1] - from[1], Math.hypot(to[0] - from[0], to[2] - from[2]));
  // пози камери в спальні (око)
  const POSE = {
    bedEdge: { pos: E(9.7, 2.55, 1.86), yaw: Math.PI / 2, pitch: -0.06 },                // сидить на краю ліжка, до ТВ
    lie: { pos: E(9.7, 4.38, 1.50), yaw: Math.PI, pitch: 1.22 },                       // лежить, дивиться в стелю
    sitPhone: { pos: E(10.55, 4.15, 1.95) },                                            // підвівся до тумбочки
    sitUp: { pos: E(10.2, 3.9, 1.95), yaw: Math.PI * 0.92, pitch: 0.05 },
    stand: { pos: E(10.9, 2.6, FL + 1.66), yaw: Math.PI * 0.88, pitch: 0.0 },
  };

  /* ── ТЕЛЕФОН: вміст екрана — текстура (канвас), яку в потрібний момент накладаємо на матеріал
        'phone_screen' самої моделі (скло виділене в bl_phone_screen.py, UV 0..1 на весь екран).
        Круглі кнопки, анімація «взяв у руку». Жодних HTML-вікон поверх кадру. ── */
  const SCR_W = 432, SCR_H = 960;
  const SCR_LW = 0.0675, SCR_LH = 0.1502, SCR_Y = 0.0101;   // скло в локальних осях моделі (рушій: x, y вгору, z)
  const BTN_ALL = {
    acc: { k: 1, col: '#34c759', label: 'Принять', icon: 'acc' },
    dec: { k: 2, col: '#ff3b30', label: 'Отклонить', icon: 'dec' },
    sy: { k: 3, col: '#b8ff2e', label: 'Сыклонить', icon: 'tri' },
  };
  const BTN_R = 0.105, BTN_V = 0.8;
  const PH = { actor: null, mat: null, tex: null, cv: null, cx: null, light: null, on: false, t: 0, mode: 'off', btns: [],
    caller: '', sub: '', clock: '', hover: 0, glitch: 0, press: 0, pressK: 0, flash: 0, callT: 0,
    rest: null, lift: null, held: null, pick: null };

  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qnorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(v => v / l); };
  function qrot(q, v) {
    const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
    return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x];
  }
  function qbasis(X, Y, Z) {   // стовпці — світові образи локальних осей X, Y, Z
    const tr = X[0] + Y[1] + Z[2]; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, 0.25 * s]; }
    else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [0.25 * s, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
    else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, 0.25 * s, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; }
    else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, 0.25 * s, (X[1] - Y[0]) / s]; }
    return qnorm(q);
  }
  function qslerp(a, b, t) { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const bb = d < 0 ? b.map(v => -v) : b; return qnorm(a.map((v, i) => v + (bb[i] - v) * t)); }
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);

  function phoneInit() {
    if (PH.actor) return !!PH.mat;
    const a = PH.actor = TO.actor('Телефон'); if (!a) return false;
    a.movable = true; a.capsule = false;
    PH.rest = { pos: a.pos.slice(), rot: a.rot.slice() };
    const walk = (ns) => { for (const n of ns || []) { for (const p of n.prims || []) if (p.material && /phone_screen/i.test(p.material.name || '')) PH.mat = p.material; walk(n.children); } };
    walk(a.nodes);
    if (!PH.mat) { devlog('warn', 'телефон: немає матеріалу phone_screen'); return false; }
    PH.cv = document.createElement('canvas'); PH.cv.width = SCR_W; PH.cv.height = SCR_H; PH.cx = PH.cv.getContext('2d');
    PH.tex = device.createTexture({ size: [SCR_W, SCR_H], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    PH.tex.__id = 'phone-screen-' + (++_gpuIdSeq);
    a.__mergedDirty = true; markBatchesDirty();
    return true;
  }
  const btnU = (i, n) => n === 2 ? (i ? 0.72 : 0.28) : 0.2 + i * 0.3;

  function drawIcon(cx, kind, x, y, r) {
    cx.save(); cx.translate(x, y); cx.strokeStyle = '#fff'; cx.fillStyle = '#fff'; cx.lineCap = 'round'; cx.lineJoin = 'round';
    if (kind === 'tri') {
      cx.lineWidth = r * 0.13; cx.beginPath();
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; cx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48 + r * 0.08); }
      cx.closePath(); cx.stroke();
    } else {   // трубка: дуга з потовщеними кінцями; «відбій» — повернута
      cx.rotate(kind === 'dec' ? Math.PI * 0.75 : 0);
      cx.lineWidth = r * 0.2; cx.beginPath(); cx.arc(0, r * 0.22, r * 0.42, Math.PI * 1.18, Math.PI * 1.82); cx.stroke();
      for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(s * r * 0.37, r * 0.04, r * 0.14, r * 0.09, s * 0.6, 0, Math.PI * 2); cx.fill(); }
    }
    cx.restore();
  }
  /* Пошук у браузері (глава 2): запит набирається по літері, потім видача — сайт університету й мапа. */
  function phoneDrawSearch() {
    const cx = PH.cx, W = SCR_W, H = SCR_H, t = PH.searchT || 0;
    const font = (px, w) => (w || 400) + ' ' + px + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    cx.fillStyle = '#f6f6f4'; cx.fillRect(0, 0, W, H);
    cx.textBaseline = 'middle'; cx.textAlign = 'center';
    cx.fillStyle = '#1b1b1b'; cx.font = font(24, 500); cx.fillText(PH.clock, W / 2, 46);
    // рядок пошуку
    const q = 'университет оларп', n = Math.min(q.length, Math.floor(t * 9));
    cx.fillStyle = '#e6e6e2'; roundRect(cx, 24, 84, W - 48, 64, 32); cx.fill();
    cx.textAlign = 'left'; cx.fillStyle = '#222'; cx.font = font(27);
    cx.fillText(q.slice(0, n) + ((t * 2) % 1 < 0.5 && n < q.length + 1 ? '|' : ''), 56, 116);
    const shown = t - q.length / 9 - 0.7;
    if (shown <= 0) return;
    const a = Math.min(1, shown * 3); cx.globalAlpha = a;
    let y = 196;
    cx.fillStyle = '#5f6368'; cx.font = font(20); cx.fillText('olarp.edu', 30, y);
    cx.fillStyle = '#1a0dab'; cx.font = font(31, 500); cx.fillText('Olarp University', 30, y + 40);
    cx.fillStyle = '#3c4043'; cx.font = font(22);
    const lines = ['Частный исследовательский университет.', 'Основан в 1891 году. Кампус открыт', 'для посетителей ежедневно до 21:00.'];
    lines.forEach((s, i) => cx.fillText(s, 30, y + 86 + i * 32));
    // мапа
    y = 420;
    cx.fillStyle = '#dfe8d8'; roundRect(cx, 24, y, W - 48, 250, 18); cx.fill();
    cx.save(); roundRect(cx, 24, y, W - 48, 250, 18); cx.clip();
    cx.strokeStyle = '#ffffff'; cx.lineWidth = 9;
    for (const [x0, y0, x1, y1] of [[24, y + 60, W, y + 120], [120, y, 180, y + 250], [24, y + 190, W, y + 170], [300, y, 260, y + 250]]) { cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x1, y1); cx.stroke(); }
    cx.fillStyle = '#c9dcbd'; cx.fillRect(190, y + 128, 70, 40);
    cx.fillStyle = '#ea4335'; cx.beginPath(); cx.arc(226, y + 118, 13, 0, Math.PI * 2); cx.fill();
    cx.beginPath(); cx.moveTo(214, y + 124); cx.lineTo(226, y + 146); cx.lineTo(238, y + 124); cx.fill();
    cx.restore();
    cx.fillStyle = '#202124'; cx.font = font(25, 500); cx.fillText('Olarp University', 30, y + 284);
    cx.fillStyle = '#5f6368'; cx.font = font(21); cx.fillText('1891 College Ave · 38 мин на автобусе', 30, y + 318);
    cx.globalAlpha = 1;
  }
  function roundRect(cx, x, y, w, h, r) {
    cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }
  function phoneDraw() {
    if (PH.mode === 'search') { phoneDrawSearch(); device.queue.copyExternalImageToTexture({ source: PH.cv }, { texture: PH.tex }, [SCR_W, SCR_H]); return; }
    const cx = PH.cx, W = SCR_W, H = SCR_H, t = PH.t;
    const g = cx.createRadialGradient(W * 0.5, H * 0.3, 20, W * 0.5, H * 0.45, H * 0.75);
    g.addColorStop(0, '#26324c'); g.addColorStop(0.55, '#0e1524'); g.addColorStop(1, '#04060a');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const font = (px, w) => (w || 400) + ' ' + px + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    cx.fillStyle = 'rgba(238,242,239,.55)'; cx.font = font(24, 500); cx.fillText(PH.clock, W / 2, 46);
    cx.fillStyle = '#f2f5f3'; cx.font = font(46, 500); cx.fillText(PH.caller, W / 2, H * 0.22);
    let sub = PH.sub;
    if (PH.mode === 'call') { const s = Math.floor(PH.callT); sub = '0' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    cx.fillStyle = 'rgba(238,242,239,.5)'; cx.font = font(26); cx.fillText(sub, W / 2, H * 0.22 + 54);
    const R = BTN_R * W, n = PH.btns.length;
    if (PH.mode === 'ring') {
      for (let i = 0; i < n; i++) {
        const b = PH.btns[i], x = btnU(i, n) * W, y = BTN_V * H, pr = PH.pressK === b.k ? PH.press : 0;
        for (let j = 0; j < 2; j++) {   // хвилі дзвінка
          const ph = ((t * 0.8 + j * 0.5 + i * 0.17) % 1);
          cx.strokeStyle = b.col; cx.globalAlpha = (1 - ph) * 0.35; cx.lineWidth = 3;
          cx.beginPath(); cx.arc(x, y, R * (1 + ph * 0.55), 0, Math.PI * 2); cx.stroke();
        }
        cx.globalAlpha = 1;
        const sc = 1 + pr * 0.22;
        if (pr > 0) { cx.shadowColor = b.col; cx.shadowBlur = 44 * pr; }
        cx.fillStyle = b.col; cx.beginPath(); cx.arc(x, y, R * sc, 0, Math.PI * 2); cx.fill();
        cx.shadowBlur = 0;
        drawIcon(cx, b.icon, x, y, R * sc);
        cx.fillStyle = 'rgba(242,245,243,.85)'; cx.font = font(22, 500); cx.fillText(b.label, x, y + R * 1.6);
      }
    } else if (PH.mode === 'call') {
      const x = W / 2, y = BTN_V * H;
      cx.fillStyle = '#ff3b30'; cx.beginPath(); cx.arc(x, y, R, 0, Math.PI * 2); cx.fill(); drawIcon(cx, 'dec', x, y, R);
    }
    if (PH.flash > 0) { cx.fillStyle = 'rgba(225,255,215,' + Math.min(1, PH.flash) + ')'; cx.fillRect(0, 0, W, H); }
    if (PH.glitch > 0) {
      for (let i = 0; i < 10; i++) {
        const y = Math.random() * H, hh = 8 + Math.random() * 70, dx = (Math.random() - 0.5) * 140;
        cx.drawImage(PH.cv, 0, y, W, hh, dx, y, W, hh);
        cx.fillStyle = ['rgba(255,0,80,.4)', 'rgba(0,255,140,.4)', 'rgba(80,120,255,.4)'][i % 3];
        cx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 12);
      }
    }
    device.queue.copyExternalImageToTexture({ source: PH.cv }, { texture: PH.tex }, [W, H]);
  }
  // екран увімкнути (дзвінок) / вимкнути: текстура кладеться на матеріал скла моделі
  function phoneScreen(mode, o) {
    if (!phoneInit()) return;
    o = o || {};
    const m = PH.mat, was = PH.on;
    PH.mode = mode; PH.on = mode !== 'off';
    if (PH.on) {
      if (o.caller != null) PH.caller = o.caller;
      if (o.sub != null) PH.sub = o.sub;
      if (o.clock != null) PH.clock = o.clock;
      if (o.btns) PH.btns = o.btns.map(k => BTN_ALL[k]);
      if (mode === 'call') PH.callT = 0;
      if (mode === 'search') PH.searchT = 0;
      PH.press = 0; PH.pressK = 0; PH.flash = 0;
      phoneDraw();
      m.emissiveStrength = mode === 'search' ? 1.25 : 3.5;   // білий браузер удень не має сліпити
      if (was) { PH.actor.__mergedDirty = true; markBatchesDirty(); }
      if (!was) {
        m.maps = m.maps || {};
        m.maps.emissive = { tex: PH.tex, view: PH.tex.createView(), src: 'phone-canvas', bitmap: null, needsWrite: false };
        m.emissive = [1, 1, 1];
        PH.light = makeLight('spot', { name: 'Свет телефона', pos: PH.actor.pos.slice(), dir: [0, 1, 0], color: [0.66, 0.76, 1.0], intensity: 0, range: 2.6, angle: 62, penumbra: 0.85 });
        PH.light.castShadow = false; lights.push(PH.light);
        PH.actor.__mergedDirty = true; markBatchesDirty();
      }
    } else if (was) {
      delete m.maps.emissive; m.emissive = [0, 0, 0]; m.emissiveStrength = 1;
      if (PH.light) { const i = lights.indexOf(PH.light); if (i >= 0) lights.splice(i, 1); PH.light = null; }
      PH.actor.__mergedDirty = true; markBatchesDirty();
    }
  }
  // пози «в руці» відносно камери кат-сцени
  function camBasis() {
    const c = Cine.cur, f = TO.fwd(c.yaw, c.pitch), r = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return { c, f, r, u };
  }
  function holdPose() {   // перед очима, трохи нижче центру кадру, екран до камери
    const { c, f, r, u } = camBasis();
    const pos = c.pos.map((v, i) => v + f[i] * 0.28 - u[i] * 0.03);
    const tl = 0.14, Y = f.map((v, i) => -v * Math.cos(tl) + u[i] * Math.sin(tl)), Z = u.map((v, i) => -v * Math.cos(tl) - f[i] * Math.sin(tl));
    return { pos, rot: qbasis(r, Y, Z) };
  }
  function earPose() {    // біля вуха (правий край кадру, майже поза ним)
    const { c, f, r, u } = camBasis();
    const pos = c.pos.map((v, i) => v + r[i] * 0.11 + f[i] * 0.04 - u[i] * 0.02);
    const Y = r.map(v => -v), Z = u.map(v => -v), X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]];
    return { pos, rot: qbasis(X, Y, Z) };
  }
  function phoneMove(to, secs, arc) {   // to: 'hold' | 'ear' | 'rest'
    const a = PH.actor;
    return new Promise(res => {
      PH.held = null;
      PH.lift = { from: { pos: a.pos.slice(), rot: a.rot.slice() }, to, t: 0, T: secs, arc: arc == null ? 0.05 : arc, res };
    });
  }
  const POSES = { hold: holdPose, ear: earPose, rest: () => PH.rest };
  function phoneTick(dt) {
    if (!PH.actor) return;
    PH.t += dt; if (PH.mode === 'call') PH.callT += dt; if (PH.mode === 'search') PH.searchT = (PH.searchT || 0) + dt;
    const a = PH.actor;
    if (PH.lift) {
      const L = PH.lift; L.t += dt; const x = Math.min(1, L.t / L.T), k = ease(x), pt = POSES[L.to]();
      a.pos = L.from.pos.map((v, i) => TO.lerp(v, pt.pos[i], k) + (i === 1 ? Math.sin(Math.PI * k) * L.arc : 0));
      a.rot = qslerp(L.from.rot, pt.rot, k);
      markTransformDirty(a);
      if (x >= 1) { PH.lift = null; PH.held = L.to === 'rest' ? null : L.to; L.res(); }
    } else if (PH.held) {   // рука: легке погойдування
      const p = POSES[PH.held](), s = PH.t;
      a.pos = p.pos.map((v, i) => v + [0.0025 * Math.sin(s * 1.3), 0.002 * Math.sin(s * 1.9 + 1), 0.0015 * Math.sin(s * 1.1 + 2)][i]);
      a.rot = qnorm(qmul(p.rot, [0.012 * Math.sin(s * 1.6), 0, 0.01 * Math.sin(s * 1.2 + 0.5), 1]));
      markTransformDirty(a);
    }
    // телефон у правій руці, доки його несуть або тримають (і в кат-сцені — тіло видно під камерою)
    const Bd = TO.Body;
    if (Bd && Bd.holdSet) { if (PH.lift || PH.held) Bd.holdSet('Right', a, Bd.GRIPS.phoneR); else Bd.holdDrop('Right', a); }
    if (PH.light) {
      const nrm = qrot(a.rot, [0, 1, 0]);   // нормаль скла: світить лише вперед від екрана
      PH.light.pos = nrm.map((v, i) => a.pos[i] + v * 0.012);
      PH.light.rot = rotFromDir(nrm);
      const pulse = PH.mode === 'ring' ? ((PH.t % 2.2) < 0.96 ? 1 : 0.8) : 0.75;
      PH.light.intensity = (PH.held === 'ear' ? 1.0 : 4.0) * pulse + PH.flash * 20;
    }
    if (PH.glitch > 0) PH.glitch -= dt;
    if (PH.on) phoneDraw();
  }
  async function pressAnim(k, secs) {
    PH.pressK = k; const t0 = performance.now();
    while (performance.now() - t0 < secs * 1000) { const x = (performance.now() - t0) / (secs * 1000); PH.press = Math.sin(Math.min(1, x * 1.6) * Math.PI * 0.5); await sleep(16); }
  }
  async function screenGlitch(sec) { PH.glitch = sec; S().glitch(sec); await sleep(sec * 1000); }

  /* ── У РУКАХ: бита й фотоаппарат (ті самі моделі, що лежать у світі). Пози — у базисі погляду гравця:
        r — праворуч, u — вгору, f — вперед. ── */
  const VM = { bat: null, cam: null, batRest: null, camRest: null, hasBat: false, hasCam: false,
    sw: -1, hitDone: false, up: 0, upT: 0, cd: 0, flash: 0, light: null, shown: false };
  const BAT_GRIP = -0.17;          // точка хвату вздовж локальної +y моделі (від центру до ручки)
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // ключі замаху: [час, хват (r,u,f), напрям биті від ручки до бочки (r,u,f)]
  const SWING = [
    [0.00, [0.21, -0.25, 0.42], [-0.25, 0.90, 0.15]],   // спокій: кисть на ручці — у нижньому правому куті кадру
    [0.10, [0.30, -0.18, 0.36], [0.35, 0.75, -0.55]],
    [0.20, [0.02, -0.24, 0.48], [-0.95, 0.10, 0.30]],
    [0.30, [-0.22, -0.34, 0.38], [-0.55, -0.35, -0.75]],
    [0.72, [0.21, -0.25, 0.42], [-0.25, 0.90, 0.15]],
  ];
  const SWING_HIT = 0.19, SWING_END = 0.72;
  function itemsInit() {
    if (!VM.bat) { VM.bat = TO.actor('Бита'); if (VM.bat) { VM.bat.movable = true; VM.batRest = { pos: VM.bat.pos.slice(), rot: VM.bat.rot.slice() }; } }
    if (!VM.cam) { VM.cam = TO.actor('Фотоаппарат'); if (VM.cam) { VM.cam.movable = true; VM.camRest = { pos: VM.cam.pos.slice(), rot: VM.cam.rot.slice() }; } }
  }
  function itemRest(a, rest) { if (a && rest) { a.pos = rest.pos.slice(); a.rot = rest.rot.slice(); markTransformDirty(a); } }
  function itemHide(a) { if (a) { a.pos = HIDE.slice(); markTransformDirty(a); } }
  function viewBasis() {
    const P = TO.Player, f = TO.fwd(P.yaw, P.pitch), r = [Math.cos(P.yaw), 0, -Math.sin(P.yaw)];
    return { e: P.eye(), f, r, u: cross(r, f) };
  }
  const toW = (B, v) => [0, 1, 2].map(i => B.r[i] * v[0] + B.u[i] * v[1] + B.f[i] * v[2]);
  function batPose(t) {
    let i = 0; while (i < SWING.length - 2 && t > SWING[i + 1][0]) i++;
    const A0 = SWING[i], A1 = SWING[i + 1], k = ease(TO.clamp((t - A0[0]) / (A1[0] - A0[0]), 0, 1));
    return { g: A0[1].map((v, j) => TO.lerp(v, A1[1][j], k)), d: nrm(A0[2].map((v, j) => TO.lerp(v, A1[2][j], k))) };
  }
  function vmCamera(on) {   // видошукач і FOV
    if (VM.shown === on) return; VM.shown = on;
    OV['to-vf'].classList.toggle('on', on); document.body.classList.toggle('to-vf', on);
  }
  function vmTick(dt, can) {
    const P = TO.Player, I = TO.Input;
    if (VM.cd > 0) VM.cd -= dt;
    if (can) {
      const l = I.hit('Mouse0'), r = I.hit('Mouse2');
      if (VM.hasCam) {
        if (r && VM.sw < 0) { VM.upT = VM.upT ? 0 : 1; S().cloth(0.18); }
        if (l) { if (VM.up > 0.95) St.photo(); else if (!VM.upT && VM.hasBat) vmSwing(); }
      } else if (VM.hasBat && (l || r)) vmSwing();
    } else VM.upT = 0;
    VM.up = TO.clamp(VM.up + (VM.upT ? 1 : -1) * dt / 0.28, 0, 1);
    // спалах
    if (VM.flash > 0) VM.flash = Math.max(0, VM.flash - dt / 0.35);
    OV['to-flash'].style.opacity = (VM.flash * VM.flash * 0.85).toFixed(3);
    if (VM.light) { VM.light.intensity = VM.flash > 0.6 ? 260 * VM.flash : 0; VM.light.pos = P.eye(); }
    const B = viewBasis(), ku = ease(VM.up);
    cam.fov = TO.lerp(70, 56, ku) * Math.PI / 180;
    vmCamera(can && VM.up > 0.97);
    // фотоаппарат: з-під кадру до ока; біля ока модель ховаємо — далі видошукач
    if (VM.cam && VM.hasCam) {
      if (!can || VM.up <= 0.001 || VM.up > 0.97) itemHide(VM.cam);
      else {
        // верх підйому — ~20 см від ока (не впритул: кисті й передпліччя різались площиною камери), далі — видошукач
        const lo = [0.06, -0.48, 0.34], hi = [0.0, -0.085, 0.2];
        const o = toW(B, lo.map((v, i) => TO.lerp(v, hi[i], ku)));
        VM.cam.pos = B.e.map((v, i) => v + o[i]);
        VM.cam.rot = qbasis(B.r.map(v => -v), B.u, B.f);
        markTransformDirty(VM.cam);
      }
    }
    // бита
    if (VM.bat && VM.hasBat) {
      if (VM.sw >= 0) {
        VM.sw += dt;
        if (!VM.hitDone && VM.sw >= SWING_HIT) { VM.hitDone = true; St.batImpact(); }
        if (VM.sw >= SWING_END) VM.sw = -1;
      }
      if (!can || VM.up > 0.5) itemHide(VM.bat);
      else {
        const { g, d } = batPose(VM.sw < 0 ? 0 : VM.sw);
        const sway = P.bobA || 0, sb = P.bob || 0;
        g[0] += Math.cos(sb) * 0.012 * sway; g[1] += Math.sin(sb * 2) * 0.01 * sway - ku * 0.6;
        const D = nrm(toW(B, d)), G = toW(B, g);
        let X = cross(D, B.f); if (Math.hypot(...X) < 1e-3) X = B.r.slice(); X = nrm(X);
        const Z = cross(X, D);
        VM.bat.rot = qbasis(X, D, Z);
        VM.bat.pos = B.e.map((v, i) => v + G[i] - D[i] * BAT_GRIP);
        markTransformDirty(VM.bat);
      }
    }
    /* у руках тіла (body.js holdSet): бита — права; фотоапарат — ліва знизу, права — коли бита вже опущена.
       Кисть іде до хвату, а предмет доводиться до фактичної кисті. */
    const Bd = TO.Body; if (!Bd || !Bd.holdSet) return;
    const camVis = !!(VM.cam && VM.hasCam && can && VM.up > 0.001 && VM.up <= 0.97);
    const batVis = !!(VM.bat && VM.hasBat && can && VM.up <= 0.5);
    if (batVis) Bd.holdSet('Right', VM.bat, Bd.GRIPS.batR);
    else if (camVis) Bd.holdSet('Right', VM.cam, Bd.GRIPS.camR);
    else { Bd.holdDrop('Right', VM.bat); Bd.holdDrop('Right', VM.cam); }
    if (camVis) Bd.holdSet('Left', VM.cam, Bd.GRIPS.camL); else Bd.holdDrop('Left', VM.cam);
  }
  function vmSwing() {
    if (VM.sw >= 0) return;
    VM.sw = 0; VM.hitDone = false;
    setTimeout(() => S().batSwing(), 60);
  }
  function vmReset() {
    VM.sw = -1; VM.up = 0; VM.upT = 0; VM.flash = 0; VM.cd = 0; vmCamera(false); cam.fov = 70 * Math.PI / 180;
    if (!VM.light) { VM.light = makeLight('point', { name: 'Вспышка', pos: TO.Player.eye(), color: [0.95, 0.97, 1.0], intensity: 0, radius: 22, castShadow: false }); lights.push(VM.light); }
  }

  /* ── ЗАПЕЧЕНЕ СВІТЛО ДОМУ (game/lightmaps/vertlight.lm2) — запечене для ВЕЧОРА: лампи горять,
        нічний місяць. Уночі лампи вимкнені, у Тріані місяць зелений і з іншого боку — там
        запечене неправильне (відскоки від вимкнених ламп, тіні від старого місяця), тож
        вимикаємо його й лишаємо реалтайм. Список одиниць ховаємо й повертаємо цілим. ── */
  let _lmSaved = null;
  function bakedLight(on) {
    try {
      if (typeof LMVERT === 'undefined') return;
      if (!on && LMVERT.units && LMVERT.units.length) { _lmSaved = LMVERT.units; LMVERT.units = []; markBatchesDirty(); }
      else if (on && _lmSaved && !(LMVERT.units && LMVERT.units.length)) { LMVERT.units = _lmSaved; _lmSaved = null; markBatchesDirty(); }
    } catch (e) { devlog('warn', 'запечене світло: ' + e.message); }
  }

  /* ── СВІТ: ніч → Тріан (небо — фізичний розрахунок атмосфери, sky_trian.py; без колірних фільтрів) ── */
  async function toTrian() {
    bakedLight(false);
    for (const l of lights) if (l.lightType === 'point' || l.lightType === 'spot') l.intensity = 0;
    const m = light('Луна');
    if (m) {
      const tp = PT.triangle, h = [6, 0, -4];
      m.color = [0.771, 1.0, 0.807];   // зелене джерело × пропускання атмосфери (друкує sky_trian.py)
      // пряме світло домінує над небом, як сонце вдень: тіні читаються, кольори предметів лишаються своїми
      m.intensity = 7.0;
      m.rot = rotFromDir([h[0] - tp[0], h[1] - tp[1], h[2] - tp[2]]);
    }
    try { _shadowDirty = true; _worldShadowDirty = true; } catch (e) { }
    try {
      const sky = findSkybox();
      if (sky) { sky.env = { brightness: 1, contrast: 1, saturation: 1, warmth: 0, sunPower: 1, rotation: 0 }; sky.hdrSrc = 'hdri/sky_trian_2k.hdr'; }
      await loadSkyboxTexture('hdri/sky_trian_2k.hdr', false);
    } catch (e) { devlog('warn', 'небо Тріану: ' + ((e && e.message) || e)); }
    const tri = TO.actor('Треугольник');
    if (tri) {
      tri.pos = PT.triangle.slice(); tri.rot = [0, 0, 0, 1]; markTransformDirty(tri);
      // світиться як джерело, але без перепалу: надто яскрава емісія давала квадратний ореол блуму
      const walk = (ns) => { for (const n of ns || []) { for (const pr of n.prims || []) if (pr.material) pr.material.emissiveStrength = 3.2; walk(n.children); } };
      walk(tri.nodes); tri.__mergedDirty = true; markBatchesDirty();
    }
    // повітря чистіше: легка зелена далечінь замість суцільної пелени
    try { window.__setAtmo({ density: 0.0006, inscatter: 0.35 }); } catch (e) { }
  }

  /* ── СВІТ: ранок глави 2 у звичайному світі. Небо — qwantani_morning (сонце на 20°), повернуте так, щоб
        сонце світило зі сходу-південного сходу у вікна спальні. Пряме світло — інтеграл диска з HDR
        (рушій при завантаженні обрізає яскравість до 60000, тож сам він диск недооцінив би).
        Запечене денне світло дому (game/day/lightmaps) — якщо є; вечірнє тут неправильне. ── */
  const DAY = { hdr: 'hdri/sky_morning_2k.hdr', rot: 21.07, sunDir: [0.908, 0.342, 0.243], col: [1.0, 0.816, 0.592], E: 9.3 };
  let _dayLm = null;
  async function toDay() {
    bakedLight(false); _lmSaved = null;
    for (const l of lights) if (l.lightType === 'point' || l.lightType === 'spot') l.intensity = 0;
    if (BULB.hum) { BULB.hum.stop(0.5); BULB.hum = null; }
    if (BULB.light) { const i = lights.indexOf(BULB.light); if (i >= 0) lights.splice(i, 1); BULB.light = null; }
    for (const L of [NB.lamp, NB.hall]) if (L) { const i = lights.indexOf(L); if (i >= 0) lights.splice(i, 1); }
    NB.lamp = NB.hall = null; NB.on = false;
    try {
      const sky = findSkybox();
      if (sky) { sky.env = { brightness: 1, contrast: 1, saturation: 1, warmth: 0, sunPower: 1, rotation: DAY.rot }; sky.hdrSrc = DAY.hdr; }
      await loadSkyboxTexture(DAY.hdr, false);
    } catch (e) { devlog('warn', 'денне небо: ' + ((e && e.message) || e)); }
    const m = light('Луна');
    if (m) { m.color = DAY.col.slice(); m.intensity = DAY.E; m.rot = rotFromDir(DAY.sunDir.map(v => -v)); }
    try { _shadowDirty = true; _worldShadowDirty = true; } catch (e) { }
    const tri = TO.actor('Треугольник'); if (tri) { tri.pos = HIDE.slice(); markTransformDirty(tri); }
    crShow(false);
    try { window.__atmoCalibrate && window.__atmoCalibrate(); } catch (e) { }
    // денне запечене світло дому
    try {
      if (!_dayLm && window.__httpDir) {
        const dir = window.__httpDir('/game/day', 'day');
        if (await window.__lmLoadVertFromDisk(dir)) { window.__lmRebindVert(); _dayLm = true; }
        else _dayLm = false;
      }
    } catch (e) { devlog('warn', 'денне запечене світло: ' + ((e && e.message) || e)); _dayLm = false; }
  }
  window.__toDayEnv = toDay;   // для запікання денного світла (tools/bake_day.js)

  /* ── КОМОРА: двері незачинені, горить гола лампочка (мерехтить, гуде) ── */
  const BULB = { light: null, hum: null, t: 0, dip: 0 };
  function laundry(open, ajar) {
    const d = doorBy('door_laundry');
    if (d) { d.locked = !open; d.open = d.target = open ? (ajar || 0) : 0; d.actor.rot = TO.qyaw(d.yaw()); markTransformDirty(d.actor); }
    if (open && !BULB.light) {
      BULB.light = makeLight('point', { name: 'Лампа кладовки', pos: PT.bulb, color: [1.0, 0.8, 0.55], intensity: 26, radius: 5.0, sourceRadius: 0.03 });
      lights.push(BULB.light);
      BULB.hum = S().bulb(PT.bulb);
    }
  }
  function bulbTick(dt) {
    if (!BULB.light) return;
    BULB.t -= dt;
    if (BULB.t <= 0) { BULB.dip = Math.random() < 0.22 ? 0.08 + Math.random() * 0.3 : 1; BULB.t = BULB.dip < 1 ? 0.04 + Math.random() * 0.12 : 0.3 + Math.random() * 2.5; }
    BULB.light.intensity = 26 * BULB.dip * (0.96 + Math.random() * 0.04);
  }
  /* ── СУСІДИ: двері навстіж, у кімнаті горить настільна лампа, у передпокої — тьмяна лампочка ── */
  const NB = { on: false, lamp: null, hall: null, t: 0 };
  function neighborOpen(on) {
    const d = doorBy('door_nb');
    if (d) { d.locked = !on; d.open = d.target = on ? 0.92 : 0; d.actor.rot = TO.qyaw(d.yaw()); markTransformDirty(d.actor); }
    if (on && !NB.on) {
      NB.on = true;
      NB.lamp = makeLight('point', { name: 'Лампа соседей', pos: PT.nbLamp, color: [1.0, 0.78, 0.5], intensity: 16, radius: 4.5, sourceRadius: 0.04 });
      NB.hall = makeLight('point', { name: 'Прихожая соседей', pos: PT.nbHall, color: [1.0, 0.85, 0.65], intensity: 5, radius: 4.2, castShadow: false });
      lights.push(NB.lamp, NB.hall);
    }
  }
  function nbTick(dt) {
    if (!NB.hall) return;
    NB.t += dt;
    NB.hall.intensity = 5 * (Math.sin(NB.t * 37) > 0.97 ? 0.3 : 1);   // зрідка блимає
  }
  const doorShut = () => { const fd = doorBy('door_front'); return !!fd && fd.target < 0.5 && fd.open < 0.08; };
  function setDoor(n, open) { const d = doorBy(n); if (d) { d.open = d.target = open; d.actor.rot = TO.qyaw(d.yaw()); markTransformDirty(d.actor); } }

  /* ── ГЛАВА ── */
  window.__toDbg = { CR, VM, HP, BULB, fxOff: false };   // перемикачі для замірів і перевірок з консолі
  // спільні засоби для інших глав (story_ch2.js): затемнення, репліки, кат-сцени
  TO.Kit = { sleep, fade, card, say, hint, interact, spawnAt, cineSet, cineStart, cineTo, cineEnd, cineTick, yawTo, pitchTo, Cine, OV, glitch, preloadVO, buildOverlays };
  const St = TO.Story = {
    VM,   // для перевірки хвату (знімки): стан биты й фотоаппарата
    phase: 'menu', flags: {}, amb: null, busy: false,

    boot() {
      buildOverlays();
      TO.Game.story = this;
      TO.Game.cine = cineTick;
      // кампус (глава 2) — інша сцена, сюжет у story_ch2.js
      if (/^ch2/.test(window.__toLevel || '') && TO.Story2) { TO.Game.story = TO.Story2; return TO.Story2.boot(); }
      TO.Game.footstep = (sprint) => S().step(sprint, surfaceAt(TO.Player.pos));
      const sfx = S().load();   // ~4 МБ семплів — поки гравець у меню
      // браузер не дає звуку грати до першого кліку: перший клік (захоплення миші) його й будить
      window.addEventListener('mousedown', () => { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); });
      // перехідник для перевірки: /play?cp=street — одразу в гру з цього місця, без меню
      // (evening | night | trian | home | bat | tv | cam | street)
      const qcp = (/[?&]cp=(\w+)/.exec(location.search) || [])[1];
      // повернення з глави 2 (перезавантаження сторінки): чорний екран, перший клік — далі
      if (sessionStorage.getItem('to.auto') === '1' && !qcp) {
        sessionStorage.removeItem('to.auto');
        TO.Player.frozen = true; fade(1, 0);
        const go = () => { window.removeEventListener('mousedown', go); sfx.then(() => this.begin(localStorage.getItem(CP_KEY) || 'evening')); };
        window.addEventListener('mousedown', go);
        return;
      }
      if (qcp && (CPS[qcp] || ['evening', 'night', 'trian', 'morning', 'ch2home'].includes(qcp))) {
        localStorage.setItem(CP_KEY, qcp);
        sfx.then(() => this.begin(qcp));
        return;
      }
      this.showMenu();
    },
    showMenu() {
      this.phase = 'menu';
      const cp = localStorage.getItem(CP_KEY);
      OV['m-cont'].style.display = cp ? '' : 'none';
      OV['to-menu'].classList.add('on');
      I.uiMode = true; TO.Player.frozen = true;
      OV['m-new'].onclick = () => { for (const k of [CP_KEY, 'to.scene', 'to.ch2.cp', 'to.ch2.st', 'to.ch2.key']) localStorage.removeItem(k); this.begin('evening'); };
      OV['m-cont'].onclick = () => this.begin(cp || 'evening');
    },
    begin(cp) {
      A.ensure(); if (A.ctx.state === 'suspended') A.ctx.resume();
      preloadVO();
      OV['to-menu'].classList.remove('on');
      I.uiMode = false; I.lock();
      if (CPS[cp]) return this.trianResume(cp);
      ({ evening: () => this.evening(), night: () => this.night(), trian: () => this.trian(false), morning: () => this.morning(),
         ch2home: () => this.homeEvening() })[cp || 'evening']();
    },
    save(cp) { localStorage.setItem(CP_KEY, cp); },
    ambient(kind) { if (this.amb) this.amb.stop(1.2); this.amb = S().ambient(kind); },

    /* ВЕЧІР */
    async evening() {
      this.phase = 'evening'; this.flags = {};
      bakedLight(true);
      await fade(1, 0);
      spawnAt(PT.spawnEvening); TO.Player.frozen = false;
      this.ambient('night');
      await fade(0, 1.6);
      await sleep(600);
      await say('h_home');
      this.tvIt = interact({ pos: PT.tv, r: 0.5, label: 'Выключить', use: () => { S().tvPower(PT.tv); tvOff(); this.afterTV(); } });
    },
    afterTV() {
      if (this.flags.tvDone) return; this.flags.tvDone = true;
      this.tvIt.enabled = false;
      setTimeout(() => {
        this.ring = S().ring(PT.phone, false);
        phoneScreen('ring', { caller: 'Дэнни', sub: 'входящий вызов', clock: '21:47', btns: ['acc', 'dec'] });
        setTimeout(() => this.friendCall(), 2200);
      }, 1800);
    },
    // дзвінок: кат-сцена — підходить до тумбочки, бере телефон; 2 кнопки (Принять / Отклонить)
    async friendCall() {
      if (this.busy) return; this.busy = true;
      const stand = E(11.45, 3.7, FL + 1.62);
      const look = () => [yawTo(stand, PT.phone), pitchTo(stand, PT.phone)];
      if (!inBedroom(TO.Player.pos)) { await fade(1, 0.6); cineSet(stand, ...look()); await fade(0, 0.6); }
      else { cineStart(); await cineTo(stand, ...look(), 2.4, true); }
      await sleep(300);
      S().phonePick(PT.phone); S().cloth(0.25);
      await Promise.all([phoneMove('hold', 1.2), cineTo(stand, Cine.cur.yaw, -0.12, 1.2)]);
      // кат-сцена: глянув, хто дзвонить, — і сам приймає
      await sleep(900);
      await pressAnim(1, 0.4);
      S().tap(PT.phone);
      if (this.ring) { this.ring.stop(); this.ring = null; }
      phoneScreen('call', { sub: '' });
      S().cloth(0.2);
      await Promise.all([phoneMove('ear', 0.9, 0.02), cineTo(stand, Cine.cur.yaw - 0.5, -0.05, 1.6)]);
      for (const id of ['d_1', 'h_1', 'd_2', 'h_2', 'd_3', 'h_3']) await say(id);
      // поклав трубку на тумбочку
      S().tap(PT.phone);
      await Promise.all([phoneMove('hold', 0.8, 0.0), cineTo(stand, ...look(), 0.8)]);
      phoneScreen('off');
      await phoneMove('rest', 1.0, 0.03);
      S().phoneDown(PT.phone);
      await sleep(300);
      await cineTo(POSE.bedEdge.pos, POSE.bedEdge.yaw + 0.35, -0.25, 2.6, true);
      S().bed('rustle', 0.45);
      await say('h_sleep');
      setTimeout(() => S().bed('up', 0.4), 600);
      await cineTo(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch, 3.0);
      await sleep(500);
      await fade(1, 2.0);
      S().click(PT.bed);
      setLight('Свет спальни', 0); setLight('Свет холла 0', 0); setLight('Свет холла 1', 0);
      bakedLight(false);
      card('03:00', true); await sleep(2000); card('', false);
      this.busy = false;
      this.night();
    },

    /* НІЧ: дзвінок о третій. Повертається до телефона, підводиться, бере його; «Сыклонить» натискається сам */
    async night() {
      this.phase = 'night'; this.save(this.ch2end ? 'ch2home' : 'night'); this.flags = {}; this.busy = true;
      tvOff(); bakedLight(false);
      setLight('Свет спальни', 0); setLight('Свет холла 0', 0); setLight('Свет холла 1', 0);
      TO.World.interact.length = 0;
      phoneInit();
      if (PH.actor && PH.rest) { PH.lift = null; PH.held = null; PH.actor.pos = PH.rest.pos.slice(); PH.actor.rot = PH.rest.rot.slice(); markTransformDirty(PH.actor); }
      await fade(1, 0);
      cineSet(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch);
      this.ambient('night');
      await fade(0, 2.6);
      await sleep(900);
      phoneScreen('ring', { caller: this.ch2end ? 'Дэнни' : 'Неизвестный номер', sub: 'входящий вызов', clock: '03:00', btns: ['acc', 'dec', 'sy'] });
      this.ring = S().ring(PT.phone, true);
      await sleep(1600);
      S().bed('rustle', 0.4);
      await cineTo(POSE.lie.pos, yawTo(POSE.lie.pos, PT.phone), pitchTo(POSE.lie.pos, PT.phone) * 0.6, 1.8);
      if (!this.ch2end) await say('h_night'); else await sleep(900);
      const sp = POSE.sitPhone.pos;
      S().bed('up', 0.5);
      await cineTo(sp, yawTo(sp, PT.phone), pitchTo(sp, PT.phone), 2.2);
      await sleep(300);
      S().phonePick(PT.phone); S().cloth(0.25);
      await Promise.all([phoneMove('hold', 1.3), cineTo(sp, Cine.cur.yaw, -0.1, 1.3)]);
      if (this.ring) { this.ring.stop(); this.ring = null; }
      // кат-сцена без вибору гравця: Ник тягнеться до «Принять» — екран ламається — третя кнопка тисне себе сама
      if (!this.ch2end) await say('h_buttons'); else await sleep(1200);
      await sleep(700);
      await pressAnim(1, 0.35);
      S().tap(PT.phone);
      await screenGlitch(0.7);
      PH.press = 0; PH.pressK = 0;
      await sleep(600);
      S().glitch(0.3);
      S().swell(0.55);
      await pressAnim(3, 1.3);
      for (let i = 1; i <= 16; i++) { PH.flash = i / 16; await sleep(25); }
      S().flash(0.9); S().sting(0.6);
      if (this.amb) { this.amb.stop(0.3); this.amb = null; }
      await fade(1, 0.15, '#f4fff4');
      phoneScreen('off');
      PH.lift = null; PH.held = null;
      if (PH.rest) { PH.actor.pos = PH.rest.pos.slice(); PH.actor.rot = PH.rest.rot.slice(); markTransformDirty(PH.actor); }
      await toTrian();
      I.lock();
      this.busy = false;
      this.trian(true);
    },

    /* ТРІАН: прокидається лежачи, підводиться */
    async trian(fromFlash) {
      this.phase = 'trian'; if (!this.ch2end) this.save('trian'); this.flags = {}; this.busy = true; this.step = 'chase1';
      TO.World.interact.length = 0; itemsInit();
      if (!fromFlash) { await fade(1, 0); await toTrian(); }
      // двері зачинені: гравець сам виходить зі спальні й з дому
      for (const n of ['door_front', 'door_bedroom']) { const d = doorBy(n); if (d) { d.locked = false; d.open = 0; d.target = 0; d.actor.rot = TO.qyaw(d.yaw()); markTransformDirty(d.actor); } }
      cineSet(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch);
      this.ambient('trian');
      await fade(0, fromFlash ? 3.2 : 1.8, fromFlash ? '#f4fff4' : '#000');
      OV['to-fade'].style.background = '#000';
      await sleep(600); if (!this.ch2end) await say('h_wake'); else await sleep(1400);   // наприкінці глави 2 — без «Почему всё зелёное?»: він уже знає
      S().bed('up', 0.5);
      await cineTo(POSE.sitUp.pos, POSE.sitUp.yaw, POSE.sitUp.pitch, 2.6);
      await sleep(300);
      S().cloth(0.3);
      await cineTo(POSE.stand.pos, POSE.stand.yaw, POSE.stand.pitch, 1.8);
      cineEnd({ pos: E(10.9, 2.6, FL) });
      this.flags.awake = true; this.busy = false;
      if (this.ch2end) this.ch2stop();
    },
    // кінець глави 2: прокинувся в Тріані — далі сюжет ще не написаний
    async ch2stop() {
      this.busy = true; TO.Player.frozen = true;
      await sleep(2500);
      await fade(1, 2.5);
      if (this.amb) this.amb.stop(2);
      card('Продолжение следует', true);
      localStorage.removeItem(CP_KEY); localStorage.removeItem('to.ch2.cp'); localStorage.removeItem('to.ch2.st');
      await sleep(5000);
      location.replace(location.pathname);   // без ?level=/?cp= — інакше тестове посилання знову відкрило б ту саму сцену
    },
    /* ГЛАВА 2, ВЕЧІР ВДОМА: після лабораторії Ник отямився вдома (ТВ вимкнений). Не розуміє, чому не спрацювало, —
       здогадується, що ламати треба й там, куди забирає дзвінок. Дзвонить Дэнни: «набери о третій». Спати. */
    async homeEvening() {
      this.phase = 'evening'; this.ch2end = true; this.save('ch2home'); this.flags = { tvDone: true, tv: true, head: true }; this.busy = true;
      bakedLight(true); tvOff(); hint(null);
      TO.World.interact.length = 0;
      phoneInit();
      if (PH.actor && PH.rest) { PH.lift = null; PH.held = null; PH.actor.pos = PH.rest.pos.slice(); PH.actor.rot = PH.rest.rot.slice(); markTransformDirty(PH.actor); }
      await fade(1, 0);
      cineSet(POSE.bedEdge.pos, POSE.bedEdge.yaw + 0.25, -0.35);
      this.ambient('night');
      await sleep(800);
      card('21:36', true); await sleep(1800); card('', false);
      await fade(0, 2.4);
      S().gasp(); Cine.shake = 0.2;
      await sleep(1400);
      await cineTo(POSE.bedEdge.pos, POSE.bedEdge.yaw + 0.1, -0.5, 2.4);
      await say('h2_home1');
      await sleep(1600);
      await cineTo(POSE.bedEdge.pos, POSE.bedEdge.yaw - 0.15, -0.05, 2.6);
      await sleep(700);
      await say('h2_home2');
      await sleep(600);
      // бере телефон з тумбочки, набирає Дэнни
      const sp = POSE.sitPhone.pos;
      S().bed('rustle', 0.4);
      await cineTo(sp, yawTo(sp, PT.phone), pitchTo(sp, PT.phone), 2.2);
      S().phonePick(PT.phone); S().cloth(0.25);
      phoneScreen('call', { caller: 'Дэнни', sub: '', clock: '21:38' });
      await Promise.all([phoneMove('hold', 1.1), cineTo(sp, Cine.cur.yaw, -0.1, 1.1)]);
      for (let i = 0; i < 2; i++) { S().tap(PT.phone); await sleep(260); }
      await sleep(500);
      S().cloth(0.2);
      await Promise.all([phoneMove('ear', 0.9, 0.02), cineTo(sp, Cine.cur.yaw - 0.45, 0.0, 1.5)]);
      await sleep(1800);
      for (const id of ['h2_c1', 'd2_3', 'h2_c2', 'd2_4', 'h2_c3']) await say(id);
      S().tap(PT.phone);
      await Promise.all([phoneMove('hold', 0.7, 0.0), cineTo(sp, yawTo(sp, PT.phone), pitchTo(sp, PT.phone), 0.8)]);
      phoneScreen('off');
      await phoneMove('rest', 0.9, 0.03); S().phoneDown(PT.phone);
      await sleep(500);
      S().bed('rustle', 0.45);
      await cineTo(POSE.bedEdge.pos, POSE.bedEdge.yaw + 0.35, -0.25, 1.8);
      setTimeout(() => S().bed('up', 0.4), 500);
      await cineTo(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch, 3.0);
      await sleep(900);
      await fade(1, 2.0);
      S().click(PT.bed);
      setLight('Свет спальни', 0); setLight('Свет холла 0', 0); setLight('Свет холла 1', 0);
      bakedLight(false);
      card('03:00', true); await sleep(2000); card('', false);
      this.busy = false;
      this.night();
    },
    // з'являється, лише коли гравець відійшов від дому; кат-сцена — потім керування повертається
    async encounter() {
      if (this.busy) return; this.busy = true; this.flags.met = true;
      const P = TO.Player, p = P.pos, f = TO.fwd(P.yaw, 0);
      const sx = Math.abs(f[0]) > 0.25 ? Math.sign(f[0]) : (p[0] < 6 ? -1 : 1);
      crReset('A', [p[0] + sx * 24, 0, 19.5], 'idle'); crUpdate(0);
      const head = () => [CR.pos[0], CR.pos[1] + 1.6, CR.pos[2]];
      cineStart();
      const eye = Cine.cur.pos.slice();
      S().braam(0.75);
      await cineTo(eye, yawTo(eye, head()), pitchTo(eye, head()), 1.6);
      await sleep(900);
      if (!this.flags.retry) await say('h_hey'); else await sleep(500);
      CR.state = 'walk';
      S().heart(true, 0.35);
      await sleep(1600);
      Cine.shake = 0.4;
      CR.state = 'run'; CR.snd && CR.snd.scream(); S().gasp();
      S().heart(true, 0.6); S().panting(true, 0.4);
      if (!this.flags.retry) setTimeout(() => say('h_run'), 450);
      await cineTo(eye.map((v, i) => v - (i === 1 ? 0 : (head()[i] - v) * 0.02)), yawTo(eye, head()), pitchTo(eye, head()), 0.5);
      cineEnd({ pos: [p[0], p[1], p[2]] });
      this.busy = false;
    },
    async catchPlayer() {
      if (this.busy) return; this.busy = true;
      CR.state = 'idle';
      cineStart(); Cine.shake = 0.6;
      await cineTo(Cine.cur.pos, yawTo(Cine.cur.pos, CR.pos), 0.05, 0.25);
      CR.snd && CR.snd.scream();
      S().sting(1.0); await glitch(0.5);
      await fade(1, 0.25);
      crShow(false); S().heart(false); S().panting(false);
      this.flags = { awake: true, retry: true, sky: true };
      cineEnd(PT.trianRetry); TO.Player.yaw = PT.trianRetry.yaw;
      await sleep(900); await fade(0, 1.2);
      this.busy = false;
    },
    // забіг у дім і зачинив двері: без кат-сцени — істота б'ється у двері, відходить і блукає довкола дому
    reachedHome() {
      this.flags.home = true; this.step = 'findbat';
      const doorP = [6, 1.55, -0.1];
      CR.state = 'linger';
      setTimeout(() => S().door(doorP, true), 150);
      setTimeout(() => S().door(doorP, true), 800);
      setTimeout(() => { if (CR.state === 'linger') { CR.state = 'wander'; CR.wi = nearestWander(CR.pos); } }, 2600);
      S().panting(true, 0.3); S().heart(true, 0.3); this.chasing = true;
      setTimeout(() => say('h_door'), 1700);
      itemsInit(); laundry(true, 0.14); this.batItem();
      this.cp = 'home'; this.save('home');
    },

    /* ── друга половина: бита, бій, ТВ, фотоаппарат ── */
    batItem() {
      itemRest(VM.bat, VM.batRest);
      this.batIt = interact({ pos: [8.97, FL + 0.47, -8.4], r: 0.4, label: 'Взять', use: () => this.takeBat() });
      this.batIt.enabled = true;
    },
    takeBat() {
      this.batIt.enabled = false;
      VM.hasBat = true; vmReset(); S().cloth(0.35);
      Object.assign(HP, { on: true, v: 100, flash: 0, dead: false });
      say('h_bat');
      this.step = 'fight'; this.cp = 'bat'; this.save('bat');
    },
    camItem() {
      itemRest(VM.cam, VM.camRest);
      const c = VM.camRest ? VM.camRest.pos : PT.tv;
      this.camIt = interact({ pos: [c[0], c[1] + 0.05, c[2]], r: 0.3, label: 'Взять', use: () => this.takeCam() });
      this.camIt.enabled = true;
    },
    takeCam() {
      this.camIt.enabled = false;
      VM.hasCam = true; itemHide(VM.cam); S().cloth(0.3);
      say('h_camera');
      hint([['ПКМ', 'показать или спрятать камеру'], ['ЛКМ', 'снимок']], 12);
      this.step = 'hunt'; this.cp = 'cam'; this.save('cam');
    },
    // стан світу на чекпоінті (після «Продолжить» з меню і коли істота схопила)
    setupCP(cp) {
      const lv = { home: 0, bat: 1, tv: 2, cam: 3, street: 4 }[cp] || 0;
      this.cp = cp;
      this.flags = { awake: true, met: true, home: true, sky: true, light: lv > 0, hit: lv >= 2, hintHit: lv >= 2, crumble: lv >= 2, again: lv >= 2 };
      this.step = ['findbat', 'fight', 'afterTV', 'hunt', 'street'][lv];
      this.chasing = false; this.calm = 0; this.deadT = 0;
      TO.World.interact.length = 0;
      tvOff(); hint(null);
      setDoor('door_front', 0); setDoor('door_bedroom', 0);
      itemsInit(); laundry(true, lv === 0 ? 0.14 : 0);
      VM.hasBat = lv >= 1; VM.hasCam = lv >= 3; vmReset();
      Object.assign(HP, { on: lv >= 1, v: 100, flash: 0, shake: 0, kb: null, dead: false });
      if (!VM.hasBat) this.batItem();
      if (!VM.hasCam) { itemRest(VM.cam, VM.camRest); if (lv === 2) this.camItem(); } else itemHide(VM.cam);
      if (lv >= 4) { crShow(false); CR.alive = false; neighborOpen(true); this.noteItem(); }
      else { crReset('A', WANDER[0], 'wander'); neighborOpen(false); }
      S().heart(false); S().panting(false);
    },
    async trianResume(cp) {
      this.phase = 'trian'; this.busy = true;
      await fade(1, 0);
      await toTrian();
      this.ambient('trian');
      this.setupCP(cp);
      spawnAt(CPS[cp]);
      await fade(0, 1.6);
      this.busy = false;
    },
    // не встиг ударити — істота хапає, повернення до автозбереження
    async caught() {
      if (this.busy) return; this.busy = true;
      CR.state = 'idle'; hint(null);
      cineStart(); Cine.shake = 0.6;
      const h = [CR.pos[0], CR.pos[1] + 1.5, CR.pos[2]];
      await cineTo(Cine.cur.pos, yawTo(Cine.cur.pos, h), pitchTo(Cine.cur.pos, h), 0.25);
      CR.snd && CR.snd.scream(); S().sting(1.0); await glitch(0.5);
      await fade(1, 0.25);
      await this.respawn();
    },
    async respawn() {
      const cp = this.cp || localStorage.getItem(CP_KEY) || 'home';
      this.setupCP(cp);
      cineEnd(CPS[cp]); TO.Player.yaw = CPS[cp].yaw; TO.Player.pitch = 0;
      await sleep(900); await fade(0, 1.2);
      this.busy = false;
    },
    // удар істоти по гравцю
    hurt() {
      const P = TO.Player;
      HP.v -= 21 + Math.random() * 6; HP.last = performance.now();
      S().hurtHit(); setTimeout(() => S().hurtVoice(), 80);
      HP.flash = 1; HP.shake = 0.55;
      const dx = P.pos[0] - CR.pos[0], dz = P.pos[2] - CR.pos[2], L = Math.hypot(dx, dz) || 1;
      HP.kb = { x: dx / L * 2.3, z: dz / L * 2.3, t: 0.3 };
      P.pitch = TO.clamp(P.pitch + 0.16, -1.4, 1.4); P.yaw += (Math.random() - 0.5) * 0.35;
      S().heart(true, 0.5 + 0.4 * (1 - Math.max(0, HP.v) / 100));
      if (HP.v <= 40 && !HP.ring) { HP.ring = true; S().tinnitus(0.3); setTimeout(() => { HP.ring = false; }, 9000); }
      if (HP.v <= 0) this.died();
    },
    // 4–5-й удар: падає, червоне, темрява, автозбереження
    async died() {
      if (this.busy) return; this.busy = true;
      HP.dead = true; HP.kb = null; HP.shake = 0; CR.state = 'idle'; hint(null);
      cineStart(); Cine.shake = 0.4;
      const c = Cine.cur.pos, down = [c[0], c[1] - 1.4, c[2]];
      S().bodyFall(down); S().tinnitus(0.55);
      await cineTo(down, Cine.cur.yaw + 0.6, 0.5, 0.75);
      CR.snd && CR.snd.scream();
      await sleep(700);
      await fade(1, 1.4);
      await this.respawn();
    },
    // момент удару битою: істота попереду, ближче ~2.4 м
    batImpact() {
      if (!CR.on || !CR.alive || !ALIVE_ST.includes(CR.state)) return;
      const P = TO.Player, dx = CR.pos[0] - P.pos[0], dz = CR.pos[2] - P.pos[2], d = Math.hypot(dx, dz);
      if (d > 2.4) return;
      const f = TO.fwd(P.yaw, 0);
      if ((dx * f[0] + dz * f[2]) / Math.max(1e-3, d) < Math.cos(0.95)) return;
      const hp = [CR.pos[0], CR.pos[1] + 1.2, CR.pos[2]];
      S().batHit(hp); P.pitch = Math.min(1.4, P.pitch + 0.03);
      this.flags.hit = true; this.chasing = true;
      if (CR.solid) {
        CR.hp--; S().crPain(hp);
        if (CR.hp <= 0) return this.crDie();
        CR.state = 'stagger'; CR.lt = 0.9; CR.kb = { x: dx / d * 1.7, z: dz / d * 1.7, t: 0.25 };
      } else {
        crScatter(false);
        if (!this.flags.crumble) { this.flags.crumble = true; setTimeout(() => say('h_crumble'), 450); }
      }
    },
    crDie() {
      CR.state = 'dead'; CR.alive = false; CR.fall = 0; this.deadT = 0;
      S().crSmash([CR.pos[0], CR.pos[1] + 1.2, CR.pos[2]]);
      setTimeout(() => S().bodyFall(CR.pos), 550);
      if (CR.snd) { CR.snd.stop(); CR.snd = null; }
      setTimeout(() => say('h_down'), 1500);
      setTimeout(() => { if (CR.state === 'dead') { S().heart(false); S().panting(false); this.chasing = false; } }, 3500);
    },
    // знімок: вимірювання. Перша істота стає матеріальною, друга зникає
    photo() {
      if (VM.cd > 0) return; VM.cd = 1.5;
      S().camShutter(); VM.flash = 1;
      setTimeout(() => S().camWind(), 380); setTimeout(() => S().camCharge(), 700);
      hint(null);
      if (!CR.on || !CR.alive || !ALIVE_ST.includes(CR.state)) return;
      const P = TO.Player, e = P.eye(), f = TO.fwd(P.yaw, P.pitch), c = [CR.pos[0], CR.pos[1] + 1.1, CR.pos[2]];
      const v = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], L = Math.hypot(v[0], v[1], v[2]);
      if (L > 40 || (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / L < Math.cos(0.5)) return;
      if (CR.kind === 'A') {
        if (CR.solid) return;
        CR.solid = true; CR.hp = 3; CR.sp = 3.4; CR.state = 'stagger'; CR.lt = 1.1; CR.kb = null;
        S().glitch(0.35); S().sting(0.7);
        setTimeout(() => say('h_solid'), 700);
      } else {
        crScatter(true); S().swell(0.5);
      }
    },
    spawnSecond() {
      this.step = 'final';
      const P = TO.Player, f = TO.fwd(P.yaw, 0);
      let q = [P.pos[0] + f[0] * 20, 0, P.pos[2] + f[2] * 20];
      if (!outside(q)) q = reformSpot(20);
      crReset('B', q, 'walk');
      S().braam(0.7); say('h_second');
      S().heart(true, 0.5); this.chasing = true;
      setTimeout(() => { if (CR.kind === 'B' && CR.state === 'walk') CR.state = 'run'; }, 2200);
    },
    // обидва мутанти — усе: тиша, вулиця; у сусідів через дорогу відчинено й горить світло
    async afterSecond() {
      this.step = 'street'; hint(null);
      neighborOpen(true); this.noteItem();
      this.cp = 'street'; this.save('street');
      await sleep(1200); say('h_gone');
      setTimeout(() => { S().heart(false); S().panting(false); this.chasing = false; }, 2500);
    },
    noteItem() {
      this.noteIt = interact({ pos: PT.note, r: 0.28, label: 'Прочитать', use: () => this.openNote() });
      this.noteIt.enabled = true;
    },
    openNote() {
      if (this.noteOpen) return;
      this.noteOpen = true; TO.Player.frozen = true; hint(null);
      S().cloth(0.25); OV['to-note'].classList.add('on');
    },
    closeNote() {
      this.noteOpen = false; TO.Player.frozen = false;
      S().cloth(0.2); OV['to-note'].classList.remove('on');
      if (this.step === 'street') {   // далі — додому спати; без підказок
        this.step = 'sleep';
        this.bedIt = interact({ pos: PT.bed, r: 0.9, label: 'Спать', use: () => this.sleepEnd() });
        this.bedIt.enabled = true;
      }
    },
    async sleepEnd() {
      if (this.busy) return; this.busy = true; this.bedIt.enabled = false; hint(null);
      cineStart();
      await cineTo(POSE.bedEdge.pos, POSE.bedEdge.yaw + 0.35, -0.25, 2.2, true);
      S().bed('rustle', 0.45);
      setTimeout(() => S().bed('up', 0.4), 600);
      await cineTo(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch, 3.0);
      await sleep(900);
      await fade(1, 2.5);
      if (this.amb) this.amb.stop(2);
      if (BULB.hum) BULB.hum.stop(2);
      card('Конец первой главы', true);
      this.save('morning');
      await sleep(4000);
      card('', false);
      this.busy = false;
      this.morning();
    },

    /* ── ГЛАВА 2, РАНОК: прокинувся вдень у своєму ліжку — «просто сон». Дзвінок Дэнни, звичайний день.
          Пополудні не відпускає: «Университет Оларп» — пошук у телефоні, він існує. Їде туди (кампус — окрема сцена). ── */
    async morning() {
      this.phase = 'morning'; this.save('morning'); this.flags = {}; this.busy = true; this.step = 'morning';
      hint(null); OV['to-fade'].style.background = '#000';
      await fade(1, 0);
      if (this.amb) { this.amb.stop(0.5); this.amb = null; }
      TO.World.interact.length = 0;
      itemsInit(); itemRest(VM.bat, VM.batRest); itemRest(VM.cam, VM.camRest);
      VM.hasBat = VM.hasCam = false; vmReset(); Object.assign(HP, { on: false, v: 100, flash: 0, shake: 0, kb: null, dead: false });
      if (TO.Body && TO.Body.holdClear) TO.Body.holdClear();   // бита й камера лишились у Тріані — руки вільні
      S().heart(false); S().panting(false); this.chasing = false;
      tvOff(); laundry(false); neighborOpen(false);
      for (const n of ['door_front', 'door_bedroom']) setDoor(n, 0);
      for (const d of TO.World.doors) d.locked = !['door_front', 'door_bedroom'].includes(d.name);
      phoneInit();
      if (PH.actor && PH.rest) { PH.lift = null; PH.held = null; PH.actor.pos = PH.rest.pos.slice(); PH.actor.rot = PH.rest.rot.slice(); markTransformDirty(PH.actor); }
      phoneScreen('off');
      await toDay();
      cineSet(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch);
      this.ambient('day');
      await sleep(700);
      card('14 октября, 10:12', true); await sleep(2200); card('', false);
      await fade(0, 3.0);
      await sleep(500);
      S().gasp(); Cine.shake = 0.25;
      await sleep(900);
      await say('h2_wake');
      S().bed('up', 0.5);
      await cineTo(POSE.sitUp.pos, POSE.sitUp.yaw, POSE.sitUp.pitch, 2.6);
      // окно на фасаде (на юг): обычное утреннее небо
      const win = E(10.8, -0.2, 2.25);
      await cineTo(POSE.sitUp.pos, yawTo(POSE.sitUp.pos, win), pitchTo(POSE.sitUp.pos, win) + 0.08, 2.2);
      await sleep(600);
      await say('h2_sky');
      await sleep(400);
      // звичайний дзвінок: Дэнни
      phoneScreen('ring', { caller: 'Дэнни', sub: 'входящий вызов', clock: '10:14', btns: ['acc', 'dec'] });
      this.ring = S().ring(PT.phone, false);
      await sleep(1400);
      const sp = POSE.sitPhone.pos;
      S().bed('rustle', 0.4);
      await cineTo(sp, yawTo(sp, PT.phone), pitchTo(sp, PT.phone), 1.8);
      S().phonePick(PT.phone); S().cloth(0.25);
      await Promise.all([phoneMove('hold', 1.1), cineTo(sp, Cine.cur.yaw, -0.1, 1.1)]);
      await sleep(600);
      await pressAnim(1, 0.35); S().tap(PT.phone);
      if (this.ring) { this.ring.stop(); this.ring = null; }
      phoneScreen('call', { sub: '' }); S().cloth(0.2);
      await Promise.all([phoneMove('ear', 0.9, 0.02), cineTo(sp, Cine.cur.yaw - 0.45, 0.0, 1.5)]);
      for (const id of ['d2_1', 'h2_1', 'd2_2', 'h2_2']) await say(id);
      S().tap(PT.phone);
      await Promise.all([phoneMove('hold', 0.7, 0.0), cineTo(sp, yawTo(sp, PT.phone), pitchTo(sp, PT.phone), 0.8)]);
      phoneScreen('off');
      await phoneMove('rest', 0.9, 0.03); S().phoneDown(PT.phone);
      await sleep(500);
      // звичайний день минає
      await fade(1, 1.6);
      card('15:40', true); await sleep(2000); card('', false);
      cineSet(POSE.lie.pos, POSE.lie.yaw, POSE.lie.pitch);
      await fade(0, 1.8);
      await sleep(1400);
      await say('h2_think');
      await sleep(900);
      // бере телефон з тумбочки, шукає
      S().bed('rustle', 0.4);
      await cineTo(POSE.lie.pos, yawTo(POSE.lie.pos, PT.phone), pitchTo(POSE.lie.pos, PT.phone) * 0.6, 1.4);
      S().phonePick(PT.phone); S().cloth(0.25);
      phoneScreen('search', { clock: '15:41' });
      await Promise.all([phoneMove('hold', 1.2), cineTo(POSE.lie.pos, POSE.lie.yaw, 1.05, 1.2)]);
      for (let i = 0; i < 17; i++) { S().tap(PT.phone); await sleep(105 + Math.random() * 40); }
      await sleep(1600);
      await say('h2_search');
      await sleep(700);
      S().bed('up', 0.5);
      await Promise.all([cineTo(POSE.sitUp.pos, POSE.sitUp.yaw, -0.15, 2.2)]);
      await say('h2_go');
      await sleep(400);
      phoneScreen('off');
      await fade(1, 2.2);
      if (this.amb) this.amb.stop(2);
      // у кампус: окрема сцена — у тій самій сторінці (без перезавантаження й кліку по чорному екрану)
      localStorage.setItem('to.scene', 'uni'); localStorage.setItem('to.ch2.cp', 'arrive');
      card('19:20', true);
      await Promise.all([window.__toSwitchScene('ch2'), sleep(1800)]);
      card('', false);
      this.busy = false; this.phase = 'gone';
      TO.Game.story = TO.Story2;
      TO.Story2.enter('arrive');
    },
    /* Повернення в сцену дому з іншої (після глави 2): закешовані об'єкти старої сцени (телефон, ТВ, бита,
       фотоаппарат, лампи) недійсні — скинути, далі звичайний старт із чекпоінта. */
    resetScene() {
      Object.assign(PH, { actor: null, mat: null, on: false, light: null, lift: null, held: null, rest: null, mode: 'off' });
      Object.assign(TV, { mat: null, actor: null, on: false, light: null });
      Object.assign(VM, { bat: null, cam: null, light: null, hasBat: false, hasCam: false, batRest: null, camRest: null });
      if (BULB.hum) { BULB.hum.stop(0.2); BULB.hum = null; } BULB.light = null;
      Object.assign(NB, { lamp: null, hall: null, on: false });
      if (CR.snd) { CR.snd.stop(); CR.snd = null; } CR.on = false;
      _dayLm = null; _lmSaved = null;
      TO.Game.story = this; TO.Game.cine = cineTick;
      TO.Game.footstep = (sprint) => S().step(sprint, surfaceAt(TO.Player.pos));
    },
    async ending() {
      if (this.busy) return; this.busy = true; this.step = 'end';
      hint(null);
      await sleep(1200); await say('h_gone');
      S().heart(false); S().panting(false);
      await sleep(1500);
      await fade(1, 2.5);
      if (this.amb) this.amb.stop(2);
      if (BULB.hum) BULB.hum.stop(2);
      card('Продолжение следует', true);
      localStorage.removeItem(CP_KEY);
      await sleep(5000);
      location.replace(location.pathname);   // без ?level=/?cp= — інакше тестове посилання знову відкрило б ту саму сцену
    },
    async tvScene() {
      if (this.busy) return; this.busy = true; this.step = 'tv'; hint(null);
      cineStart();
      await sleep(250);
      S().tvPower(PT.tv); S().glitch(0.3);
      let done; const ended = new Promise(r => { done = r; });
      tvOn(() => done(), '/game/video/measure_tv.webm');
      const c0 = Cine.cur.pos.slice();
      await cineTo(c0, yawTo(c0, PT.tv), pitchTo(c0, PT.tv), 1.1);
      const w = PT.tvWatch;
      await cineTo(w, yawTo(w, PT.tv), pitchTo(w, PT.tv), 2.4, true);
      await Promise.race([ended, sleep(32000)]);
      tvOff();
      await sleep(700);
      cineEnd({ pos: [w[0], FL, w[2]] });
      this.step = 'afterTV'; this.cp = 'tv'; this.save('tv');
      this.camItem();
      this.busy = false;
    },
    // переходи розсипання / збирання (працюють і під час кат-сцен)
    crFlow() {
      if (!CR.on) return;
      if (CR.state === 'scatter' && CR.fx >= 0.5) {
        if (CR.vanish) { crShow(false); CR.alive = false; this.afterSecond(); return; }
        CR.state = 'gone'; CR.lt = 1.8 + Math.random() * 0.6;
      } else if (CR.state === 'gone' && CR.lt <= 0) {
        CR.pos = reformSpot(9); CR.pos[1] = TO.World.ground(CR.pos[0], CR.pos[2], 0.3, 3, 4);
        CR.state = 'form'; CR.fx = 0; CR.stk = 0; CR.stkD = 1e9;
        CR.offs = [0, 1, 2].map(() => { const a = Math.random() * Math.PI * 2; return [Math.cos(a), 0.3 + Math.random() * 0.6, Math.sin(a)]; });
        S().crShatter([CR.pos[0], CR.pos[1] + 1.2, CR.pos[2]]); S().glitch(0.35);
        if (!this.flags.again) { this.flags.again = true; setTimeout(() => say('h_again'), 700); }
      } else if (CR.state === 'form' && CR.fx >= 0.6) {
        CR.state = 'run'; CR.snd && CR.snd.scream();
      }
    },
    // поведінка істоти поза кат-сценами (після першої втечі)
    ai(dt, d, inside, shut) {
      const safe = inside && shut, st = CR.state;
      if (CR.on && CR.alive) {
        if ((st === 'wander' || st === 'linger') && !safe && (!inside || d < 6)) {
          CR.state = 'run';
          if (!this.chasing) { this.chasing = true; S().braam(0.5); S().heart(true, 0.5); S().panting(true, 0.35); CR.snd && CR.snd.scream(); }
        }
        if ((st === 'run' || st === 'walk') && safe) { CR.state = 'wander'; CR.wi = nearestWander(CR.pos); }
        if (st === 'run' && d < (HP.on ? 1.7 : 1.3)) {
          if (HP.on) { CR.state = 'attack'; CR.at = 0; CR.hitDone = false; S().crAttack([CR.pos[0], CR.pos[1] + 1.5, CR.pos[2]]); }
          else { CR.state = 'lunge'; CR.lt = 0.42; CR.snd && CR.snd.scream(); }
        }
        if (st === 'attack') {
          if (!CR.hitDone && CR.at >= 0.56) { CR.hitDone = true; if (d < 2.15 && !safe) { this.hurt(); if (this.busy) return; } }
          if (CR.at >= 1.1) CR.state = 'run';
        }
        if (st === 'lunge' && CR.lt <= 0) { if (d < 1.8 && !safe) { this.caught(); return; } CR.state = 'run'; }
        if (st === 'run' && !CR.solid && CR.stk >= 3) { CR.stk = 0; crScatter(false); }   // застрягла — перескакує ближче
      }
      // заспокоєння: гравець удома за зачиненими дверима
      if (this.chasing && safe && CR.state !== 'run' && CR.state !== 'lunge') {
        this.calm = (this.calm || 0) + dt;
        if (this.calm > 5) { this.chasing = false; this.calm = 0; S().heart(false); S().panting(false); }
      } else this.calm = 0;
    },

    update(dt) {
      tvUpdate(dt); phoneTick(dt);
      const P = TO.Player, p = P.pos;
      const ip = Cine.on && Cine.cur ? [Cine.cur.pos[0], Cine.cur.pos[1] - 1.6, Cine.cur.pos[2]] : p;
      S().setInside(inHouse(ip) || inNb(ip));
      if (this.phase === 'evening') {
        if (!this.flags.head && inHouse(p)) { this.flags.head = true; say('h_head'); }
        if (!this.flags.tv && inBedroom(p)) { this.flags.tv = true; this.tvIt.enabled = true; tvOn(() => this.afterTV()); }
      } else if (this.phase === 'trian' && this.flags.awake) {
        const d = CR.on ? crUpdate(dt) : 1e9;   // істота рухається й під час кат-сцени
        vmTick(dt, !this.busy && !Cine.on && !P.frozen && I.locked);
        bulbTick(dt); hpTick(dt); fxTick(dt); nbTick(dt);
        if (this.noteOpen) { if (I.hit('KeyE') || I.hit('Escape') || I.hit('Mouse0')) this.closeNote(); return; }
        this.crFlow();
        if (this.busy) return;
        const inside = inHouse(p), shut = doorShut();
        CR.tgt = inside ? PT.doorOut : null;      // гравець у домі — істота йде до ґанку
        if (this.step === 'chase1') {
          if (!this.flags.sky && !inside && p[2] > 2.0) { this.flags.sky = true; say('h_sky'); }
          // відійшов від дому (вулиця) → зустріч
          if (this.flags.sky && !this.flags.met && Math.hypot(p[0] - 6, p[2]) > 16) this.encounter();
          if (CR.state === 'run' && d < 1.1) this.catchPlayer();
          // гравець сам забіг у дім і ЗАЧИНИВ вхідні двері
          if (this.flags.met && !this.flags.home && inside && shut) this.reachedHome();
          return;
        }
        this.ai(dt, d, inside, shut);
        if (this.busy) return;
        if (this.step === 'findbat' && !this.flags.light && Math.hypot(p[0] - PT.laundryDoor[0], p[2] - PT.laundryDoor[2]) < 3.4) { this.flags.light = true; say('h_light'); }
        // вийшов з битою — підказка
        if (VM.hasBat && !VM.hasCam && !inside && !this.flags.hintHit) { this.flags.hintHit = true; hint([['ПКМ', 'ударить']], 8); }
        // ТВ — лише після того, як гравець ударив істоту битою, повернувся, зачинив двері й зайшов у спальню
        if (this.step === 'fight' && this.flags.hit && shut && inBedroom(p)) this.tvScene();
        if (this.step === 'street' && !this.flags.nbSeen) {
          const f = TO.fwd(P.yaw, 0), vx = PT.nbDoor[0] - p[0], vz = PT.nbDoor[2] - p[2], L = Math.hypot(vx, vz) || 1;
          if (L < 26 && !inside && (vx * f[0] + vz * f[2]) / L > 0.9) { this.flags.nbSeen = true; say('h_neighbor'); }
        }
        // перша істота лежить; друга з'являється, коли гравець на тіло не дивиться
        if (this.step === 'hunt' && CR.state === 'dead') {
          this.deadT += dt;
          const f = TO.fwd(P.yaw, 0), vx = CR.pos[0] - p[0], vz = CR.pos[2] - p[2], L = Math.hypot(vx, vz) || 1;
          if (this.deadT > 5.5 && ((vx * f[0] + vz * f[2]) / L < 0.35 || this.deadT > 14)) this.spawnSecond();
        }
      }
    },
  };
})();
