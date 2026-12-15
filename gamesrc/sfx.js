/* ТРЕТЬЯ ОПЦИЯ — звук: записані семпли (Sonniss GDC, Freesound CC0; tools/build_sfx.py → game/sfx/).
   Шини: sfx (3D-джерела) і amb (петлі). У домі — коротка реверберація кімнати, вулиця чутна приглушено крізь стіни. */
'use strict';
(function () {
  const TO = window.TO, A = TO.Audio;
  const S = TO.Sfx = { ready: false, inside: null, mood: 'calm' };
  const BASE = '/game/sfx/';
  let MAN = {}; const BUF = {}; const lastSlice = {};
  let bus = null;

  /* ── шини: sfx → (сухо + ревер) → master; amb_ext → ФНЧ «крізь стіни» → master; amb_in → master */
  function buses() {
    if (bus) return bus;
    const c = A.ensure();
    const sfx = c.createGain(); sfx.connect(A.master);
    const rv = c.createConvolver(); rv.buffer = roomIR(c, 0.55); const rvG = c.createGain(); rvG.gain.value = 0; rv.connect(rvG); rvG.connect(A.master);
    const send = c.createGain(); send.gain.value = 1; send.connect(rv);
    const ext = c.createGain(), extF = c.createBiquadFilter(); extF.type = 'lowpass'; extF.frequency.value = 20000; extF.Q.value = 0.5;
    ext.connect(extF); extF.connect(A.master);
    const inn = c.createGain(); inn.gain.value = 0; inn.connect(A.master);
    return (bus = { sfx, send, rvG, ext, extF, inn });
  }
  // імпульс кімнати: стерео-шум з експоненційним спадом і темнішим хвостом (≈ спальня/коридор з меблями)
  function roomIR(c, sec) {
    const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / c.sampleRate, k = 0.25 + 0.7 * Math.min(1, t / sec);   // з часом — темніше
        lp += (Math.random() * 2 - 1 - lp) * (1 - k);
        d[i] = lp * Math.exp(-t * 9.5) * (i < c.sampleRate * 0.004 ? 0 : 1);
      }
    }
    return b;
  }
  // гравець у домі: вмикає ревер кімнати, вулицю ховає за стінами, тишу кімнати піднімає
  S.setInside = function (on) {
    if (!bus || S.inside === on) return; S.inside = on;
    const t = A.ctx.currentTime;
    bus.rvG.gain.setTargetAtTime(on ? 0.22 : 0.0, t, 0.25);
    bus.extF.frequency.setTargetAtTime(on ? 650 : 20000, t, 0.35);
    bus.ext.gain.setTargetAtTime(on ? 0.35 : 1.0, t, 0.35);
    bus.inn.gain.setTargetAtTime(on ? 1.0 : 0.0, t, 0.5);
  };

  S.load = async function () {
    try {
      MAN = await fetch(BASE + 'sfx.json', { cache: 'no-cache' }).then(r => r.json());
      await Promise.all(Object.keys(MAN).map(async k => { BUF[k] = await A.load(BASE + MAN[k].file); }));
      buses(); S.ready = true;
    } catch (e) { devlog('warn', 'звуки: ' + ((e && e.message) || e)); }
  };

  /* ── відтворення: name, {pos, vol, rate, detune, slice, loop, at, off, dur, dry, out, ref, roll, fadeIn} */
  function play(name, o) {
    o = o || {}; const b = BUF[name]; if (!b || !A.ctx) return null;
    const c = A.ctx, B = buses(), m = MAN[name];
    const s = c.createBufferSource(); s.buffer = b;
    s.playbackRate.value = o.rate || 1; if (o.detune) s.detune.value = o.detune;
    const g = c.createGain(); const vol = o.vol == null ? 1 : o.vol;
    const t0 = c.currentTime + (o.at || 0);
    if (o.fadeIn) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + o.fadeIn); } else g.gain.value = vol;
    s.connect(g);
    let node = g;
    if (o.pos) {
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref || 1.2; p.rolloffFactor = o.roll || 1.2;
      p.positionX.value = o.pos[0]; p.positionY.value = o.pos[1]; p.positionZ.value = o.pos[2];
      g.connect(p); node = p; s.panner = p;
    }
    node.connect(o.out || B.sfx); if (!o.dry && !o.out) node.connect(B.send);
    let off = o.off || 0, dur = o.dur;
    if (m && m.slices) {
      let i = o.slice;
      if (i == null) { do { i = (Math.random() * m.slices.length) | 0; } while (m.slices.length > 2 && i === lastSlice[name]); lastSlice[name] = i; }
      [off, dur] = m.slices[i % m.slices.length];
    }
    if (o.loop) { s.loop = true; s.start(t0, off); }
    else if (dur) s.start(t0, off, dur); else s.start(t0, off);
    return {
      src: s, gain: g,
      set(pos, v) { const t = c.currentTime; if (pos && s.panner) { s.panner.positionX.setTargetAtTime(pos[0], t, 0.05); s.panner.positionY.setTargetAtTime(pos[1], t, 0.05); s.panner.positionZ.setTargetAtTime(pos[2], t, 0.05); } if (v != null) g.gain.setTargetAtTime(v, t, 0.2); },
      stop(fade) { const t = c.currentTime, f = fade || 0.05; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + f); try { s.stop(t + f + 0.02); } catch (e) { } },
    };
  }
  S.play = play;
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ── кроки: поверхня (wood | grass | asphalt), біг/хода */
  S.step = function (sprint, surface) {
    const n = (sprint ? 'run_' : 'step_') + (surface || 'grass');
    play(n, { vol: (sprint ? 0.62 : 0.42) * (surface === 'wood' ? 1 : 0.9), rate: rnd(0.93, 1.07), dry: surface !== 'wood' });
  };

  /* ── двері: {open, front, locked, slam, closeIn} */
  S.door = function (pos, o) {
    if (o === true) o = { slam: true };
    o = o || {};
    if (o.slam) { play('door_slam', { pos, vol: 1.0, rate: rnd(0.95, 1.03), ref: 2.5 }); return; }
    if (o.locked) { const k = (Math.random() * 7) | 0; play('door_locked', { pos, slice: k * 2, vol: 0.8 }); play('door_locked', { pos, slice: k * 2 + 1, vol: 0.75, at: 0.32 }); return; }
    if (o.open) {
      play(o.front ? 'front_open' : 'door_open', { pos, vol: 0.85, rate: rnd(0.97, 1.03) });
      if (S.mood === 'trian' || (!o.front && Math.random() < 0.3)) play('door_creak', { pos, vol: S.mood === 'trian' ? 0.55 : 0.3, at: 0.15, rate: rnd(0.9, 1.05) });
    } else {
      play(o.front ? 'front_close' : 'door_close', { pos, vol: 0.9, at: Math.max(0, (o.closeIn || 0) - 0.04), rate: rnd(0.97, 1.03) });
    }
  };

  /* ── телефон: вібрація по тумбочці + мелодія з динаміка; weird — нижче, плавають ноти, глухіше */
  S.ring = function (pos, weird) {
    const c = A.ensure(); const B = buses();
    let out = B.sfx, lp = null, lfo = null;
    const vib = play('vibrate', { pos, loop: true, vol: 0.75, ref: 0.8 });
    const opts = { pos, loop: true, vol: weird ? 0.55 : 0.5, ref: 1.0, rate: weird ? 0.86 : 1 };
    if (weird) {   // ФНЧ і повільне «пливе» звучання
      lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2300; lp.connect(B.sfx); lp.connect(B.send); out = lp;
      opts.out = out;
    }
    const tone = play('ringtone', opts);
    if (weird && tone) { lfo = c.createOscillator(); lfo.frequency.value = 0.37; const lg = c.createGain(); lg.gain.value = 45; lfo.connect(lg); lg.connect(tone.src.detune); lfo.start(); }
    return { stop() { vib && vib.stop(0.08); tone && tone.stop(0.08); if (lfo) try { lfo.stop(); } catch (e) { } } };
  };
  S.tap = (pos) => play('tap', { pos, vol: 0.5, ref: 0.6 });
  S.phonePick = (pos) => play('phone_pick', { pos, vol: 0.55, ref: 0.6 });
  S.phoneDown = (pos) => play('phone_down', { pos, vol: 0.6, ref: 0.6 });

  /* ── фолі тіла й кімнати */
  S.cloth = (v) => play(Math.random() < 0.5 ? 'cloth_a' : 'cloth_b', { vol: v || 0.35, rate: rnd(0.95, 1.05) });
  S.bed = (kind, v) => play(kind === 'up' ? 'bed_getup' : 'bed_rustle', { vol: v || 0.5 });
  S.tvPower = (pos) => play('tv_power', { pos, vol: 0.6 });
  S.click = (pos) => play('switch', { pos, vol: 0.6 });
  S.gasp = () => play('gasp', { vol: 0.55, dry: true });
  let _pant = null, _heart = null;
  S.panting = function (on, v) {
    if (on) { if (!_pant) _pant = play('panting', { loop: true, vol: v || 0.45, fadeIn: 1.2, dry: true }); else _pant.set(null, v || 0.45); }
    else if (_pant) { _pant.stop(2.5); _pant = null; }
  };
  S.heart = function (on, v) {
    if (on) { if (!_heart) _heart = play('heartbeat', { loop: true, vol: v || 0.5, fadeIn: 1.5, dry: true }); else _heart.set(null, v || 0.5); }
    else if (_heart) { _heart.stop(3); _heart = null; }
  };

  /* ── акценти */
  S.sting = (v) => play('sting_low', { vol: v == null ? 0.7 : v, dry: true });
  S.braam = (v) => play('braam', { vol: v == null ? 0.8 : v, dry: true });
  S.swell = (v) => play('swell', { vol: v == null ? 0.6 : v, dry: true });
  S.flash = (v) => play('flash', { vol: v == null ? 0.9 : v, dry: true });
  // глітч: уламок «зламаних даних» довжиною sec з випадкового місця
  S.glitch = function (sec) {
    const n = Math.random() < 0.6 ? 'glitch_a' : 'glitch_b', d = MAN[n] ? MAN[n].dur : 4;
    const len = Math.min(sec || 0.6, d - 0.1);
    return play(n, { off: rnd(0, Math.max(0, d - len - 0.05)), dur: len, vol: 0.55, dry: true });
  };

  /* ── бита, камера, лампочка в коморі */
  S.batSwing = () => play('bat_swing', { vol: 0.75, rate: rnd(0.92, 1.08), dry: true });
  S.batHit = (pos) => play('bat_hit', { pos, vol: 1.0, ref: 2.2, rate: rnd(0.95, 1.05) });
  S.bodyFall = (pos) => play('body_fall', { pos, vol: 0.95, ref: 2.2 });
  S.crSmash = (pos) => play('cr_smash', { pos, vol: 0.85, ref: 3 });
  S.crShatter = (pos) => play('cr_shatter', { pos, vol: 0.9, ref: 3, rate: rnd(0.9, 1.05) });
  S.crPain = (pos) => play('cr_pain', { pos, vol: 0.9, ref: 2.5, rate: rnd(0.9, 1.1) });
  S.camShutter = () => play('cam_shutter', { vol: 0.85, dry: true });
  S.camWind = () => play('cam_wind', { vol: 0.5, dry: true, rate: rnd(0.95, 1.05) });
  S.camCharge = () => play('cam_charge', { vol: 0.4, dry: true });
  S.crAttack = (pos) => play('cr_attack', { pos, vol: 0.95, ref: 3, rate: rnd(0.92, 1.08) });
  S.hurtHit = () => play('hurt_hit', { vol: 1.0, dry: true, rate: rnd(0.9, 1.05) });
  S.hurtVoice = () => play('hurt_voice', { vol: 0.7, dry: true, rate: rnd(0.95, 1.05) });
  S.tinnitus = (v) => play('tinnitus', { vol: v == null ? 0.35 : v, dry: true });
  S.carAway = (pos) => play('car_away', { pos, vol: 0.9, ref: 6, roll: 0.8 });
  S.bulb = (pos) =>play('bulb_hum', { pos, loop: true, vol: 0.55, ref: 0.6, roll: 1.8, fadeIn: 1.5 });

  /* ── ембієнт: night — цвіркуни надворі (у домі приглушені) + тиша кімнати + далекий пес; trian — дрони, без живої природи */
  S.ambient = function (kind) {
    buses();
    const B = bus, list = [];
    if (kind === 'trian') {
      list.push(play('amb_trian', { loop: true, vol: 0.55, out: B.ext, fadeIn: 3 }));
      list.push(play('amb_trian2', { loop: true, vol: 0.4, out: B.ext, fadeIn: 5, off: 7 }));
      list.push(play('amb_room', { loop: true, vol: 0.6, out: B.inn, fadeIn: 2 }));
    } else if (kind === 'day') {        // ранок: птахи й далека дорога за вікном
      list.push(play('amb_morning', { loop: true, vol: 0.7, out: B.ext, fadeIn: 2.5, off: rnd(0, 40) }));
      list.push(play('amb_room', { loop: true, vol: 0.7, out: B.inn, fadeIn: 2 }));
    } else if (kind === 'evening') {    // вечір у кампусі: цвіркуни, останні птахи (надворі)
      list.push(play('amb_evening', { loop: true, vol: 0.75, out: B.ext, fadeIn: 3, off: rnd(0, 30) }));
    } else {
      list.push(play('amb_night', { loop: true, vol: 0.6, out: B.ext, fadeIn: 2.5, off: rnd(0, 30) }));
      list.push(play('amb_room', { loop: true, vol: 0.8, out: B.inn, fadeIn: 2 }));
    }
    let alive = true, tm = null;
    const dog = () => {   // зрідка десь далеко гавкає пес
      if (!alive) return;
      const a = Math.random() * Math.PI * 2, P = TO.Player.pos;
      list.push(play('amb_dog', { pos: [P[0] + Math.cos(a) * 60, 2, P[2] + Math.sin(a) * 60], ref: 20, roll: 0.6, vol: 0.5, out: B.ext, off: rnd(0, 18), dur: 12 }));
      tm = setTimeout(dog, rnd(40, 90) * 1000);
    };
    if (kind !== 'trian') tm = setTimeout(dog, rnd(15, 30) * 1000);
    S.mood = kind === 'trian' ? 'trian' : 'calm';
    return { stop(fade) { alive = false; clearTimeout(tm); for (const x of list) x && x.stop(fade || 1.5); } };
  };

  /* ── істота: свист-дрон у 3D, дихання й тремтіння поруч; крик, коли зривається бігти */
  S.creature = function () {
    const drone = play('cr_drone', { loop: true, vol: 0, pos: [0, -500, 0], ref: 3, roll: 1.0 });
    let alive = true, pos = [0, -500, 0], vol = 0, tm = null;
    const voc = () => {
      if (!alive) return;
      if (vol > 0.05) play(['cr_breath', 'cr_tremble', 'cr_pain'][(Math.random() * 3) | 0], { pos, vol: vol * 0.9, ref: 2.5, roll: 1.0, rate: rnd(0.85, 1.1) });
      tm = setTimeout(voc, rnd(1.4, 3.6) * 1000);
    };
    tm = setTimeout(voc, 900);
    return {
      set(p, v) { pos = p.slice(); vol = v; drone && drone.set(p, v * 0.7); },
      scream() { play(Math.random() < 0.5 ? 'cr_scream' : 'cr_scream2', { pos, vol: 1.0, ref: 4, roll: 0.9 }); },
      stop() { alive = false; clearTimeout(tm); drone && drone.stop(0.6); },
    };
  };
})();
