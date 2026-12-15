/* ТРЕТЬЯ ОПЦИЯ — глава 2, усередині Olarp Hall (сцена uni_in.json + levels/ch2in.json).
   Конспект лекції (код 1488) → сейф у кабінеті 112 (запасні ключі) → нагору: галерея, бібліотека, матеріали доктора
   (звіт № 47 — гравець сам здогадується, що піддослідний — він; службова записка — квантовий комп'ютер у підвалі)
   → двері 105 відчиняються → підвал: монітори з чужими знаками стають «АКТИВАЦИЯ УСПЕШНА», двері зачиняються самі
   → сутність із Тріану притискає Ника до стіни, говорить; Ник ламає блок керування → погоня (двері, шафки як в Outlast)
   → ключ у шухляді столу в ауд. 110 → аварійний вихід у бібліотеці → сутність наздоганяє, Ник фотографує її телефоном
   → темрява → удома (story_ch1.js, homeEvening).
   Координати — рушій (x, y вгору, z = −Y Blender). */
'use strict';
(function () {
  const TO = window.TO, I = TO.Input;
  const S = () => TO.Sfx, K = () => TO.Kit;
  const ST_KEY = 'to.ch2.st', CP = 'to.ch2.cp';
  const SAFE_CODE = '1488';
  const HIDE = [0, -500, 0], ONE = [1, 1, 1];
  const L = () => TO.Game.level, P = () => L().points;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const rotY = (v, t) => [v[0] * Math.cos(t) + v[2] * Math.sin(t), v[1], -v[0] * Math.sin(t) + v[2] * Math.cos(t)];
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const doorBy = (n) => TO.World.doors.find(d => d.name === n);
  const snd = (name, o) => S().play(name, o || {});
  function inRoom(name, p) { const r = L().rooms[name]; return !!r && p[0] >= r[0] && p[0] <= r[2] && p[2] >= r[1] && p[2] <= r[3]; }
  function setDoor(d, open, locked) {
    if (!d) return;
    if (locked != null) d.locked = locked;
    if (open != null) { d.open = d.target = open; d.actor.rot = TO.qyaw(d.yaw()); markTransformDirty(d.actor); }
  }
  function matsOf(a, re) {
    const out = [];
    const walk = (ns) => { for (const n of ns || []) { for (const p of n.prims || []) if (p.material && re.test(p.material.name || '')) out.push(p.material); walk(n.children); } };
    if (a) walk(a.nodes);
    return out;
  }
  // емісивна канва на матеріалі моделі (екрани, клавіатура сейфа, телефон)
  function canvasScreen(actor, mat, w, h, strength) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const tex = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    mat.maps = mat.maps || {};
    mat.maps.emissive = { tex, view: tex.createView(), src: 'canvas-' + w + 'x' + h + '-' + Math.random(), bitmap: null, needsWrite: false };
    mat.emissive = [1, 1, 1]; mat.emissiveStrength = strength || 1.5;
    actor.__mergedDirty = true; markBatchesDirty();
    return { cv, cx: cv.getContext('2d'), tex, mat, actor, push() { try { device.queue.copyExternalImageToTexture({ source: cv }, { texture: tex }, [w, h]); } catch (e) { } } };
  }

  /* ── стан (зберігається): safe, keys, doc1, doc2, qc, exitKey ── */
  const st = (() => { try { return JSON.parse(localStorage.getItem(ST_KEY) || '{}'); } catch (e) { return {}; } })();
  const save = () => localStorage.setItem(ST_KEY, JSON.stringify(st));

  const O = TO.Olarp = { on: false, busy: false, hidden: null, reading: false, t: 0 };

  /* ═════════════ ДОКУМЕНТИ: зображення аркуша на весь екран (як конспект лекції) ═════════════ */
  function readImage(src, onClose) {
    if (O.reading) return;
    let ov = document.getElementById('to-doc');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'to-doc';
      ov.style.cssText = 'position:fixed;inset:0;z-index:55;display:flex;align-items:center;justify-content:center;pointer-events:none;background:rgba(0,0,0,.74);opacity:0;transition:opacity .35s ease';
      ov.innerHTML = '<img style="height:90vh;box-shadow:0 30px 80px rgba(0,0,0,.65);transform:rotate(0.6deg)"><div style="position:absolute;left:50%;bottom:3vh;transform:translateX(-50%);font-family:var(--to-body);font-size:14px;color:rgba(255,255,255,.7)"><b style="color:#fff;font-weight:600;margin-right:6px">E</b>закрыть</div>';
      document.body.appendChild(ov);
    }
    ov.querySelector('img').src = src;
    O.reading = true; TO.Player.frozen = true; snd('page', { vol: 0.7 });
    requestAnimationFrame(() => { ov.style.opacity = '1'; });
    const close = (e) => {
      if (e.type === 'keydown' && !['KeyE', 'Escape', 'Space'].includes(e.code)) return;
      e.stopPropagation();
      window.removeEventListener('keydown', close, true); window.removeEventListener('mousedown', close, true);
      ov.style.opacity = '0'; O.reading = false; snd('page', { vol: 0.45 });
      setTimeout(() => { TO.Player.frozen = false; onClose && onClose(); }, 120);
    };
    setTimeout(() => { window.addEventListener('keydown', close, true); window.addEventListener('mousedown', close, true); }, 250);
  }

  /* ═════════════ СЕЙФ (кабінет 112): цифрова клавіатура на дверцятах, екран — канва на матеріалі safe_screen ═════════════ */
  const SF = { door: null, keys: null, scr: null, code: '', mode: 'idle', open: 0, target: 0, yaw0: 0, pos0: null, hinge: null };
  const SAFE_HL = [-0.306, 0, 0.194];          // петля дверцят у локальних осях моделі (рушій)
  function safeInit() {
    SF.door = TO.actor('Дверца сейфа'); SF.keys = TO.actor('Ключи сейфа');
    if (!SF.door) return;
    SF.door.movable = true; SF.door.capsule = false;
    const q = SF.door.rot; SF.yaw0 = 2 * Math.atan2(q[1], q[3]);
    SF.pos0 = SF.door.pos.slice();
    const h = rotY(SAFE_HL, SF.yaw0); SF.hinge = [SF.pos0[0] + h[0], SF.pos0[1] + h[1], SF.pos0[2] + h[2]];
    const m = matsOf(SF.door, /safe_screen/)[0];
    if (m) SF.scr = canvasScreen(SF.door, m, 256, 96, 2.2);
    safeDraw();
    if (st.safe) { SF.open = SF.target = 1; safePose(); }
    if (SF.keys) { SF.keys.movable = true; if (st.keys) { SF.keys.pos = HIDE.slice(); markTransformDirty(SF.keys); } }
  }
  function safePose() {
    const a = -ease(SF.open) * 1.75, yaw = SF.yaw0 + a, h = rotY(SAFE_HL, yaw);
    SF.door.rot = TO.qyaw(yaw);
    SF.door.pos = [SF.hinge[0] - h[0], SF.hinge[1] - h[1], SF.hinge[2] - h[2]];
    markTransformDirty(SF.door);
  }
  function safeDraw() {
    if (!SF.scr) return;
    const { cx, cv } = SF.scr, W = cv.width, H = cv.height;
    const col = SF.mode === 'ok' ? '#5dff8a' : SF.mode === 'err' ? '#ff4a3a' : '#9dffb0';
    cx.fillStyle = SF.mode === 'err' ? '#1a0604' : '#04140a'; cx.fillRect(0, 0, W, H);
    cx.font = '600 58px "Courier New", monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.shadowColor = col; cx.shadowBlur = 10; cx.fillStyle = col;
    const txt = SF.mode === 'ok' ? 'OPEN' : SF.mode === 'err' ? 'ERROR' : (SF.code + '____').slice(0, 4).split('').join(' ');
    cx.fillText(txt, W / 2, H / 2 + 3); cx.shadowBlur = 0;
    SF.scr.push();
  }
  async function safeEnter() {
    if (O.busy || st.safe) return;
    O.busy = true; const k = K();
    k.cineStart();
    const p = P().safe, sp = P().safeStand;
    const eye = [sp[0], sp[1] + 1.15, sp[2]];
    await k.cineTo(eye, k.yawTo(eye, p), k.pitchTo(eye, p), 0.9, true);
    k.OV['to-bars'].classList.remove('on');
    SF.mode = 'input'; SF.code = ''; safeDraw();
    k.hint([['0–9', 'ввести код'], ['E', 'отойти']], 30);
    O.keypad = true;
  }
  function safeKeys() {
    if (!O.keypad) return;
    for (let d = 0; d <= 9; d++) {
      if (I.hit('Digit' + d) || I.hit('Numpad' + d)) {
        if (SF.mode !== 'input' || SF.code.length >= 4) continue;
        SF.code += d; snd('keypad', { pos: P().safe, vol: 0.55, rate: 0.97 + Math.random() * 0.06 }); safeDraw();
        if (SF.code.length === 4) setTimeout(safeCheck, 350);
      }
    }
    if (I.hit('Backspace') && SF.mode === 'input') { SF.code = SF.code.slice(0, -1); safeDraw(); }
    if (I.hit('KeyE')) safeLeave();
  }
  async function safeCheck() {
    if (SF.code === SAFE_CODE) {
      SF.mode = 'ok'; safeDraw(); snd('activated', { pos: P().safe, vol: 0.35 });
      O.keypad = false; K().hint(null); if (O.safeIt) O.safeIt.enabled = false;
      st.safe = 1; save();
      await sleep(500);
      snd('safe_open', { pos: P().safe, vol: 0.8 });
      SF.target = 1;
      await sleep(1300);
      await safeLeave(true);
    } else {
      SF.mode = 'err'; safeDraw(); snd('keypad_err', { pos: P().safe, vol: 0.6 });
      await sleep(900); SF.mode = 'input'; SF.code = ''; safeDraw();
    }
  }
  async function safeLeave(opened) {
    O.keypad = false; K().hint(null);
    if (!opened) { SF.mode = 'idle'; SF.code = ''; safeDraw(); }
    const sp = P().safeStand;
    K().cineEnd({ pos: [sp[0], sp[1], sp[2]] });
    O.busy = false;
  }
  function takeKeys() {
    st.keys = 1; save();
    if (SF.keys) { SF.keys.pos = HIDE.slice(); markTransformDirty(SF.keys); }
    snd('keys', { pos: P().safeIn, vol: 0.8 });
    for (const n of ['Дверь наверх l', 'Дверь наверх r']) { const d = doorBy(n); if (d) d.locked = false; }
    TO.UI.sub('', 'Запасные ключи. На бирке: «2 этаж»', 3.2);
  }

  /* ═════════════ БІБЛІОТЕКА: матеріали доктора ═════════════ */
  function afterMemo() {
    if (st.doc2) return;
    st.doc2 = 1; save();
    // десь унизу клацнув електронний замок: гул, світло на мить просідає
    setTimeout(() => {
      snd('door_bang', { vol: 0.22, rate: 0.7 }); snd('arc', { vol: 0.12, dur: 1.2 });
      lightsDip(0.9);
      basementOpen();
    }, 1600);
  }
  function basementOpen() {
    const d = doorBy('Дверь 105'); if (!d) return;
    setDoor(d, 0.22, false);
  }
  async function lightsDip(sec) {
    const ls = lights.filter(l => l.lightType === 'point' && l.intensity > 0 && !l._zoneOff && !/сущности|Вспышка/.test(l.name));
    const base = ls.map(l => l.intensity);
    const t0 = performance.now();
    while (performance.now() - t0 < sec * 1000) {
      const k = Math.random() < 0.5 ? 0.15 + Math.random() * 0.3 : 1;
      ls.forEach((l, i) => { l.intensity = base[i] * k; }); await sleep(50 + Math.random() * 70);
    }
    ls.forEach((l, i) => { l.intensity = base[i]; });
  }

  /* ═════════════ ЛАБОРАТОРІЯ: монітори з чужими знаками ═════════════ */
  const MON = { list: [], mode: 'alien', t: 0, k: 0, acc: 0, triggered: false };
  const ALIEN = (() => {   // процедурні «літери» (2–3 штрихи на клітинку), стабільні для кожного коду
    const r = (s) => { s = Math.sin(s * 127.1) * 43758.5453; return s - Math.floor(s); };
    return (cx, code, x, y, sz) => {
      cx.beginPath();
      const n = 2 + Math.floor(r(code) * 2);
      for (let i = 0; i < n; i++) {
        const a = r(code * 3.1 + i), b = r(code * 7.7 + i * 2), c = r(code * 1.3 + i * 5), d = r(code * 9.9 + i * 3);
        cx.moveTo(x + a * sz * 0.8, y - b * sz); cx.lineTo(x + c * sz * 0.8, y - d * sz);
        if (r(code + i) > 0.6) cx.arc(x + sz * 0.4, y - sz * 0.5, sz * 0.18 * (0.6 + a), 0, Math.PI * 1.4);
      }
      cx.stroke();
    };
  })();
  const LOG_RU = ['ИНИЦИАЛИЗАЦИЯ КАНАЛА …… ОК', 'КОГЕРЕНТНОСТЬ: 99.97%', 'НАБЛЮДАТЕЛЬ ОБНАРУЖЕН', 'ИДЕНТИФИКАЦИЯ: ИСПЫТУЕМЫЙ № 47',
    'СОСТОЯНИЕ |ψ⟩ = |0⟩ + |1⟩ + |2⟩', 'ТРЕТИЙ КОРЕНЬ: ω²', 'СИНХРОНИЗАЦИЯ С ОБЪЕКТОМ …', 'ИЗМЕРЕНИЕ ПРИНЯТО'];
  function monInit() {
    MON.list = [];
    const base = TO.actor('Подвал');
    for (const s of L().screens || []) {
      const m = matsOf(base, new RegExp('^' + s.mat + '$'))[0];
      if (!m) continue;
      MON.list.push({ pos: s.pos, scr: canvasScreen(base, m, 384, 224, 1.25), seed: Math.random() * 100 });
    }
    MON.mode = st.qc ? 'dead' : 'alien';
    for (const s of MON.list) monDraw(s, 0);
  }
  function monDraw(s, t) {
    const { cx, cv } = s.scr, W = cv.width, H = cv.height;
    cx.fillStyle = '#020604'; cx.fillRect(0, 0, W, H);
    if (MON.mode === 'dead') { s.scr.push(); return; }
    const green = '#57ff8e';
    if (MON.mode === 'success') {
      const bl = (t * 2) % 1 < 0.72;
      cx.fillStyle = 'rgba(40,255,120,0.08)'; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = green; cx.shadowColor = green; cx.shadowBlur = 14;
      cx.font = '700 30px "Courier New", monospace';
      if (bl) { cx.fillText('АКТИВАЦИЯ', W / 2, H / 2 - 20); cx.fillText('УСПЕШНА', W / 2, H / 2 + 20); }
      cx.shadowBlur = 0; cx.strokeStyle = green; cx.lineWidth = 2; cx.strokeRect(14, 14, W - 28, H - 28);
      s.scr.push(); return;
    }
    // журнал: чужі знаки; під час «прочитання» рядки по черзі стають російськими
    cx.strokeStyle = green; cx.fillStyle = green; cx.lineWidth = 1.6; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
    cx.font = '600 15px "Courier New", monospace';
    const rows = 9, scroll = Math.floor(t * 2.2 + s.seed);
    for (let r = 0; r < rows; r++) {
      const line = LOG_RU[(scroll + r) % LOG_RU.length], y = 26 + r * 22;
      const done = MON.mode === 'resolve' && r < Math.floor(MON.k * (rows + 2));
      if (done) { cx.fillText(line, 14, y); continue; }
      for (let c = 0; c < line.length; c++) {
        if (line[c] === ' ') continue;
        const flick = MON.mode === 'resolve' && Math.random() < MON.k * 0.6;
        if (flick) cx.fillText(line[c], 14 + c * 9.3, y);
        else ALIEN(cx, line.charCodeAt(c) + r * 7 + ((scroll + r) % 5) * 31, 14 + c * 9.3, y, 12);
      }
    }
    if ((t * 1.6) % 1 < 0.5) cx.fillRect(14, 26 + rows * 22 - 10, 9, 12);
    s.scr.push();
  }
  function monTick(dt) {
    if (!MON.list.length || MON.mode === 'dead') return;
    MON.t += dt; MON.acc += dt;
    if (MON.mode === 'resolve') { MON.k = Math.min(1, MON.k + dt / 2.6); if (MON.k >= 1) { MON.mode = 'success'; snd('activated', { vol: 0.6 }); } }
    /* Копіювання канви в текстуру (copyExternalImageToTexture) — дороге й блокує кадр: заміряно 40–60 %
       головного потоку, коли 4 екрани перемальовувались 10 разів на секунду крізь перекриття з холу.
       Тепер — лише коли гравець (або камера кат-сцени) у самій лабораторії, 6 разів на секунду. */
    if (MON.acc < 0.16) return; MON.acc = 0;
    const c = K().Cine, eye = c && c.on && c.cur ? c.cur.pos : TO.Player.eye();
    if (!inRoom('lab', eye) || eye[1] > -0.5) return;
    // по черзі: один екран за такт (кожен копіюється в текстуру ~1.5 раза на секунду, решта часу — та сама картинка)
    if (MON.mode === 'alien') { MON.rr = ((MON.rr || 0) + 1) % MON.list.length; monDraw(MON.list[MON.rr], MON.t); }
    else for (const s of MON.list) monDraw(s, MON.t);      // «прочитання» й «успішно» — кілька секунд кат-сцени, усі разом
    // гравець дивиться на монітор зблизька — знаки «прочитуються»
    if (MON.mode === 'alien' && !MON.triggered && !O.busy) {
      const P_ = TO.Player, f = TO.fwd(P_.yaw, P_.pitch);
      for (const s of MON.list) {
        const v = [s.pos[0] - eye[0], s.pos[1] - eye[1], s.pos[2] - eye[2]], d = Math.hypot(v[0], v[1], v[2]);
        if (d < 3.0 && (v[0] * f[0] + v[1] * f[1] + v[2] * f[2]) / d > 0.975) { MON.triggered = true; labActivate(); break; }
      }
    }
  }

  /* ═════════════ СУТНІСТЬ: тіло-суперпозиція (людина / чуже) + зелений знак (трикутник і три малі на кутах) ═════════════ */
  const EN = { on: false, pos: [0, 0, 0], yaw: 0, t: 0, sw: 0, mode: 0, state: 'off', path: [], seen: -1e9, last: null, snd: null, light: null,
    doorT: 0, door: null, speed: 3.9, slow: 1, searchT: 0, lockT: 0, lockAt: null, sawHide: null, stuck: 0, stuckD: 1e9, lostT: 0, losT: 0, los: false };
  function enActors() { return ['Сущность А', 'Сущность Б', 'Сущность В'].map(n => TO.actor(n)).filter(Boolean); }
  function enPlace(a, p, yaw, sc, rot) { a.pos = p.slice(); a.rot = rot || TO.qyaw(yaw); a.scale = (sc || ONE).slice(); markTransformDirty(a); }
  function enShow(on, pos) {
    EN.on = on;
    const sig = TO.actor('Знак сущности');
    if (!on) {
      for (const a of enActors()) enPlace(a, HIDE, 0);
      if (sig) { sig.pos = HIDE.slice(); markTransformDirty(sig); }
      if (EN.snd) { EN.snd.stop(); EN.snd = null; }
      if (EN.light) EN.light.intensity = 0;
      return;
    }
    if (pos) EN.pos = pos.slice();
    for (const a of enActors().concat(sig ? [sig] : [])) { a.movable = true; a.capsule = false; }
    if (sig) for (const m of matsOf(sig, /./)) { m.emissive = [0.35, 1.0, 0.55]; m.emissiveStrength = 5.0; }
    if (sig) { sig.__mergedDirty = true; markBatchesDirty(); }
    if (!EN.snd) EN.snd = S().creature();
    if (!EN.light) { EN.light = makeLight('point', { name: 'Свет сущности', pos: EN.pos.slice(), color: [0.42, 1.0, 0.55], intensity: 0, radius: 6 }); EN.light.castShadow = false; lights.push(EN.light); }
  }
  function enDraw(dt) {
    if (!EN.on) return;
    EN.t += dt * EN.slow;
    const [a, b, c] = enActors(), sig = TO.actor('Знак сущности');
    EN.sw -= dt * EN.slow;
    const wild = EN.state === 'hunt' || EN.state === 'grab' || EN.state === 'door';
    if (EN.sw <= 0) { EN.sw = 0.04 + Math.random() * (wild ? 0.1 : 0.22); EN.mode = Math.random() < 0.45 ? 0 : Math.random() < 0.6 ? 1 : 2; }
    const bob = Math.sin(EN.t * 9) * 0.03, P0 = [EN.pos[0], EN.pos[1] + bob + (EN.lift || 0), EN.pos[2]];
    const off = [Math.cos(EN.yaw) * 0.09, 0, -Math.sin(EN.yaw) * 0.09];
    const lean = EN.state === 'door' ? 0.25 * Math.sin(EN.t * 11) : EN.state === 'hunt' ? 0.12 : 0;
    const rot = (y) => lean ? Q.mul(TO.qyaw(y), Q.axisAngle([1, 0, 0], lean)) : null;
    if (a) enPlace(a, EN.mode !== 1 ? P0 : HIDE, EN.yaw, ONE, rot(EN.yaw));
    if (b) enPlace(b, EN.mode !== 0 ? P0 : HIDE, EN.yaw + (EN.mode === 2 ? 0.25 : 0), ONE, rot(EN.yaw));
    if (c) enPlace(c, EN.mode === 2 ? [P0[0] + off[0], P0[1], P0[2] + off[2]] : HIDE, EN.yaw - 0.2, ONE, rot(EN.yaw - 0.2));
    if (sig) {   // знак — на грудях, частина фігури: повертається з тілом, нахиляється з ним, мерехтить разом із ним
      const fw = [Math.sin(EN.yaw), 0, Math.cos(EN.yaw)];
      const sp = [P0[0] + fw[0] * 0.17, P0[1] + 1.32, P0[2] + fw[2] * 0.17];
      const jit = EN.mode === 2 ? 0.035 : 0;
      sig.pos = [sp[0] + off[0] * (jit ? 1 : 0), sp[1], sp[2] + off[2] * (jit ? 1 : 0)];
      sig.rot = rot(EN.yaw) || TO.qyaw(EN.yaw);
      const s = 1 + 0.04 * Math.sin(EN.t * 6.1); sig.scale = [s, s, s];
      markTransformDirty(sig);
    }
    if (EN.light) { EN.light.pos = [EN.pos[0], EN.pos[1] + 2.0, EN.pos[2]]; EN.light.intensity = (5 + 2.5 * Math.abs(Math.sin(EN.t * 7))) * (EN.dim == null ? 1 : EN.dim); }
    if (EN.snd) EN.snd.set([EN.pos[0], EN.pos[1] + 1.4, EN.pos[2]], wild ? 1.0 : 0.6);
  }
  // заломлення повітря й ореол довкола (фінальний прохід рушія, той самий канал, що в главі 1)
  const POST0 = {};
  function fxTick() {
    const g = window.__gameFx || (window.__gameFx = new Float32Array(8));
    g.fill(0);
    const pc = window.__postCfg;
    if (pc && POST0.grain == null) { POST0.grain = pc.grain; POST0.chroma = pc.chroma || 0; }
    let near = 0;
    if (EN.on && typeof viewProjM !== 'undefined' && viewProjM) {
      const ca = getCamActor(), e = ca ? ca.pos : TO.Player.eye();
      const c = [EN.pos[0], EN.pos[1] + 1.1, EN.pos[2]], m = viewProjM;
      const cx = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], cy = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13], cw = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
      const d = dist3(c, e); near = TO.clamp(1 - (d - 2) / 10, 0, 1);
      if (cw > 0.3) {
        const cv = document.getElementById('gpu');
        g[0] = cx / cw * 0.5 + 0.5; g[1] = 1 - (cy / cw * 0.5 + 0.5);
        g[2] = Math.min(0.95, 1.4 / Math.max(0.5, d) * (1 / Math.tan(cam.fov / 2)) * 0.5);
        g[3] = (EN.state === 'hunt' || EN.state === 'grab' ? 1.0 : 0.7) * (0.82 + 0.18 * Math.random()) * EN.slow;
        g[4] = d; g[5] = 0.85; g[6] = cv ? cv.width / Math.max(1, cv.height) : 16 / 9;
      }
    }
    if (pc && POST0.grain != null) { pc.chroma = POST0.chroma + near * 0.9; pc.grain = POST0.grain + near * 0.03; }
  }

  /* ── навігація: граф вузлів рівня; ребро з дверима — сутність їх виламує (не миттєво) ── */
  let NAV = null;
  function navInit() {
    const n = L().nav; if (!n) return;
    NAV = { nodes: n.nodes, adj: {} };
    for (const k in n.nodes) NAV.adj[k] = [];
    for (const e of n.edges) { NAV.adj[e[0]].push({ to: e[1], door: e[2] || null }); NAV.adj[e[1]].push({ to: e[0], door: e[2] || null }); }
  }
  function navNearest(p) {
    let best = null, bd = 1e9;
    for (const k in NAV.nodes) {
      const q = NAV.nodes[k], dy = Math.abs(q[1] - p[1]);
      if (dy > 1.6) continue;
      const d = dist2(p, q) + dy * 3;
      if (d < bd && (d < 4 || losClear([p[0], p[1] + 1.2, p[2]], [q[0], q[1] + 1.2, q[2]]))) { bd = d; best = k; }
    }
    if (!best) for (const k in NAV.nodes) { const d = dist3(p, NAV.nodes[k]); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  function navPath(from, to) {   // A* по вузлах
    if (from === to) return [to];
    const open = new Map([[from, 0]]), g = { [from]: 0 }, came = {}, H = (k) => dist3(NAV.nodes[k], NAV.nodes[to]);
    while (open.size) {
      let cur = null, cf = 1e18; for (const [k, f] of open) if (f < cf) { cf = f; cur = k; }
      if (cur === to) { const out = [cur]; while (came[cur]) { out.unshift(came[cur].k); cur = came[cur].k; } return out; }
      open.delete(cur);
      for (const e of NAV.adj[cur]) {
        const ng = g[cur] + dist3(NAV.nodes[cur], NAV.nodes[e.to]);
        if (g[e.to] == null || ng < g[e.to]) { g[e.to] = ng; came[e.to] = { k: cur }; open.set(e.to, ng + H(e.to)); }
      }
    }
    return null;
  }
  function edgeDoor(a, b) { const e = NAV.adj[a] && NAV.adj[a].find(x => x.to === b); return e && e.door ? doorBy(e.door) : null; }
  // видимість: відрізок проти статичних коробок і зачинених дверей
  function losClear(a, b) {
    const d = dist3(a, b), n = Math.max(2, Math.ceil(d / 0.3)), W = TO.World, tmp = [];
    for (let i = 1; i < n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      for (const bx of W.near(x, z, 0.05, tmp)) if (x > bx.x0 && x < bx.x1 && z > bx.z0 && z < bx.z1 && y > bx.y0 && y < bx.y1) return false;
    }
    for (const dr of W.doors) if (dr.open < 0.6 && segDoor(a, b, dr)) return false;
    return true;
  }
  function segDoor(a, b, dr) {
    const v = [Math.cos(dr.yaw()), -Math.sin(dr.yaw())], h = dr.hinge, e = [h[0] + v[0] * dr.w, h[2] + v[1] * dr.w];
    if (Math.max(a[1], b[1]) < h[1] - 0.2 || Math.min(a[1], b[1]) > h[1] + 2.3) return false;
    const s1 = [b[0] - a[0], b[2] - a[2]], s2 = [e[0] - h[0], e[1] - h[2]];
    const den = s1[0] * s2[1] - s1[1] * s2[0]; if (Math.abs(den) < 1e-9) return false;
    const dx = h[0] - a[0], dz = h[2] - a[2];
    const t = (dx * s2[1] - dz * s2[0]) / den, u = (dx * s1[1] - dz * s1[0]) / den;
    return t > 0 && t < 1 && u > 0 && u < 1;
  }
  function closedDoorOnSeg(a, b) { for (const dr of TO.World.doors) if (dr.open < 0.6 && segDoor(a, b, dr)) return dr; return null; }

  /* ── поведінка: hunt (бачить) → track (шлях до останнього місця) → search (обходить сусідні вузли) → patrol ── */
  function enStart(pos, state) {
    enShow(true, pos);
    Object.assign(EN, { state: state || 'track', path: [], doorT: 0, door: null, slow: 1, searchT: 0, sawHide: null, stuck: 0, stuckD: 1e9, last: TO.Player.pos.slice(), dim: 1, lift: 0 });
    EN.pos[1] = TO.World.ground(EN.pos[0], EN.pos[2], 0.3, EN.pos[1] + 0.5, 1.0);
  }
  function enMove(tg, sp, dt) {
    const vx = tg[0] - EN.pos[0], vz = tg[2] - EN.pos[2], Ld = Math.hypot(vx, vz);
    if (Ld > 0.03) { const s = Math.min(Ld, sp * dt); EN.pos[0] += vx / Ld * s; EN.pos[2] += vz / Ld * s; EN.head = Math.atan2(vx, vz); }
    TO.World.collide(EN.pos, 0.34, EN.pos[1], 0.45, 1.8);
    EN.pos[1] = TO.World.ground(EN.pos[0], EN.pos[2], 0.3, EN.pos[1] + 0.5, 0.8);
    return Ld;
  }
  function enRepath(target) {
    const a = navNearest(EN.pos), b = navNearest(target);
    EN.path = (a && b && navPath(a, b)) || [];
    EN.pathEnd = target.slice();
  }
  function enUpdate(dt) {
    if (!EN.on || EN.state === 'off' || EN.state === 'cine') return;
    const Pl = TO.Player, pe = Pl.eye(), ee = [EN.pos[0], EN.pos[1] + 1.6, EN.pos[2]];
    const d = dist3(Pl.pos, EN.pos), sameLevel = Math.abs(Pl.pos[1] - EN.pos[1]) < 1.4;
    // видимість — 8 разів на секунду
    EN.losT -= dt;
    if (EN.losT <= 0) { EN.losT = 0.12; EN.los = !O.hidden && d < 24 && losClear(ee, pe); }
    const loud = !O.hidden && d < 7 && Math.hypot(Pl.vel[0], Pl.vel[2]) > 4.2;   // біг поруч чути
    if (EN.los || loud) {
      if (EN.state !== 'hunt' && EN.state !== 'door') { snd('cr_scream', { pos: ee, vol: 0.6 }); EN.snd && EN.snd.scream(); S().heart(true, 0.6); S().panting(true, 0.4); }
      EN.seen = performance.now(); EN.last = Pl.pos.slice();
      if (EN.state !== 'door') EN.state = 'hunt';
    }
    if (O.hidden && !EN.sawHide && performance.now() - EN.seen < 900 && d < 10) EN.sawHide = O.hidden;   // бачила, куди сховався
    let face = EN.head || EN.yaw;
    const sp = EN.speed * EN.slow;
    if (EN.state === 'door') {
      EN.doorT -= dt; face = Math.atan2(EN.door.hinge[0] - EN.pos[0], EN.door.hinge[2] - EN.pos[2]);
      EN.bangT = (EN.bangT || 0) - dt;
      if (EN.bangT <= 0) { EN.bangT = 0.5 + Math.random() * 0.25; snd('door_bang', { pos: EN.door.center(), vol: 0.9, ref: 3 }); EN.door.actor.rot = TO.qyaw(EN.door.yaw() + (Math.random() - 0.5) * 0.04); markTransformDirty(EN.door.actor); }
      if (EN.doorT <= 0) {   // вибила: двері навстіж
        EN.door.locked = false; EN.door.target = 1; if (EN.door.pair) { EN.door.pair.locked = false; EN.door.pair.target = 1; }
        S().door(EN.door.center(), { slam: true });
        EN.state = EN.prev || 'track'; EN.door = null; EN.path = []; EN.repathT = 0;
      }
    } else if (EN.state === 'hunt') {
      const blocker = closedDoorOnSeg(EN.pos, Pl.pos);
      if ((EN.los || loud) && sameLevel && !blocker) { enMove(Pl.pos, sp, dt); face = EN.head; }
      else if (!EN.los && performance.now() - EN.seen > 1200) { EN.state = 'track'; EN.path = []; }
      else enFollow(EN.last, sp, dt);
      if (d < 1.05 && sameLevel && !O.hidden && !O.busy) return O.caught();
    } else if (EN.state === 'track') {
      if (O.hidden && EN.sawHide === O.hidden) {   // бачила, як ховався — іде прямо до шафки
        const lk = O.hidden.pos; const fr = O.hidden.front;
        const tgt = [lk[0] + fr[0] * 0.75, lk[1], lk[2] + fr[1] * 0.75];
        if (enFollow(tgt, sp, dt) < 0.5) return O.ripLocker();
      } else if (enFollow(EN.last || Pl.pos, sp * 0.85, dt) < 0.8) { EN.state = 'search'; EN.searchT = 0; EN.path = []; }
    } else if (EN.state === 'search' || EN.state === 'patrol') {
      EN.searchT += dt;
      if (!EN.path.length || EN.reached) {
        EN.reached = false;
        const here = navNearest(EN.pos);
        let goal = null;
        if (EN.state === 'search') { const nb = NAV.adj[here] || []; const pick = nb[(Math.random() * nb.length) | 0]; goal = pick ? pick.to : here; }
        else { const keys = Object.keys(NAV.nodes); goal = keys[(Math.random() * keys.length) | 0]; }
        EN.path = navPath(here, goal) || []; EN.pathEnd = NAV.nodes[goal].slice();
      }
      if (enFollow(EN.pathEnd, (EN.state === 'search' ? 0.55 : 0.45) * EN.speed, dt) < 0.6) { EN.reached = true; EN.path = []; }
      if (EN.state === 'search' && EN.searchT > 28) EN.state = 'patrol';
      // принюхується біля шафки, де сидить гравець
      if (O.hidden && dist2(EN.pos, O.hidden.pos) < 1.6) { EN.lockT += dt; S().heart(true, 0.9); if (EN.lockT > 3.5) { EN.lockT = 0; EN.path = []; EN.reached = true; } }
    }
    EN.yaw = EN.yaw + TO.angNorm(face - EN.yaw) * Math.min(1, dt * 8);
    // заспокоєння серця, коли далеко й не бачить
    if (!EN.los && d > 16) { EN.lostT += dt; if (EN.lostT > 6) { S().heart(false); S().panting(false); EN.lostT = 0; } } else EN.lostT = 0;
  }
  // рух шляхом графа до цілі; на ребрі з зачиненими дверима — ламати; повертає відстань до кінцевої цілі
  function enFollow(target, sp, dt) {
    EN.repathT = (EN.repathT || 0) - dt;
    if (!EN.path.length || EN.repathT <= 0 || !EN.pathEnd || dist3(EN.pathEnd, target) > 2.0) { enRepath(target); EN.repathT = 1.2; }
    // напряму, якщо видно й на тому ж рівні
    const direct = Math.abs(target[1] - EN.pos[1]) < 0.8 && dist2(EN.pos, target) < 12 && losClear([EN.pos[0], EN.pos[1] + 1.2, EN.pos[2]], [target[0], target[1] + 1.2, target[2]]);
    if (direct) { enMove(target, sp, dt); return dist3(EN.pos, target); }
    while (EN.path.length > 1 && dist2(EN.pos, NAV.nodes[EN.path[0]]) < 0.6 && Math.abs(NAV.nodes[EN.path[0]][1] - EN.pos[1]) < 1.2) EN.path.shift();
    const nk = EN.path[0];
    if (!nk) { enMove(target, sp, dt); return dist3(EN.pos, target); }
    const node = NAV.nodes[nk];
    // двері між поточним і наступним вузлом
    const dr = closedDoorOnSeg(EN.pos, node) || (EN.path.length > 1 ? null : null);
    if (dr && dist2(EN.pos, dr.center()) < 1.6) {
      EN.prev = EN.state === 'door' ? EN.prev : EN.state; EN.state = 'door'; EN.door = dr; EN.doorT = dr.locked ? 3.2 : 2.1; EN.bangT = 0;
      return 9;
    }
    const l = enMove(node, sp, dt);
    // застрягла — перескакує на наступний вузол (як перескок у главі 1)
    EN.stuckT = (EN.stuckT || 0) + dt;
    if (EN.stuckT > 1) { EN.stuck = (EN.stuckD - l < 0.2 && l > 0.8) ? EN.stuck + 1 : 0; EN.stuckD = l; EN.stuckT = 0; }
    if (EN.stuck >= 3) { EN.stuck = 0; EN.pos = node.slice(); snd('cr_shatter', { pos: node, vol: 0.6 }); S().glitch(0.3); }
    if (l < 0.45 && EN.path.length > 1) EN.path.shift();
    return dist3(EN.pos, target);
  }

  /* ═════════════ ШАФКИ: сховатися (вид крізь щілини), E — вийти ═════════════ */
  let lockOv = null;
  function lockOverlay(on) {
    if (!lockOv) {
      lockOv = document.createElement('div'); lockOv.id = 'to-lockerv';
      // вид крізь жалюзі дверцят: темні ламелі з вузькими щілинами + віньєтка
      lockOv.style.cssText = 'position:fixed;inset:0;z-index:30;pointer-events:none;opacity:0;transition:opacity .25s ease;' +
        'background:radial-gradient(ellipse 70% 62% at 50% 48%, rgba(0,0,0,0) 45%, rgba(0,0,0,.7) 100%),' +
        'repeating-linear-gradient(180deg, rgba(8,9,10,.93) 0px, rgba(8,9,10,.93) 3.0vh, rgba(0,0,0,0) 3.0vh, rgba(0,0,0,0) 5.4vh)';
      document.body.appendChild(lockOv);
    }
    lockOv.style.opacity = on ? '1' : '0';
  }
  function lockerBox(lk) {   // колайдер шафки — на час схованки вимикаємо (гравець усередині)
    const W = TO.World, p = lk.pos;
    return W.boxes.find(b => p[0] > b.x0 - 0.01 && p[0] < b.x1 + 0.01 && p[2] > b.z0 - 0.01 && p[2] < b.z1 + 0.01 && b.y1 > p[1] + 1.5 && b.y0 <= p[1] + 0.05);
  }
  async function hide(lk) {
    if (O.busy || O.hidden) return;
    O.busy = true; const k = K();
    const fr = lk.front, ins = [lk.pos[0] - fr[0] * 0.03, lk.pos[1], lk.pos[2] - fr[1] * 0.03];
    const yawOut = Math.atan2(-fr[0], -fr[1]);
    k.cineStart(); k.OV['to-bars'].classList.remove('on');
    const front = [lk.pos[0] + fr[0] * 0.7, lk.pos[1] + 1.62, lk.pos[2] + fr[1] * 0.7];
    snd('locker_open', { pos: [lk.pos[0], lk.pos[1] + 1, lk.pos[2]], vol: 0.8 });
    await k.cineTo(front, yawOut + Math.PI, -0.05, 0.35);
    await k.cineTo([ins[0], ins[1] + 1.6, ins[2]], yawOut + Math.PI * 0.5, -0.05, 0.35);
    await k.cineTo([ins[0], ins[1] + 1.6, ins[2]], yawOut, -0.05, 0.3);
    snd('locker_close', { pos: [lk.pos[0], lk.pos[1] + 1, lk.pos[2]], vol: 0.8 });
    lockOverlay(true);
    const box = lockerBox(lk); if (box) { lk._y1 = box.y1; box.y1 = -1e3; lk._box = box; }
    const la = TO.actor(lk.name); if (la) { la.visible = false; markBatchesDirty(); }   // зсередини — лише жалюзі оверлею
    k.cineEnd({ pos: ins }); TO.Player.yaw = yawOut; TO.Player.pitch = -0.05;
    TO.Player.frozen = true; O.hidden = lk; O.hideYaw = yawOut; O.busy = false; if (TO.Body) TO.Body.hidden = true;
    k.hint([['E', 'выйти']], 3);
    S().panting(true, 0.25);
  }
  async function unhide() {
    const lk = O.hidden; if (!lk || O.busy) return;
    O.busy = true; const k = K();
    snd('locker_open', { pos: [lk.pos[0], lk.pos[1] + 1, lk.pos[2]], vol: 0.8 });
    lockOverlay(false);
    k.cineStart(); k.OV['to-bars'].classList.remove('on');
    const out = [lk.pos[0] + lk.front[0] * 0.75, lk.pos[1], lk.pos[2] + lk.front[1] * 0.75];
    await k.cineTo([out[0], out[1] + 1.62, out[2]], O.hideYaw, 0, 0.45, true);
    if (lk._box) { lk._box.y1 = lk._y1; lk._box = null; }
    const la = TO.actor(lk.name); if (la) { la.visible = true; markBatchesDirty(); }
    O.hidden = null; EN.sawHide = null; if (TO.Body) TO.Body.hidden = false;
    k.cineEnd({ pos: out });
    setTimeout(() => snd('locker_close', { pos: [lk.pos[0], lk.pos[1] + 1, lk.pos[2]], vol: 0.6 }), 250);
    O.busy = false;
  }
  function hideTick() {
    if (!O.hidden || O.busy) return;
    const Pl = TO.Player;
    if (I.locked) {   // озирнутися крізь щілини: обмежений кут
      Pl.yaw = O.hideYaw + TO.clamp(TO.angNorm(Pl.yaw - I.dx * I.sens - O.hideYaw), -0.55, 0.55);
      Pl.pitch = TO.clamp(Pl.pitch - I.dy * I.sens, -0.35, 0.3);
    }
    if (I.hit('KeyE')) unhide();
  }
  O.ripLocker = async function () {
    if (O.busy) return; O.busy = true;
    const lk = O.hidden; EN.state = 'cine';
    lockOverlay(false);
    snd('locker_rip', { pos: [lk.pos[0], lk.pos[1] + 1, lk.pos[2]], vol: 1 });
    if (lk._box) { lk._box.y1 = lk._y1; lk._box = null; }
    const la = TO.actor(lk.name); if (la) { la.visible = true; markBatchesDirty(); }
    O.hidden = null;
    await O.caught(true);
  };

  /* ═════════════ ПОГОНЯ: зловила — автозбереження ═════════════ */
  O.caught = async function (already) {
    if (O.dead) return; O.dead = true; O.busy = true;
    const k = K(); EN.state = 'cine';
    k.cineStart(); k.Cine.shake = 0.6;
    const h = [EN.pos[0], EN.pos[1] + 1.55, EN.pos[2]];
    await k.cineTo(k.Cine.cur.pos, k.yawTo(k.Cine.cur.pos, h), k.pitchTo(k.Cine.cur.pos, h), 0.25);
    EN.snd && EN.snd.scream(); S().sting(1.0); snd('tk_grab', { vol: 0.9 });
    await k.glitch(0.55);
    await k.fade(1, 0.3);
    S().heart(false); S().panting(false);
    await O.respawn();
  };
  O.respawn = async function () {
    const k = K(), cp = localStorage.getItem(CP) || 'chase';
    O.dead = false; lockOverlay(false);
    if (O.hidden && O.hidden._box) { O.hidden._box.y1 = O.hidden._y1; O.hidden._box = null; }
    if (O.hidden) { const la = TO.actor(O.hidden.name); if (la) { la.visible = true; markBatchesDirty(); } }
    O.hidden = null; EN.sawHide = null; if (TO.Body) TO.Body.hidden = false;
    const spot = cp === 'key' ? { pos: P().drawer.slice(), yaw: Math.PI / 2 } : { pos: [P().pinWall[0] - 1.2, P().pinWall[1], P().pinWall[2]], yaw: Math.PI / 2 };
    if (cp === 'key') spot.pos = [P().drawer[0] - 0.9, 0, P().drawer[2]];
    k.cineEnd(spot); TO.Player.yaw = spot.yaw; TO.Player.pitch = 0;
    enStart(cp === 'key' ? L().nav.nodes.g_e2 : L().nav.nodes.lb_c, 'patrol');
    await sleep(800); await k.fade(0, 1.2);
    O.busy = false;
  };

  /* ═════════════ ЛАБОРАТОРІЯ: активація → двері зачиняються → сутність ═════════════ */
  async function labActivate() {
    MON.mode = 'resolve'; MON.k = 0;
    snd('glitch_a', { vol: 0.4, dur: 0.8 });
    await sleep(3600);
    // двері лабораторії самі зачиняються й замикаються
    const d = doorBy('Дверь лаборатории');
    if (d) { d.target = 0; d.locked = true; setTimeout(() => snd('metal_close', { pos: d.center(), vol: 1 }), Math.max(0, d.open / 1.6 * 1000 - 80)); }
    await sleep(1600);
    lightsDip(1.2);
    await sleep(900);
    pinScene();
  }
  function labLights(mode) {   // 'on' | 'off' (аварійне червоне)
    for (const l of lights) {
      if (!/^(Свет пультовой|Свет машинного зала|Свечение фотонной)/.test(l.name)) continue;
      if (l._i0 == null) { l._i0 = l.intensity; l._c0 = l.color.slice(); }
      if (mode === 'on') { l.intensity = l._i0; l.color = l._c0.slice(); }
      else if (/^Свет пультовой/.test(l.name)) { l.intensity = l._i0 * 0.28; l.color = [1.0, 0.12, 0.08]; }
      else l.intensity = 0;
    }
    const base = TO.actor('Подвал');
    for (const m of matsOf(base, /^M_in_(beam|photon|ledblue|fluo)$/)) {
      if (m._e0 == null) m._e0 = m.emissiveStrength == null ? 1 : m.emissiveStrength;
      m.emissiveStrength = mode === 'on' ? m._e0 : (/fluo/.test(m.name) ? 0.15 : 0.0);
    }
    if (base) { base.__mergedDirty = true; markBatchesDirty(); }
  }
  async function pinScene() {
    O.busy = true; const k = K(), Pl = TO.Player;
    const pw = P().pinWall;
    const pinEye = [pw[0], pw[1] + 1.78, pw[2]];
    const lookW = -Math.PI / 2 * -1;      // обличчям на захід (від стіни в кімнату): yaw = +π/2
    k.cineStart();
    // сутність з'являється посеред пультової, у мерехтінні
    const ep = [pw[0] - 3.2, pw[1], pw[2] + 0.2];
    S().braam(0.8); S().glitch(0.6);
    enStart(ep, 'cine'); EN.yaw = Math.atan2(pw[0] - ep[0], pw[2] - ep[2]);
    await k.cineTo(k.Cine.cur.pos, k.yawTo(k.Cine.cur.pos, [ep[0], ep[1] + 1.6, ep[2]]), 0.02, 0.6);
    await sleep(700);
    // телекінез: різко відкидає спиною до стіни й тримає над підлогою
    snd('tk_grab', { vol: 1.0 }); snd('whoosh', { vol: 0.8 });
    k.Cine.shake = 0.5;
    await k.cineTo(pinEye, lookW, -0.04, 0.32);
    S().bodyFall([pw[0], pw[1] + 1.2, pw[2]]); S().hurtVoice(); k.Cine.shake = 0.9;
    const hum = snd('amb_trian2', { loop: true, vol: 0.0, fadeIn: 1.5 }); if (hum) hum.set(null, 0.7);
    S().heart(true, 0.7); S().panting(true, 0.5);
    await sleep(600);
    // підпливає ближче, підіймається
    const near = [pw[0] - 1.9, pw[1], pw[2]];
    const t0 = performance.now();
    while (performance.now() - t0 < 1800) { const x = (performance.now() - t0) / 1800; EN.pos = [TO.lerp(ep[0], near[0], ease(x)), pw[1], TO.lerp(ep[2], near[2], ease(x))]; EN.lift = 0.25 * ease(x); await sleep(16); }
    const face = [near[0], near[1] + 1.95, near[2]];
    await k.cineTo(pinEye, k.yawTo(pinEye, face), k.pitchTo(pinEye, face), 0.8);
    k.Cine.shake = 0.15;
    for (const id of ['e2_1', 'e2_2', 'e2_3']) { await k.say(id); await sleep(350); }
    await sleep(500);
    await k.say('h2_break');
    await sleep(300);
    // Ник дотягується до блока керування праворуч (північ) і трощить його
    const rack = [pw[0] - 0.1, pw[1] + 1.2, pw[2] - 1.5];
    await k.cineTo(pinEye, k.yawTo(pinEye, rack), k.pitchTo(pinEye, rack), 0.45);
    snd('smash', { pos: rack, vol: 1 }); snd('arc', { pos: rack, vol: 1 }); S().flash(0.8);
    const spark = makeLight('point', { name: 'Искры', pos: rack.slice(), color: [0.7, 0.85, 1.0], intensity: 120, radius: 9 }); spark.castShadow = false; lights.push(spark);
    O.sparks = snd('sparks', { pos: rack, loop: true, vol: 0.7, ref: 2 });
    k.Cine.shake = 1.1;
    MON.mode = 'dead'; for (const s of MON.list) monDraw(s, 0);
    labLights('off');
    EN.snd && EN.snd.scream(); S().sting(0.9); k.glitch(0.6);
    if (hum) hum.stop(0.4);
    (async () => { for (let i = 0; i < 26; i++) { spark.intensity = Math.random() < 0.5 ? 0 : 30 + Math.random() * 120; await sleep(40 + Math.random() * 60); } spark.intensity = 0; const j = lights.indexOf(spark); if (j >= 0) lights.splice(j, 1); })();
    st.qc = 1; save();
    if (O.hum) { O.hum.stop(1.5); O.hum = null; }
    // хватка зникає: падає на підлогу, сутність відкинуло
    EN.lift = 0;
    await sleep(500);
    const floorEye = [pw[0] - 0.3, pw[1] + 0.75, pw[2]];
    S().bodyFall([pw[0], pw[1] + 0.3, pw[2]]);
    await k.cineTo(floorEye, lookW + 0.4, -0.25, 0.4);
    EN.pos = [EN.pos[0] - 1.2, EN.pos[1], EN.pos[2]];
    await sleep(900);
    // двері лабораторії: електронний замок знеструмлено — відчинились
    const d = doorBy('Дверь лаборатории'); if (d) { d.locked = false; d.target = 0.6; S().door(d.center(), { open: true }); }
    await k.cineTo([pw[0] - 0.6, pw[1] + 1.66, pw[2]], k.yawTo(pinEye, L().nav.nodes.lab_door), 0, 1.0);
    k.hint([['Shift', 'бежать'], ['E', 'закрыть дверь, спрятаться в шкафчик']], 7);
    localStorage.setItem(CP, 'chase');
    k.cineEnd({ pos: [pw[0] - 0.6, pw[1], pw[2]] });
    O.busy = false;
    S().panting(true, 0.45);
    setTimeout(() => { EN.state = 'hunt'; EN.seen = performance.now(); EN.last = TO.Player.pos.slice(); }, 2400);
    drawerArm();
  }

  /* ═════════════ АУДИТОРІЯ 110: стіл викладача на 6 шухляд. Кожна висувається/засувається (E). У шухляді
     deskKey — ключ від аварійного виходу: до аварії в підвалі вона замкнена; відчинена — другий натиск бере ключ. ═════════════ */
  const DR = { list: [], t: 0 };
  function drawerArm() {
    if (DR.list.length) return;
    const pts = P(), key = TO.actor('Ключ выхода');
    (pts.drawers || []).forEach((d, i) => {
      const a = TO.actor(d.name); if (!a) return;
      a.movable = true; a.capsule = false;
      const it = { i, a, base: a.pos.slice(), open: 0, target: 0, d, isKey: i === pts.deskKey };
      it.int = K().interact({ pos: d.front, r: 0.22,
        get label() { return it.isKey && it.open > 0.9 && !st.exitKey ? 'Взять ключ' : it.target > 0.5 ? 'Закрыть ящик' : 'Открыть ящик'; },
        use: () => drawerUse(it) });
      it.int.enabled = true;
      DR.list.push(it);
    });
    // ключ лежить у своїй шухляді (рухається разом із нею); узятий — схований
    const kd = DR.list.find(x => x.isKey);
    if (key) { key.movable = true; key.pos = st.exitKey || !kd ? HIDE.slice() : kd.d.inside.slice(); markTransformDirty(key); }
  }
  function drawerUse(it) {
    if (it.isKey && it.open > 0.9 && !st.exitKey) {          // другий натиск — узяти ключ
      st.exitKey = 1; save();
      const key = TO.actor('Ключ выхода'); if (key) { key.pos = HIDE.slice(); markTransformDirty(key); }
      snd('keys', { pos: it.d.front, vol: 0.8 });
      TO.UI.sub('', 'Ключ с биркой «Аварийный выход»', 3.0);
      localStorage.setItem(CP, 'key');
      return;
    }
    if (it.isKey && !st.qc && it.target < 0.5) { snd('door_locked', { pos: it.d.front, vol: 0.6, slice: 3 }); TO.UI.sub('', 'Заперто', 1.2); return; }
    it.target = it.target > 0.5 ? 0 : 1;
    snd('drawer', { pos: it.d.front, vol: 0.8, rate: it.target ? 1 : 1.12 });
    // ключ береться сам, щойно шухляда висунулась (без другого натиску — його не було видно й не знаходили)
    if (it.isKey && it.target && !st.exitKey) setTimeout(() => { if (it.target && !st.exitKey) { it.open = Math.max(it.open, 0.95); drawerUse(it); } }, 500);
  }
  function drawersTick(dt) {
    for (const it of DR.list) {
      if (it.open === it.target) continue;
      it.open = TO.clamp(it.open + (it.target > it.open ? 1 : -1) * dt / 0.45, 0, 1);
      const e = ease(it.open), dx = 0.3 * e;                     // висувається на схід (+x рушія) на 30 см
      it.a.pos = [it.base[0] + dx, it.base[1], it.base[2]]; markTransformDirty(it.a);
      it.int.pos = [it.d.front[0] + dx, it.d.front[1], it.d.front[2]];
      if (it.isKey && !st.exitKey) { const key = TO.actor('Ключ выхода'); if (key) { key.pos = [it.d.inside[0] + dx, it.d.inside[1], it.d.inside[2]]; markTransformDirty(key); } }
    }
  }

  /* ═════════════ ФІНАЛ: аварійний вихід, сутність наздоганяє, знімки телефоном ═════════════ */
  function exitUse() {
    if (O.busy) return;
    const p = P().exitDoor;
    if (!st.exitKey) { S().door(p, { locked: true }); TO.UI.sub('', 'Заперто. Ключ — у преподавателя, ауд. 110', 2.8); return; }
    finale();
  }
  // телефон у руці (пози відносно камери кат-сцени) і екран-камера
  const qnorm = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(v => v / l); };
  function qbasis(X, Y, Z) {
    const tr = X[0] + Y[1] + Z[2]; let q;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, 0.25 * s]; }
    else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [0.25 * s, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
    else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, 0.25 * s, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; }
    else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, 0.25 * s, (X[1] - Y[0]) / s]; }
    return qnorm(q);
  }
  function phonePose(k01) {
    const c = K().Cine.cur, f = TO.fwd(c.yaw, c.pitch), r = [Math.cos(c.yaw), 0, -Math.sin(c.yaw)];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const lo = [0.08, -0.45, 0.3], hi = [0.0, -0.06, 0.3];
    const o = [0, 1, 2].map(i => r[i] * TO.lerp(lo[0], hi[0], k01) + u[i] * TO.lerp(lo[1], hi[1], k01) + f[i] * TO.lerp(lo[2], hi[2], k01));
    const tl = 0.1, Y = f.map((v, i) => -v * Math.cos(tl) + u[i] * Math.sin(tl)), Z = u.map((v, i) => -v * Math.cos(tl) - f[i] * Math.sin(tl));
    return { pos: c.pos.map((v, i) => v + o[i]), rot: qbasis(r, Y, Z) };
  }
  async function finale() {
    O.busy = true; const k = K(), Pl = TO.Player;
    const dp = P().exitDoor, sp = P().exitStand;
    const eye = [sp[0], sp[1] + 1.66, sp[2]];
    k.cineStart();
    await k.cineTo(eye, k.yawTo(eye, dp), k.pitchTo(eye, dp) * 0.5, 0.9, true);
    snd('key_lock', { pos: dp, vol: 0.9 });
    await sleep(900);
    // двері прочиняються: вечірнє світло знадвору
    const door = TO.actor('Аварийный выход');
    const y0 = door ? 2 * Math.atan2(door.rot[1], door.rot[3]) : 0;
    snd('safe_open', { pos: dp, vol: 0.7 });
    const dusk = makeLight('point', { name: 'Вечер снаружи', pos: [dp[0] - 1.2, dp[1] + 0.6, dp[2]], color: [1.0, 0.62, 0.32], intensity: 0, radius: 7 }); dusk.castShadow = false; lights.push(dusk);
    const t0 = performance.now();
    const openTo = (a, ms) => new Promise(res => { const ts = performance.now(), a0 = door ? O.exitA || 0 : 0; const step = () => { const x = Math.min(1, (performance.now() - ts) / ms); O.exitA = TO.lerp(a0, a, ease(x)); if (door) { door.rot = TO.qyaw(y0 + O.exitA); markTransformDirty(door); } dusk.intensity = 24 * O.exitA; if (x < 1) requestAnimationFrame(step); else res(); }; step(); });
    await openTo(0.35, 900);
    await sleep(300);
    // позаду — вона
    const back = TO.fwd(k.Cine.cur.yaw + Math.PI, 0);
    let ep = [sp[0] + back[0] * 6.0, sp[1], sp[2] + back[2] * 6.0];
    const tst = ep.slice(); TO.World.collide(tst, 0.4, sp[1], 0.45, 1.8); ep = tst;
    enStart(ep, 'cine'); EN.yaw = Math.atan2(sp[0] - ep[0], sp[2] - ep[2]);
    EN.snd && EN.snd.scream(); S().braam(0.9); S().heart(true, 0.8);
    const rush = { on: true };
    (async () => { while (rush.on) { const v = [sp[0] - EN.pos[0], sp[2] - EN.pos[2]], l = Math.hypot(v[0], v[1]); if (l > 1.7) { const s = Math.min(l - 1.7, 4.2 * EN.slow * 0.016); EN.pos[0] += v[0] / l * s; EN.pos[2] += v[1] / l * s; } EN.yaw = Math.atan2(v[0], v[1]); await sleep(16); } })();
    await sleep(250);
    k.Cine.shake = 0.5;
    const look = () => [EN.pos[0], EN.pos[1] + 1.5, EN.pos[2]];
    await k.cineTo(eye, k.yawTo(eye, look()), k.pitchTo(eye, look()), 0.55);
    // телефон: дістає й піднімає до очей
    const ph = TO.actor('Телефон');
    let scr = null;
    if (ph) {
      ph.movable = true; ph.capsule = false;
      const m = matsOf(ph, /phone_screen/i)[0];
      if (m) scr = canvasScreen(ph, m, 216, 480, 2.0);
    }
    const drawCam = (flash) => {
      if (!scr) return; const { cx, cv } = scr, W = cv.width, H = cv.height;
      cx.fillStyle = flash ? '#f4fff6' : '#0b120d'; cx.fillRect(0, 0, W, H);
      if (!flash) { cx.fillStyle = 'rgba(90,255,140,.10)'; cx.fillRect(10, 60, W - 20, H - 170); cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 2; cx.strokeRect(W / 2 - 40, H / 2 - 70, 80, 80); }
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(W / 2, H - 52, 26, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = '#fff'; cx.lineWidth = 3; cx.beginPath(); cx.arc(W / 2, H - 52, 33, 0, Math.PI * 2); cx.stroke();
      scr.push();
    };
    drawCam(false);
    S().cloth(0.3);
    let up = 0; const hold = { on: true };
    (async () => { while (hold.on) { up = Math.min(1, up + 0.016 / 0.6); if (ph) { const q = phonePose(ease(up)); ph.pos = q.pos; ph.rot = q.rot; markTransformDirty(ph); if (TO.Body && TO.Body.holdSet) TO.Body.holdSet('Right', ph, TO.Body.GRIPS.phoneR); } await sleep(16); } })();
    await sleep(700);
    const flashL = makeLight('point', { name: 'Вспышка', pos: eye.slice(), color: [0.95, 0.97, 1.0], intensity: 0, radius: 18 }); flashL.castShadow = false; lights.push(flashL);
    const fl = k.OV['to-flash'];
    for (let i = 0; i < 3; i++) {
      S().camShutter(); drawCam(true);
      fl.style.transition = 'none'; fl.style.opacity = '0.85'; flashL.intensity = 260;
      S().glitch(0.35); snd('cr_shatter', { pos: look(), vol: 0.7, rate: 0.9 - i * 0.12 });
      await sleep(70); flashL.intensity = 0;
      requestAnimationFrame(() => { fl.style.transition = 'opacity .5s ease'; fl.style.opacity = '0'; });
      drawCam(false);
      // з кожним знімком сутність повільнішає: рух, мерехтіння, звук
      EN.slow = [0.4, 0.15, 0.04][i];
      if (EN.snd && EN.snd.set) EN.snd.set([EN.pos[0], EN.pos[1] + 1.4, EN.pos[2]], 0.6 - i * 0.18);
      k.Cine.shake = 0.25;
      await sleep(i < 2 ? 1100 : 600);
    }
    S().tinnitus(0.4);
    await k.cineTo(eye, k.Cine.cur.yaw, k.Cine.cur.pitch + 0.02, 1.0);
    await k.fade(1, 3.2);
    rush.on = false; hold.on = false;
    if (ph && TO.Body && TO.Body.holdDrop) TO.Body.holdDrop('Right', ph);
    enShow(false); S().heart(false); S().panting(false);
    if (O.sparks) O.sparks.stop(0.5);
    // додому: сцена дому (глава 1), вечір того ж дня, ТВ вимкнений
    localStorage.removeItem('to.scene'); localStorage.removeItem(CP);
    localStorage.setItem('to.ch1.cp', 'ch2home');
    if (O.hum) { O.hum.stop(0.5); O.hum = null; }
    O.on = false; O.busy = false;
    try { const g = window.__gameFx; if (g) g.fill(0); } catch (e) { }
    // дім — у тій самій сторінці (без перезавантаження й кліку): сцена глави 1, вечір того ж дня
    await Promise.all([window.__toSwitchScene('ch1'), sleep(1500)]);
    TO.Story.resetScene();
    TO.Story.begin('ch2home');
  }


  /* ═════════════ ЗОНИ ВИДИМОСТІ: корпус — одна сцена, але підвал, другий поверх і далекі кімнати першого
     звідки гравець стоїть не видно (стіни). Їхні моделі ховаємо, лампи гасимо — менше трикутників, менше
     світел у кластерах і тіньових проходів. Перемикання — лише коли гравець переходить у іншу зону. ═════════════ */
  const ZN = { items: [], lights: [], cur: '', t: 0 };
  const SHELL = { 'Корпус': 'f1', 'Окна': 'f1', 'Второй этаж': 'up', 'Окна второго этажа': 'up', 'Подвал': 'base', 'Стекло лаборатории': 'base' };
  const DYN = /^(Сущность|Знак сущности|Телефон|Ключ|Ключи|Дверца сейфа|Тело игрока|Ящик стола)/;
  function zoneOf(p) {            // зона точки (рушій): base | up | f1:<кімната>
    // клітка сходів у підвал — лише до стелі першого поверху (3.8): над нею, у плані, — бібліотека
    if (inRoom('stairwell', p) && p[1] < 3.9) return p[1] < -0.8 ? 'base' : 'f1:stairwell';
    if (p[1] < -0.8) return 'base';
    if (inRoom('lobby', p) && p[1] < 6.4) return 'f1:lobby';            // хол — двосвітній (стеля 6.2)
    if (p[1] > 4.0) return 'up';                                        // підлога другого поверху 5.1; лампи першого — ≤ 3.8
    for (const r of ['corr_w', 'corr_e', 'class', 'office']) if (inRoom(r, p)) return 'f1:' + r;
    return 'f1:lobby';                                  // проходи між кімнатами, майданчик за дверима нагору — видно все, крім підвалу
  }
  function zonesInit() {
    ZN.items = []; ZN.lights = [];
    for (const a of actors) {
      if (!a.imported || DYN.test(a.name || '')) continue;
      let z = SHELL[a.name];
      if (!z) { if (/^Дверь наверх/.test(a.name)) continue; z = zoneOf(a.pos || [0, 0, 0]); }
      ZN.items.push({ a, z });
    }
    for (const l of lights) if (l.lightType === 'point' && !/сущности|Вспышка|Искры|Вечер/.test(l.name)) ZN.lights.push({ l, z: zoneOf(l.pos) });
    ZN.cur = '';
  }
  // що видно з кожної зони гравця
  function visibleSet(pz) {
    if (pz === 'base') return (p) => p === 'base' || p === 'f1:stairwell';
    if (pz === 'f1:stairwell') return (p) => p === 'base' || p === 'f1:stairwell' || p === 'f1:corr_w' || p === 'f1';
    if (pz === 'up') return (p) => p === 'up' || p === 'f1' || p === 'f1:lobby';
    if (pz === 'f1:lobby') return (p) => p === 'up' || p.startsWith('f1');
    if (pz === 'f1:corr_w') return (p) => p.startsWith('f1') || p === 'base';
    return (p) => p.startsWith('f1');      // коридор схід, аудиторія, кабінет
  }
  function zoneTick(dt) {
    ZN.t -= dt; if (ZN.t > 0) return; ZN.t = 0.2;
    const c = K().Cine, eye = c && c.on && c.cur ? [c.cur.pos[0], c.cur.pos[1] - 1.6, c.cur.pos[2]] : TO.Player.pos;
    // лабораторія й машинний зал — окрема зона: звідти не видно навіть клітки сходів
    let pz = zoneOf(eye);
    if (pz === 'base' && !inRoom('stairwell', eye)) pz = 'base';
    else if (pz === 'base') pz = 'f1:stairwell';
    if (pz === ZN.cur) return;
    ZN.cur = pz;
    const vis = visibleSet(pz);
    let dirty = false;
    for (const it of ZN.items) {
      const want = vis(it.z) || (it.z === 'f1' && pz !== 'base');
      if ((it.a.visible !== false) !== want) { it.a.visible = want; dirty = true; }
    }
    for (const it of ZN.lights) {
      const want = vis(it.z), l = it.l;
      if (!want && !l._zoneOff) { l._zi = l.intensity; l.intensity = 0; l._zoneOff = true; }
      else if (want && l._zoneOff) { l.intensity = l._zi; l._zoneOff = false; }
    }
    if (dirty) markBatchesDirty();
    try { _shadowDirty = true; } catch (e) { }
  }
  O.zones = ZN;

  /* ═════════════ ВХІД У СЦЕНУ: взаємодії й відновлення стану за збереженням ═════════════ */
  O.init = function () {
    O.on = true;
    /* стан — свіжий зі збереження: читався лише при завантаженні сторінки, тож «Новая игра» чи прохід із кампусу без
       перезавантаження лишали старий (напр. exitKey з тестового посилання — ключа в шухляді вже не було) */
    for (const k of Object.keys(st)) delete st[k];
    try { Object.assign(st, JSON.parse(localStorage.getItem(ST_KEY) || '{}')); } catch (e) { }
    DR.list = [];   // шухляди — заново: старі взаємодії стерті разом зі сценою (TO.World.interact)
    navInit(); safeInit(); monInit(); zonesInit();
    const k = K(), pts = P();
    // сейф і ключі
    const si = k.interact({ pos: pts.safe, r: 0.35, get label() { return st.safe ? null : 'Ввести код'; }, use: () => safeEnter() }); si.enabled = !st.safe;
    O.safeIt = si;
    const ki = k.interact({ pos: pts.safeIn, r: 0.3, label: 'Взять ключи', use: () => { takeKeys(); ki.enabled = false; } });
    O.keysIt = ki; ki.enabled = !!st.safe && !st.keys;
    // документи доктора
    const d1 = k.interact({ pos: pts.docReport, r: 0.28, label: 'Читать', use: () => readImage('/game/tex/doc_report.jpg', () => { st.doc1 = 1; save(); }) }); d1.enabled = true;
    const d2 = k.interact({ pos: pts.docMemo, r: 0.28, label: 'Читать', use: () => readImage('/game/tex/doc_memo.jpg', () => afterMemo()) }); d2.enabled = true;
    // шафки
    for (const lk of L().lockers || []) {
      const it = k.interact({ pos: [lk.pos[0] + lk.front[0] * 0.3, lk.pos[1] + 1.15, lk.pos[2] + lk.front[1] * 0.3], r: 0.45, label: 'Спрятаться', use: () => hide(lk) });
      it.enabled = true;
    }
    // аварійний вихід
    const ex = k.interact({ pos: pts.exitDoor, r: 0.6, get label() { return st.exitKey ? 'Открыть ключом' : 'Открыть'; }, use: () => exitUse() }); ex.enabled = true;
    // стан за збереженням
    if (st.keys) for (const n of ['Дверь наверх l', 'Дверь наверх r']) { const d = doorBy(n); if (d) d.locked = false; }
    if (st.doc2) basementOpen();
    if (st.qc) { labLights('off'); const d = doorBy('Дверь лаборатории'); setDoor(d, 0.6, false); drawerArm(); }
    else drawerArm();
    const key = TO.actor('Ключ выхода'); if (key) key.movable = true;
    // гул квантового комп'ютера (3D, з машинного залу) — доки його не зламано
    if (!st.qc && !O.hum) O.hum = snd('lab_hum', { loop: true, pos: pts.machine, vol: 0.9, ref: 2.5, roll: 1.4, fadeIn: 2 });
  };
  // старт із чекпоінта всередині (після «Продолжить» або смерті)
  O.startAt = async function (cp) {
    const k = K();
    if ((cp === 'chase' || cp === 'key') && st.qc) {
      await k.fade(1, 0);
      const spot = cp === 'key' ? { pos: [P().drawer[0] - 0.9, 0, P().drawer[2]], yaw: Math.PI / 2 } : { pos: [P().pinWall[0] - 0.6, P().pinWall[1], P().pinWall[2]], yaw: Math.PI / 2 };
      k.spawnAt(spot); TO.Player.yaw = spot.yaw;
      enStart(cp === 'key' ? L().nav.nodes.g_e2 : L().nav.nodes.lb_c, 'patrol');
      TO.Player.frozen = false;
      await k.fade(0, 1.4);
      return true;
    }
    return false;
  };

  O.update = function (dt) {
    if (!O.on) return;
    O.t += dt;
    if (SF.door && SF.open !== SF.target) { SF.open = TO.clamp(SF.open + (SF.target > SF.open ? 1 : -1) * dt / 1.1, 0, 1); safePose(); if (SF.open >= 1 && O.keysIt && !st.keys) O.keysIt.enabled = true; }
    safeKeys();
    drawersTick(dt);
    hideTick();
    monTick(dt);
    if (EN.on) { enUpdate(dt); enDraw(dt); }
    fxTick();
    zoneTick(dt);
    // гравець у темній лабораторії після аварії: тремтливе аварійне світло
    if (st.qc && Math.random() < 0.02) for (const l of lights) if (/^Свет пультовой/.test(l.name) && l._i0 && !l._zoneOff) l.intensity = l._i0 * (Math.random() < 0.3 ? 0.05 : 0.28);
  };
  window.__toOlarp = { st, EN, MON, SF, O };   // для перевірок з консолі
})();
