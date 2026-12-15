/* ТРЕТЬЯ ОПЦИЯ — глава 2, кампус Університету Оларп (вечір). Окрема сцена: game/uni.json + levels/ch2.json.
   Ранок у домі — у story_ch1.js (там телефон і спальня); звідти сюди — перезавантаженням (localStorage 'to.scene').
   Поки що: прибуття таксі до брами, кампус порожній, головний корпус зачинений. Далі — за рішенням після гри. */
'use strict';
(function () {
  const TO = window.TO, A = TO.Audio, I = TO.Input;
  const S = () => TO.Sfx;
  const CP = 'to.ch2.cp';
  const KEY = 'to.ch2.key';        // ключ від Olarp Hall узято (сторожка)
  const K = () => TO.Kit;
  const B = (x, y, z) => [x, z || 0, -y];          // план кампусу (Blender X, Y) → рушій

  // поверхня під ногами: доріжки й площа (бетон/цегла) — тверді кроки, решта — газон
  let WALKS = null;
  function surfaceAt(p) {
    const L = TO.Game.level;
    if (window.__toLevel === 'ch2in') return 'wood';
    if (L.street && -p[2] < L.street[1] + 4.5) return 'asphalt';
    if (!WALKS) WALKS = (L.walks || []).map(w => ({ r2: (w.w / 2 + 0.15) ** 2, pts: w.pts }));
    for (const w of WALKS) for (const q of w.pts) { const dx = p[0] - q[0], dz = p[2] - q[1]; if (dx * dx + dz * dz < w.r2) return 'asphalt'; }
    return 'grass';
  }

  const St = TO.Story2 = {
    phase: 'menu', flags: {}, amb: null, busy: false,

    boot() {
      TO.Game.footstep = (sprint) => S().step(sprint, surfaceAt(TO.Player.pos));
      const sfx = S().load();
      window.addEventListener('mousedown', () => { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); });
      const qcp = (/[?&]cp=(\w+)/.exec(location.search) || [])[1];
      if (qcp === 'arrive' || qcp === 'campus') { localStorage.setItem(CP, qcp); sfx.then(() => this.begin(qcp)); return; }
      // перевірка інтер'єру: /play?level=ch2in&cp=enter | chase | key (стан сюжету — як на цьому чекпоінті)
      if (this.inside && ['enter', 'chase', 'key'].includes(qcp)) {
        localStorage.setItem(CP, qcp);
        if (qcp !== 'enter') localStorage.setItem('to.ch2.st', JSON.stringify({ safe: 1, keys: 1, doc1: 1, doc2: 1, qc: 1, exitKey: qcp === 'key' ? 1 : 0 }));
        else localStorage.removeItem('to.ch2.st');
        location.replace(location.pathname + '?level=ch2in'); return;
      }
      // одразу після ранку (перезавантаження) — без меню: перший клік продовжує
      if (sessionStorage.getItem('to.auto') === '1') {
        sessionStorage.removeItem('to.auto');
        TO.Player.frozen = true;
        K().fade(1, 0);
        const go = () => { window.removeEventListener('mousedown', go); sfx.then(() => this.begin(localStorage.getItem(CP) || 'arrive')); };
        window.addEventListener('mousedown', go);
        return;
      }
      this.showMenu();
    },
    // прихід із іншої сцени в тій самій сторінці (ранок удома → кампус): без меню й без кліку
    enter(cp) {
      TO.Game.footstep = (sprint) => S().step(sprint, surfaceAt(TO.Player.pos));
      S().load().then(() => this.begin(cp));
    },
    showMenu() {
      const OV = K().OV;
      this.phase = 'menu';
      OV['m-cont'].style.display = '';
      OV['to-menu'].classList.add('on');
      I.uiMode = true; TO.Player.frozen = true;
      OV['m-cont'].onclick = () => this.begin(localStorage.getItem(CP) || 'arrive');
      OV['m-new'].onclick = () => { for (const k of ['to.ch1.cp', 'to.scene', CP, 'to.ch2.st', 'to.ch2.key']) localStorage.removeItem(k); location.replace(location.pathname); };
    },
    begin(cp) {
      const OV = K().OV;
      A.ensure(); if (A.ctx.state === 'suspended') A.ctx.resume();
      K().preloadVO();
      OV['to-menu'].classList.remove('on');
      I.uiMode = false; I.lock();
      TO.Player.frozen = false;          // меню заморожує гравця; кат-сцени далі заморожують самі, коли треба
      S().setInside(this.inside);
      this.doorIt();
      this.panoInit();             // вікна-панорами: в інтер'єрі й у міні-холі кампусу
      this.grade();
      if (this.inside) {
        const cp2 = localStorage.getItem(CP);
        if (TO.Olarp && (cp2 === 'chase' || cp2 === 'key')) {
          this.phase = 'campus'; S().setInside(true); this.amb = S().ambient('evening');
          return TO.Olarp.startAt(cp2).then(ok => { if (!ok) this.resume(TO.Game.level.spawn); });
        }
        return this.resume(TO.Game.level.spawn);
      }
      if (cp === 'olarp') { const p = TO.Game.level.points.olarpDoor; return this.resume({ pos: [p[0], 0, p[2] + 3.0], yaw: Math.PI }); }
      if (cp === 'campus') return this.resume();
      this.arrive();
    },
    save(cp) { localStorage.setItem(CP, cp); },
    // кольорокорекція глави: усередині — тепліші світла під лампами, холодніші тіні, помітніша віньєтка
    grade() {
      try { window.__setPost(this.inside ? { vignette: 0.26, grade: 0.62, contrast: 1.05, saturation: 0.93 } : { vignette: 0.18, grade: 0.42, contrast: 1.03, saturation: 0.96 }); } catch (e) { }
      // атмосферний серпанок — лише надворі: у залі на 20 м його не видно, а коштує 2.5 мс main при 1080p
      // (вид за вікнами — панорами, серпанок у них уже знятий)
      try { window.__setAtmo({ on: !this.inside }); } catch (e) { }
    },
    ambient() { if (this.amb) this.amb.stop(1.2); this.amb = S().ambient('evening'); },
    get inside() { return window.__toLevel === 'ch2in'; },
    get hasKey() { return localStorage.getItem(KEY) === '1'; },
    doorIt() {
      const L = TO.Game.level, P = L.points || {};
      if (this.door) return;
      if (!this.inside) {
        if (!P.olarpDoor) return;
        // Olarp Hall зачинений; ключ — у сторожці охорони (двері там відчинені)
        this.door = K().interact({ pos: P.olarpDoor, r: 1.4, get label() { return St.hasKey ? 'Открыть ключом' : 'Открыть'; },
          use: () => (this.hasKey ? this.enterHall() : this.locked(P.olarpDoor)) });
        const key = TO.actor('Ключ Olarp');
        if (key && this.hasKey) { key.visible = false; markBatchesDirty(); }
        if (P.key && key && !this.hasKey) {
          const ki = K().interact({ pos: P.key, r: 0.3, label: 'Взять ключ', use: () => { this.takeKey(key); ki.enabled = false; } });
          ki.enabled = true;
        }
        // стулки рухаються (анімація входу), але капсул AO/тіні їм не треба — це цикл у кожному пікселі
        for (const nm of ['Дверь главная l', 'Дверь главная r']) { const a = TO.actor(nm); if (a && !a.movable) { a.movable = true; a.capsule = false; markBatchesDirty(); } }
      } else {
        // вхід односторонній: зсередини парадні двері зачинені назавжди
        this.door = K().interact({ pos: P.mainDoor, r: 1.0, label: 'Открыть', use: () => { S().door(P.mainDoor, { locked: true }); TO.UI.sub('', 'Заперто. Изнутри не открыть.', 2.0); } });
        if (P.lectureNote) { const n = K().interact({ pos: P.lectureNote, r: 0.3, label: 'Читать', use: () => this.readNote() }); n.enabled = true; }
      }
      this.door.enabled = true;
      if (this.inside && TO.Olarp) TO.Olarp.init();   // друга частина корпусу: сейф, бібліотека, підвал, погоня (ch2_olarp.js)
    },
    /* Конспект професора на столі в аудиторії: аркуш на весь екран, як записка в главі 1 (#to-note там — інша
       записка, тож свій #to-lecture). Миша лишається захопленою (інакше гра показує «Щелкните мышью»);
       E / Esc / клік — закрити. */
    readNote() {
      if (this.reading) return;
      let ov = document.getElementById('to-lecture');
      if (!ov) {
        ov = document.createElement('div'); ov.id = 'to-lecture';
        ov.style.cssText = 'position:fixed;inset:0;z-index:55;display:flex;align-items:center;justify-content:center;pointer-events:none;' +
          'background:rgba(0,0,0,.72);opacity:0;transition:opacity .35s ease';
        const img = document.createElement('img'); img.src = '/game/tex/lecture_note.jpg';
        img.style.cssText = 'height:88vh;box-shadow:0 30px 80px rgba(0,0,0,.65);transform:rotate(-0.8deg)';
        const cl = document.createElement('div');
        cl.style.cssText = 'position:absolute;left:50%;bottom:3.5vh;transform:translateX(-50%);font-family:var(--to-body);font-size:14px;color:rgba(255,255,255,.7)';
        cl.innerHTML = '<b style="color:#fff;font-weight:600;margin-right:6px">E</b>закрыть';
        ov.appendChild(img); ov.appendChild(cl); document.body.appendChild(ov);
      }
      this.reading = true; TO.Player.frozen = true;
      requestAnimationFrame(() => { ov.style.opacity = '1'; });
      S().door(TO.Game.level.points.lectureNote, { open: false, front: false, closeIn: 0 });   // шелест/дотик
      const close = (e) => {
        if (e.type === 'keydown' && !['KeyE', 'Escape', 'Space'].includes(e.code)) return;
        if (e.type === 'keydown') { e.stopPropagation(); }
        window.removeEventListener('keydown', close, true); window.removeEventListener('mousedown', close, true);
        ov.style.opacity = '0'; this.reading = false;
        setTimeout(() => { TO.Player.frozen = false; }, 120);   // щоб той самий E не відкрив аркуш знову
        if (!this.flags.noteRead) { this.flags.noteRead = true; setTimeout(() => TO.UI.sub('Ник', 'Третье состояние... Как та третья кнопка на телефоне.', 3.4), 500); }
      };
      setTimeout(() => { window.addEventListener('keydown', close, true); window.addEventListener('mousedown', close, true); }, 250);
    },
    locked(p) {
      S().door(p, { locked: true });
      if (!this.flags.locked) { this.flags.locked = true; setTimeout(() => K().say('h2_locked'), 650); }
      else if (!this.inside && !this.flags.keyHint) { this.flags.keyHint = true; setTimeout(() => TO.UI.sub('Ник', 'Ключи должны быть у охраны...', 2.6), 700); }
    },
    takeKey(a) {
      localStorage.setItem(KEY, '1');
      a.visible = false; markBatchesDirty();
      S().door(TO.Game.level.points.key, { open: false, front: false, closeIn: 0 });
      TO.UI.sub('', 'Ключ с биркой «Olarp Hall — главный вход»', 3.0);
      this.prefetchInside();
    },
    /* Файли інтер'єру — у кеш браузера заздалегідь (лише мережа/диск, без GPU): коли гравець відчинить
       двері, заміна сцени читає їх із кешу, а не з нуля. */
    prefetchInside() {
      if (this._pre) return this._pre;
      const base = '/game/';
      const grab = (u) => fetch(u).then(r => (r.ok ? r : null)).catch(() => null);
      this._pre = Promise.all([grab(base + 'uni_in.json').then(r => r && r.json()), grab(base + 'levels/ch2in.json').then(r => r && r.json())]).then(async ([scene, level]) => {
        if (!scene) return { scene, level };
        const seen = new Set();
        for (const a of scene.actors || []) {
          if (!a.importedFrom || seen.has(a.importedFrom)) continue; seen.add(a.importedFrom);
          const url = base + a.importedFrom, dir = url.slice(0, url.lastIndexOf('/') + 1);
          const g = await grab(url).then(r => (r && /\.gltf$/i.test(url) ? r.json() : null)).catch(() => null);
          if (!g) continue;
          await Promise.all([...(g.buffers || []), ...(g.images || [])].filter(x => x.uri && !/^data:/.test(x.uri)).map(x => grab(new URL(x.uri, location.origin + dir).href)));
        }
        return { scene, level };
      });
      return this._pre;
    },
    openFront(secs) {
      const L = TO.Game.level;
      const l = TO.actor('Дверь главная l'), r = TO.actor('Дверь главная r');
      const t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / (secs * 1000)), e = k * k * (3 - 2 * k), ang = e * 1.66;
        if (l) { l.rot = TO.qyaw(ang); markTransformDirty(l); }
        if (r) { r.rot = TO.qyaw(-ang); markTransformDirty(r); }
        if (k < 1) requestAnimationFrame(step);
      };
      S().door(L.points.olarpDoor, { open: true, front: true });
      requestAnimationFrame(step);
    },
    /* ВХІД В OLARP HALL (один раз, без вороття): камера підходить до дверей, ключ, стулки відчиняються,
       крок усередину — затемнення, двері гримають за спиною. Під цей звук двір вивантажується, інтер'єр
       підвантажується в тій самій сторінці (enterProject), без екрана завантаження. */
    // (не «enter»: так зветься прихід із іншої сцени вище — однакова назва в літералі перезаписувала його,
    //  і ранок глави 2 замість приїзду до кампусу одразу запускав вхід у корпус)
    async enterHall() {
      if (this.busy) return; this.busy = true;
      const k = K(), L = TO.Game.level, Pt = L.points;
      const pre = this.prefetchInside();
      const door = Pt.olarpDoor, fl = Pt.olarpFloor || 0;
      k.cineStart();
      const stand = [door[0], fl + 1.66, door[2] + 1.1];
      await k.cineTo(stand, k.yawTo(stand, door), -0.03, 1.5, true);
      S().door(door, { locked: true });                // ключ у замку
      await k.sleep(650);
      this.openFront(1.3);
      await k.sleep(600);
      // крок у вестибюль (міні-хол у сцені кампусу), погляд — углиб холу
      const inside = [Pt.olarpIn[0], fl + 1.66, Pt.olarpIn[2]];
      const look = k.yawTo(stand, door);
      await k.cineTo(inside, look, -0.02, 2.4, true);
      // стулки зачиняються за спиною
      const l = TO.actor('Дверь главная l'), r = TO.actor('Дверь главная r');
      const t0 = performance.now();
      const shut = () => { const q = Math.min(1, (performance.now() - t0) / 700), a = 1.66 * (1 - q * q);
        if (l) { l.rot = TO.qyaw(a); markTransformDirty(l); } if (r) { r.rot = TO.qyaw(-a); markTransformDirty(r); } if (q < 1) requestAnimationFrame(shut); };
      requestAnimationFrame(shut);
      S().door(door, { open: false, front: true, closeIn: 0.6 });
      if (this.amb) this.amb.stop(1.2);
      await k.sleep(900);
      const { scene, level } = await pre;
      await this.swapInside(scene, level, inside, look, Pt.olarpOrigin);
    },
    /* Заміна сцени під «замороженим» кадром: канва показує вестибюль (останній кадр), під ним двір
       вивантажується, інтер'єр підвантажується; потім коротке затемнення — і той самий хол, уже справжній. */
    async swapInside(scene, level, eyeOut, yaw, origin) {
      const k = K();
      localStorage.setItem('to.scene', 'uni_in'); localStorage.setItem(CP, 'enter');
      window.__toLevel = 'ch2in';
      this.door = null;
      window.__renderHold = true;
      const tS = performance.now();
      /* КАТ-СЦЕНА НА ЧАС ЗАМІНИ: кадр стоїть, але не мертвий — повільний наїзд (CSS-масштаб канви, як крок
         углиб холу), титр місця й часу, думки Ника. Гравець бачить кіно, а не зависання. */
      let loaded = false;
      const cv = (typeof canvas !== 'undefined' && canvas) || document.querySelector('canvas');
      const cut = (async () => {
        if (cv) { cv.style.transformOrigin = '50% 52%'; cv.style.transition = 'transform 9s cubic-bezier(.25,.6,.3,1)'; requestAnimationFrame(() => { cv.style.transform = 'scale(1.045)'; }); }
        await k.sleep(500);
        k.card('Olarp Hall · 18:52', true);
        await k.sleep(900);
        TO.UI.sub('Ник', 'Тихо...', 1.9);
        await k.sleep(2300);
        TO.UI.sub('Ник', 'Свет горит. Значит, кто-то здесь есть.', 3.0);
        await k.sleep(3200);
        if (!loaded) {                 // сцена ще вантажиться — гукає в порожній хол, кадр «живе» далі
          TO.UI.sub('Ник', 'Эй! Есть тут кто-нибудь?', 2.6);
          await k.sleep(2900);
        }
        while (!loaded) await k.sleep(150);
        k.card('', false);
      })();
      try {
        window.__keepSky = true;                             // небо те саме — HDR не перевантажуємо
        try { await enterProject(null, scene); } finally { window.__keepSky = false; }   // двір геть, інтер'єр — сюди
        window.__applySceneExtras && window.__applySceneExtras(scene);
        try {
          const dir = window.__httpDir('/game/uni_in_lm', 'uni_in_lm');
          if (await window.__lmLoadVertFromDisk(dir)) window.__lmRebindVert();
        } catch (e) { devlog('warn', 'запечённый свет: ' + ((e && e.message) || e)); }
        TO.World.interact.length = 0;
        window.TOGame.swapLevel(level, level.spawn);
        this.doorIt(); this.panoInit(); this.grade();
      } catch (e) { devlog('error', 'вход в корпус: ' + ((e && e.stack) || e)); }
      loaded = true;
      this.swapMs = Math.round(performance.now() - tS);
      // та сама точка й погляд, але вже в координатах інтер'єру (у кампусі корпус зсунутий на origin)
      const o = origin || [0, 0, 0];
      const eye = eyeOut ? [eyeOut[0] - o[0], eyeOut[1] - o[1], eyeOut[2] - o[2]] : [level.spawn.pos[0], level.spawn.pos[1] + 1.66, level.spawn.pos[2]];
      k.cineSet(eye, yaw || 0, -0.02);
      await cut;                                             // репліки договорюються, навіть якщо сцена вже готова
      await k.fade(1, 0.35);                                 // коротке затемнення поверх замороженого кадру
      if (cv) { cv.style.transition = 'none'; cv.style.transform = ''; }
      window.__renderHold = false;
      S().setInside(true); this.amb = S().ambient('evening');
      await k.sleep(800);                                    // тіні, експозиція, GI встигають устаканитися під чорним
      await k.fade(0, 0.9);
      TO.UI.sub('Ник', 'Ну всё. Назад дороги нет.', 2.4);
      await k.sleep(1200);
      k.cineEnd({ pos: [eye[0], eye[1] - 1.66, eye[2]] });
      this.busy = false;
    },
    /* Вікна-панорами інтер'єру: матеріали M_win_<назва> отримують точку зйомки й радіус сфери (рушій — winPano). */
    panoInit() {
      const W = TO.Game.level.winPano; if (!W) return;
      let n = 0;
      for (const a of actors) {
        if (!a.nodes) continue;
        const walk = (ns) => { for (const nd of ns || []) { for (const p of nd.prims || []) { const m = p.material, k = m && /^M_win_(\w+)/.exec(m.name || ''); if (k && W[k[1]]) { m.winPano = W[k[1]]; m.emissiveStrength = 2.2; n++; } } walk(nd.children); } };
        walk(a.nodes); if (n) a.__mergedDirty = true;
      }
      markBatchesDirty(); devlog('info', 'вікна-панорами: ' + n);
    },

    /* ПРИБУТТЯ: тротуар перед брамою, таксі рушає праворуч і їде геть; погляд — на браму й кампус */
    async arrive() {
      const k = K();
      this.phase = 'campus'; this.save('arrive'); this.busy = true; this.flags = {};
      await k.fade(1, 0);
      const sp = TO.Game.level.spawn;
      const eye = [sp.pos[0], sp.pos[1] + 1.66, sp.pos[2]];
      const street = TO.Game.level.street;
      const car = B(8, (street[0] + street[1]) / 2 + 2.2, 0.8);
      k.cineSet(eye, k.yawTo(eye, car) + 0.35, -0.04);
      this.ambient();
      await k.sleep(400);
      S().carAway(car);
      await k.fade(0, 2.4);
      await k.cineTo(eye, k.yawTo(eye, B(40, (street[0] + street[1]) / 2, 1)), -0.02, 4.0);
      await k.sleep(500);
      const gate = TO.Game.level.points.gate;
      const look = [gate[0], 3.2, gate[2]];
      await k.cineTo(eye, k.yawTo(eye, look), k.pitchTo(eye, look) + 0.05, 2.6);
      await k.sleep(700);
      await k.say('h2_arrive');
      await k.cineTo(eye, k.yawTo(eye, look), 0.0, 1.2);
      k.cineEnd({ pos: sp.pos });
      this.save('campus');
      this.busy = false;
    },
    async resume(at) {
      const k = K();
      this.phase = 'campus'; this.busy = true;
      await k.fade(1, 0);
      if (this.inside) { S().setInside(true); this.amb = S().ambient('evening'); }
      else this.ambient();
      k.spawnAt(at || TO.Game.level.spawn); TO.Player.yaw = (at || TO.Game.level.spawn).yaw || 0;
      await k.fade(0, 1.6);
      this.busy = false;
    },

    update(dt) {
      if (this.inside && TO.Olarp && this.phase === 'campus') TO.Olarp.update(dt);
      if (this.phase !== 'campus' || this.busy) return;
      const p = TO.Player.pos, L = TO.Game.level;
      // зайшов за браму, на газон кампусу — тиша
      if (!this.inside && !this.flags.empty && L.points && L.points.gate && -p[2] > -L.points.gate[2] + 9) { this.flags.empty = true; K().say('h2_empty'); }
    },
  };
})();
