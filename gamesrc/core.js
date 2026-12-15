/* ТРЕТЬЯ ОПЦИЯ — ядро: утиліти, введення, HUD, звук. Глобальний простір TO. */
'use strict';
(function () {
  const TO = window.TO = window.TO || {};

  /* ---- утиліти */
  TO.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  TO.lerp = (a, b, t) => a + (b - a) * t;
  TO.smooth = (a, b, x) => { const t = TO.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  TO.damp = (a, b, k, dt) => TO.lerp(a, b, 1 - Math.exp(-k * dt));
  TO.angNorm = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  TO.fwd = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  TO.qyaw = (t) => [0, Math.sin(t / 2), 0, Math.cos(t / 2)];
  TO.actor = (name) => actors.find(a => a.name === name) || null;

  /* ---- введення */
  const Input = TO.Input = {
    keys: Object.create(null), pressed: Object.create(null), dx: 0, dy: 0, lmb: false, rmb: false,
    sens: 0.0022, locked: false, uiMode: false,
    install() {
      const cv = document.getElementById('gpu');
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        this.keys[e.code] = true; this.pressed[e.code] = true;
        if (['Space', 'Tab', 'F3', 'F8'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.keys = Object.create(null); });
      window.addEventListener('mousemove', (e) => { if (this.locked) { this.dx += e.movementX || 0; this.dy += e.movementY || 0; } });
      window.addEventListener('mousedown', (e) => {
        if (!this.locked) { if (!this.uiMode) this.lock(); return; }   // uiMode: меню/телефон — курсор вільний
        if (e.button === 0) { this.lmb = true; this.pressed.Mouse0 = true; }
        if (e.button === 2) { this.rmb = true; this.pressed.Mouse2 = true; }
      });
      window.addEventListener('mouseup', (e) => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; });
      window.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('pointerlockchange', () => {
        this.locked = document.pointerLockElement === cv;
        document.body.classList.toggle('to-cursor', !this.locked);
        TO.UI && TO.UI.lockHint(!this.locked);
      });
    },
    lock() { const cv = document.getElementById('gpu'); try { const p = cv.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => cv.requestPointerLock()); } catch (e) { try { cv.requestPointerLock(); } catch (x) { } } },
    hit(code) { const v = !!this.pressed[code]; this.pressed[code] = false; return v; },
    endFrame() { this.dx = 0; this.dy = 0; this.pressed = Object.create(null); },
  };

  /* ---- HUD */
  const UI = TO.UI = {
    el: {},
    build() {
      const h = document.createElement('div'); h.id = 'to-hud';
      h.innerHTML = '<div id="to-cross"></div><div id="to-prompt"></div><div id="to-sub"></div><div id="to-fps"></div>' +
        '<div id="to-lock">Щёлкните, чтобы продолжить</div>';
      document.body.appendChild(h);
      for (const id of ['to-cross', 'to-prompt', 'to-sub', 'to-fps', 'to-lock']) this.el[id] = document.getElementById(id);
    },
    _prompt: null,
    prompt(key, text) {
      const html = text ? '<b>' + key + '</b>' + text : '';
      if (html === this._prompt) return;
      this._prompt = html; this.el['to-prompt'].innerHTML = html;
      this.el['to-cross'].classList.toggle('hot', !!text);
    },
    _subT: 0,
    sub(who, text, secs) {
      const s = this.el['to-sub'];
      s.innerHTML = (who ? '<span class="who">' + who + '</span>' : '') + text;
      s.classList.add('on'); this._subT = secs || Math.max(2.2, text.length * 0.065);
    },
    tick(dt) { if (this._subT > 0 && (this._subT -= dt) <= 0) this.el['to-sub'].classList.remove('on'); },
    lockHint(on) { this.el['to-lock'] && this.el['to-lock'].classList.toggle('on', on); },
  };

  /* ---- звук (WebAudio): одноразові, петлі, 3D-позиція відносно слухача-камери */
  const Audio = TO.Audio = {
    ctx: null, buf: new Map(), master: null,
    ensure() {
      if (this.ctx) return this.ctx;
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
      return this.ctx;
    },
    async load(url) {
      if (this.buf.has(url)) return this.buf.get(url);
      const p = fetch(url).then(r => r.arrayBuffer()).then(ab => this.ensure().decodeAudioData(ab)).catch(e => { devlog('warn', 'звук ' + url + ': ' + e); return null; });
      this.buf.set(url, p); return p;
    },
    async play(url, o) {
      o = o || {}; const ctx = this.ensure(); const b = await this.load(url); if (!b) return null;
      const s = ctx.createBufferSource(); s.buffer = b; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1;
      const g = ctx.createGain(); g.gain.value = o.vol == null ? 1 : o.vol;
      let node = g;
      if (o.phone) {   // голос із динаміка телефону: смуга 350–3400 Гц, «носовий» пік, легке перевантаження
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 350; hp.Q.value = 0.9;
        const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 5; pk.Q.value = 1.1;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.9;
        const ws = ctx.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); } ws.curve = cv;
        g.connect(hp); hp.connect(pk); pk.connect(ws); ws.connect(lp); node = lp;
      }
      if (o.pos) {
        const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref || 1.5; p.rolloffFactor = o.rolloff || 1.2;
        p.positionX.value = o.pos[0]; p.positionY.value = o.pos[1]; p.positionZ.value = o.pos[2];
        node.connect(p); node = p; s.panner = p;
      }
      s.connect(g); node.connect(this.master); s.gainNode = g; s.start();
      return s;
    },
    listener(pos, f) {
      if (!this.ctx) return; const L = this.ctx.listener, t = this.ctx.currentTime;
      if (L.positionX) {
        L.positionX.setValueAtTime(pos[0], t); L.positionY.setValueAtTime(pos[1], t); L.positionZ.setValueAtTime(pos[2], t);
        L.forwardX.setValueAtTime(f[0], t); L.forwardY.setValueAtTime(f[1], t); L.forwardZ.setValueAtTime(f[2], t);
        L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t);
      }
    },
  };
})();

