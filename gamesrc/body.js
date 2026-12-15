/* ТРЕТЬЯ ОПЦИЯ — тіло гравця від першої особи (як в Outlast): модель game/models/fp/player.glb (MPFB + motion capture
   CMU, tools/bl_player.py), кліпи idle / walk / run / walk_back / crouch_walk / crouch_back / crouch_idle.
   Кисті: 15 фаланг на руку (thumb/index/middle/ring/pinky _01…_03), пози пальців (POSE) і хват під геометрію ручок
   дверей (models/fp/handles.json — tools/bl_handles.py: центр, радіус, вісь важеля, виліт від полотна).
   Камера — в голові персонажа, голова стиснута в точку (зсередини її не видно). */
'use strict';
(function () {
  const TO = window.TO;
  const ASSET = 'models/fp/player.glb';
  const B = TO.Body = { actor: null, rig: null, loading: null, cur: '', eye: null, on: true, hidden: false, t: 0,
    H: null, handles: null, hp: { Left: { want: 'relax', cur: {} }, Right: { want: 'relax', cur: {} } }, eyeUp: 0.04 };

  // клип і швидкість програвання за рухом гравця (м/с ходи кліпів — заміряна відстань за цикл)
  const CLIP_SPEED = { walk: 1.45, run: 3.9, walk_back: 1.1, crouch_walk: 0.75, crouch_back: 0.6 };

  /* ── ПОЗИ ПАЛЬЦІВ: кути згину фаланг [_01, _02, _03] (рад, + — до долоні); у великого _01 — протиставлення
        (до центру долоні). spread — розведення пальців. Кути — як у живої руки на предметі такого розміру. ── */
  const POSE = {
    relax: { thumb: [0.2, 0.15, 0.1], index: [0.18, 0.3, 0.18], middle: [0.24, 0.36, 0.22], ring: [0.3, 0.42, 0.26], pinky: [0.36, 0.48, 0.3], spread: 0.02 },
    open:  { thumb: [-0.25, 0.0, 0.0], index: [0.04, 0.06, 0.04], middle: [0.05, 0.08, 0.05], ring: [0.07, 0.1, 0.06], pinky: [0.09, 0.12, 0.08], spread: 0.14 },
    flat:  { thumb: [-0.12, 0.05, 0.05], index: [0.02, 0.04, 0.02], middle: [0.02, 0.04, 0.02], ring: [0.03, 0.05, 0.03], pinky: [0.04, 0.06, 0.04], spread: 0.08 },
    // кругла ручка ⌀9 см: пальці обхоплюють обідок, великий — знизу
    knob:  { thumb: [0.62, 0.32, 0.28], index: [0.55, 0.95, 0.55], middle: [0.6, 1.0, 0.6], ring: [0.66, 1.02, 0.6], pinky: [0.72, 1.05, 0.6], spread: 0.05 },
    // стрижень ⌀3.7 см (важіль, скоба): повний обхват
    lever: { thumb: [0.85, 0.45, 0.4], index: [1.1, 1.45, 0.85], middle: [1.15, 1.5, 0.9], ring: [1.2, 1.52, 0.9], pinky: [1.25, 1.55, 0.9], spread: 0.0 },
    // предмет у долоні (бита, камера, ~5 см)
    grab:  { thumb: [0.75, 0.4, 0.32], index: [0.85, 1.15, 0.65], middle: [0.9, 1.2, 0.7], ring: [0.95, 1.25, 0.7], pinky: [1.0, 1.3, 0.7], spread: 0.03 },
    // щіпка (аркуш, ключ): подушечки великого й вказівного разом, решта підібрані
    pinch: { thumb: [0.85, 0.35, 0.3], index: [0.7, 0.75, 0.35], middle: [0.75, 0.85, 0.45], ring: [0.95, 1.2, 0.7], pinky: [1.05, 1.3, 0.7], spread: 0.0 },
    // натиснути кнопку: вказівний прямий
    point: { thumb: [0.6, 0.45, 0.3], index: [0.06, 0.06, 0.03], middle: [1.3, 1.5, 0.9], ring: [1.4, 1.6, 0.9], pinky: [1.5, 1.6, 0.9], spread: 0.0 },
    // гачок (ручка шухляди, шафки): пальці зігнуті в середніх суглобах
    hook:  { thumb: [0.15, 0.1, 0.1], index: [0.45, 1.35, 0.9], middle: [0.5, 1.4, 0.9], ring: [0.55, 1.45, 0.9], pinky: [0.6, 1.5, 0.9], spread: 0.0 },
    fist:  { thumb: [0.95, 0.6, 0.5], index: [1.45, 1.65, 1.0], middle: [1.5, 1.7, 1.0], ring: [1.55, 1.7, 1.0], pinky: [1.6, 1.7, 1.0], spread: 0.0 },
  };
  B.POSE = POSE;
  const FING = ['thumb', 'index', 'middle', 'ring', 'pinky'];

  B.ensure = async function () {
    if (B.actor && actors.includes(B.actor)) return B.actor;
    if (B.loading) return B.loading;
    B.loading = (async () => {
      try {
        if (!B.handles) fetch('/game/models/fp/handles.json').then(r => r.ok ? r.json() : null).then(j => { B.handles = j; }).catch(() => { });
        const a = await importModelFromAsset(ASSET, { silent: true, name: 'Тело игрока' });
        if (!a) return null;
        a.movable = true; a.capsule = false; a.lodOverride = 0;
        actors.push(a); markBatchesDirty();
        const rig = window.HAnim && await HAnim.attach(a, ASSET);
        if (!rig) { devlog('warn', 'тіло гравця: без скелета'); return a; }
        B.H = null;
        rig.onPose = (r, dt) => {
          // голова й верх шиї — в точку: камера стоїть там, зсередини їх не видно
          for (const n of ['Head', 'Neck1']) { const h = r._byName.get(n); if (h) { h.scale[0] = h.scale[1] = h.scale[2] = 0.001; } }
          if (!B.H) B.H = { Left: handSetup(r, 'Left'), Right: handSetup(r, 'Right') };
          r._globals(); B.headRaw = headLocal(r);          // голова кліпу до нахилу корпусу й IK
          placeBody();
          bendApply(r);
          // нахил у попереку несе голову вперед — тіло відступає назад рівно настільки: голова лишається під камерою,
          // і груди/комір не опиняються під нею (плечі при цьому все одно йдуть униз — рука дістає нижче)
          if (B.reach && B.reach.bend && B.headRaw && B.actor && !(B._pl && B._pl.dbg)) {
            r._globals(); const hb = headLocal(r), a = B.actor, s = B.s || 1;
            if (hb) {
              const yw = 2 * Math.atan2(a.rot[1], a.rot[3]), fx = -Math.sin(yw), fz = -Math.cos(yw), rx = Math.cos(yw), rz = -Math.sin(yw);
              const df = (hb[2] - B.headRaw[2]) * s, dr = (hb[0] - B.headRaw[0]) * s;
              a.pos = [a.pos[0] - fx * df - rx * dr, a.pos[1], a.pos[2] - fz * df - rz * dr];
            }
          }
          ikApply(r);
          holdsApply(r);
          // кат-сцена (телефон у руці): тіло стоїть під камерою сюжету — ноги в точку, щоб не стирчали з ліжка
          if (B.cineView) for (const n of ['LeftUpLeg', 'RightUpLeg']) { const h = r._byName.get(n); if (h) { h.scale[0] = h.scale[1] = h.scale[2] = 0.001; } }
          fingersApply(dt || 0.016);
        };
        rig.play('idle', { fade: 0 });
        B.actor = a; B.rig = rig; B.cur = 'idle';
        devlog('ok', 'тіло гравця готове');
        return a;
      } catch (e) { devlog('warn', 'тіло гравця: ' + ((e && e.message) || e)); return null; }
      finally { B.loading = null; }
    })();
    return B.loading;
  };
  B.drop = function () { B.holds.Left = B.holds.Right = null; B.actor = null; B.rig = null; B.cur = ''; B.reach = null; B.H = null; B.hlx = null; B.headRaw = null; B.s = null; B._pl = null; };

  /* ── вектори й кватерніони ── */
  const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
  B.v3 = v3;
  function qFromMat(m) {    // обертання з колонок 4×4 (column-major), з нормалізацією масштабу
    const sx = Math.hypot(m[0], m[1], m[2]) || 1, sy = Math.hypot(m[4], m[5], m[6]) || 1, sz = Math.hypot(m[8], m[9], m[10]) || 1;
    const a = m[0] / sx, b = m[1] / sx, c = m[2] / sx, d = m[4] / sy, e = m[5] / sy, f = m[6] / sy, g = m[8] / sz, h = m[9] / sz, i = m[10] / sz;
    const tr = a + e + i; let q;
    if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; q = [(f - h) / S, (g - c) / S, (b - d) / S, 0.25 * S]; }
    else if (a > e && a > i) { const S = Math.sqrt(1 + a - e - i) * 2; q = [0.25 * S, (d + b) / S, (g + c) / S, (f - h) / S]; }
    else if (e > i) { const S = Math.sqrt(1 + e - a - i) * 2; q = [(d + b) / S, 0.25 * S, (h + f) / S, (g - c) / S]; }
    else { const S = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / S, (h + f) / S, 0.25 * S, (b - d) / S]; }
    const l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(v => v / l);
  }
  const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
  function qBetween(u, v) {   // найкоротший поворот u → v
    u = v3.norm(u); v = v3.norm(v);
    const d = v3.dot(u, v);
    if (d < -0.9999) { const ax = v3.norm(Math.abs(u[0]) < 0.9 ? v3.cross(u, [1, 0, 0]) : v3.cross(u, [0, 1, 0])); return [ax[0], ax[1], ax[2], 0]; }
    const c = v3.cross(u, v), q = [c[0], c[1], c[2], 1 + d], l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(x => x / l);
  }
  function qRot(q, v) { const p = Q.mul(Q.mul(q, [v[0], v[1], v[2], 0]), qConj(q)); return [p[0], p[1], p[2]]; }
  function qSlerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(x => -x); d = -d; }
    const q = a.map((x, i) => x + (b[i] - x) * t), l = Math.hypot(q[0], q[1], q[2], q[3]); return q.map(x => x / l);
  }
  // поворот, що переводить пару (a1 — напрям, b1 — другий напрям) у (a2, b2)
  function qFromBasis(a1, b1, a2, b2) {
    const ortho = (a, b) => { a = v3.norm(a); b = v3.norm(v3.sub(b, v3.mul(a, v3.dot(a, b)))); return [a, b, v3.cross(a, b)]; };
    const L = ortho(a1, b1), T = ortho(a2, b2), m = new Array(16).fill(0); m[15] = 1;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { let s = 0; for (let k = 0; k < 3; k++) s += T[k][i] * L[k][j]; m[j * 4 + i] = s; }
    return qFromMat(m);
  }
  // обертання світового вектора навколо осі (Родрігес)
  function rotAxis(v, ax, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), k = v3.norm(ax), kv = v3.cross(k, v), kd = v3.dot(k, v);
    return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
  }
  const posOf = (m) => [m[12], m[13], m[14]];
  function headLocal(rig) {   // голова відносно кореня моделі: [праворуч, вгору, вперед]
    const n = rig._byName.get('Head'); const m = n && rig._gmap.get(n.id);
    return m ? [m[12], m[13], -m[14]] : null;
  }

  /* ── КИСТЬ: осі згину кожної фаланги з геометрії скелета (без припущень про рол кісток) ──
     напрям кисті — зап'ястя → п'ястковий суглоб середнього; поперек — вказівний → мізинець; долоня — їх добуток
     (для правої руки dir × lat, для лівої lat × dir). Згин фаланги — навколо осі d × долоня (поворот веде палець до
     долоні); великий — до точки над центром долоні (протиставлення). Осі переводяться в локальні осі кожної кістки. */
  function handSetup(r, side) {
    const s = side === 'Left' ? 'l' : 'r', G = r._globals();
    const node = (n) => r._byName.get(n), gm = (n) => { const nd = node(n); return nd ? G.get(nd.id) : null; };
    const pos = (n) => { const m = gm(n); return m ? posOf(m) : null; };
    const W = pos(side + 'Hand'), I1 = pos('index_01_' + s), M1 = pos('middle_01_' + s), R1 = pos('ring_01_' + s), K1 = pos('pinky_01_' + s);
    if (!W || !I1 || !M1 || !R1 || !K1) { devlog('warn', 'тіло: немає кісток пальців ' + side); return null; }
    const dir = v3.norm(v3.sub(M1, W));
    let lat = v3.sub(K1, I1); lat = v3.norm(v3.sub(lat, v3.mul(dir, v3.dot(lat, dir))));
    const palm = v3.norm(side === 'Right' ? v3.cross(dir, lat) : v3.cross(lat, dir));
    const qh = qFromMat(gm(side + 'Hand')), toL = (v) => qRot(qConj(qh), v);
    const mcp = v3.mul(v3.add(v3.add(I1, M1), v3.add(R1, K1)), 0.25);
    const H = { dirL: toL(dir), palmL: toL(palm), latL: toL(lat), Lp: v3.len(v3.sub(mcp, W)), j: [] };
    // довжина пальця (середній): для щіпки й кнопки
    const M3 = pos('middle_03_' + s), M2 = pos('middle_02_' + s);
    H.Lf = M2 && M3 ? v3.len(v3.sub(M2, M1)) + v3.len(v3.sub(M3, M2)) * 1.9 : 0.09;
    for (const f of FING) for (let i = 1; i <= 3; i++) {
      const n = `${f}_0${i}_${s}`, nd = node(n); if (!nd) continue;
      const p = pos(n), nx = i < 3 ? pos(`${f}_0${i + 1}_${s}`) : null, pv = i > 1 ? pos(`${f}_0${i - 1}_${s}`) : W;
      const d = v3.norm(nx ? v3.sub(nx, p) : v3.sub(p, pv));
      let a;
      if (f === 'thumb') a = v3.cross(d, v3.norm(v3.sub(v3.add(mcp, v3.mul(palm, 0.035)), p)));
      else a = v3.cross(d, palm);
      const qb = qFromMat(gm(n));
      const rec = { nd, f, i, a: v3.norm(qRot(qConj(qb), v3.norm(a))) };
      // ланцюг пальця в просторі кисті (для дотику до предмета): суглоби, кінчик, осі згину
      const ch = H.ch || (H.ch = {}), c = ch[f] || (ch[f] = { p: [], a: [] });
      c.p[i - 1] = toL(v3.sub(p, W)); c.a[i - 1] = v3.norm(toL(v3.norm(a)));
      if (i === 3) c.p[3] = toL(v3.sub(v3.add(p, v3.mul(d, v3.len(v3.sub(p, pv)) * 0.85)), W));
      if (i === 1 && (f === 'index' || f === 'ring' || f === 'pinky')) {
        const away = f === 'index' ? v3.mul(lat, -1) : lat;
        rec.sp = v3.norm(qRot(qConj(qb), v3.norm(v3.cross(d, away)))); rec.spk = f === 'index' ? 0.7 : f === 'ring' ? 0.6 : 1.3;
      }
      H.j.push(rec);
    }
    const T1 = pos('thumb_01_' + s);
    devlog('ok', `кисть ${side}: ${H.j.length} фаланг, долоня·великий ${T1 ? v3.dot(v3.sub(T1, W), palm).toFixed(3) : '?'}`);
    return H;
  }
  function rotLocal(nd, ax, ang) {
    if (!ang) return;
    const q = Q.mul(nd.rot, Q.axisAngle(ax, ang)); nd.rot[0] = q[0]; nd.rot[1] = q[1]; nd.rot[2] = q[2]; nd.rot[3] = q[3];
  }
  /* ── ДОТИК: кожен палець згинається за формою пози (base), доки будь-яка його фаланга не торкнеться поверхні
        предмета (циліндр: стрижень важеля / скоби, обідок кноба) або площини полотна. Простір кисті, без анімації —
        прямою кінематикою від суглобів спокою (осі згину — ті самі, що й у fingersApply). ── */
  /* точки фаланг (по 2 на фалангу) при кутах ang. Повертає [дотик до полотна, дотик до ручки] для кожної точки;
     з ok (маска старту) — true, щойно точка торкнулась того, чого на старті не торкалась (полотно й ручка — окремо:
     кінчик, що на старті «в полотні», все одно відчуває стрижень) */
  function fingerHits(ch, ang, obj, fr, ok) {
    const P = ch.p.map(x => x.slice()), hits = [];
    for (let i = 2; i >= 0; i--) for (let j = i + 1; j < 4; j++) P[j] = v3.add(P[i], rotAxis(v3.sub(P[j], P[i]), ch.a[i], ang[i]));
    let n = 0;
    for (let j = 1; j < 4; j++) for (const t of [0.5, 1]) {
      const q = v3.add(P[j - 1], v3.mul(v3.sub(P[j], P[j - 1]), t)), k = n++;
      const hp = !!(obj.pl && v3.dot(v3.sub(q, obj.pl.p), obj.pl.n) > -fr);       // у полотно
      let hc = false;
      for (const cy of obj.cyl || []) {                                            // у тіло ручки (циліндри)
        const v = v3.sub(q, cy.c), ax = v3.dot(v, cy.ax);
        if (Math.abs(ax) <= cy.half && v3.len(v3.sub(v, v3.mul(cy.ax, ax))) < cy.r + fr) { hc = true; break; }
      }
      // у корпус предмета (коробка: телефон, фотоапарат)
      if (!hc && obj.box) { const bx = obj.box, v = v3.sub(q, bx.c); hc = bx.ax.every((A, i) => Math.abs(v3.dot(v, A)) < bx.h[i] + fr); }
      hits.push([hp, hc]);
      if (ok && ((hp && !ok[k][0]) || (hc && !ok[k][1]))) return true;
    }
    return ok ? false : hits;
  }
  function solveGrip(H, obj, base) {
    const B0 = POSE[base] || POSE.grab, out = { spread: B0.spread }, fr = 0.0085 / (B.s || 1);
    for (const f of FING) {
      const ch = H.ch && H.ch[f];
      if (!ch || ch.p.length < 4) { out[f] = B0[f]; continue; }
      /* стискання як у живої руки: усі суглоби пальця згинаються разом (у пропорціях пози base), і кожен
         зупиняється, щойно його крок завів би фалангу в ручку чи полотно; решта згинається далі (палець обгортає
         предмет). Точки, що вже торкались на старті, — не рахуються. */
      const ang = [0, 0, 0], MAX = f === 'thumb' ? [1.0, 0.9, 0.9] : [1.45, 1.75, 1.15];
      const ok = fingerHits(ch, ang, obj, fr), mx = Math.max(...B0[f]) || 1, rate = B0[f].map(v => v / mx);
      for (let it = 0; it < 80; it++) {
        let moved = false;
        for (let i = 2; i >= 0; i--) {
          if (ang[i] >= MAX[i]) continue;
          ang[i] += 0.035 * rate[i];
          if (fingerHits(ch, ang, obj, fr, ok)) ang[i] -= 0.035 * rate[i]; else moved = true;
        }
        if (!moved) break;
      }
      out[f] = ang;
    }
    return out;
  }
  B.solveGrip = solveGrip;
  // пальці плавно (≈0.1 с) переходять у бажану позу — видно, як рука розкривається й стискається
  function fingersApply(dt) {
    if (!B.H) return;
    for (const side of ['Left', 'Right']) {
      const H = B.H[side]; if (!H) continue;
      const st = B.hp[side], wn = B.debugPose && side === 'Right' ? B.debugPose : st.want;
      const tgt = (typeof wn === 'object' ? wn : POSE[wn]) || POSE.relax;
      const k = 1 - Math.exp(-dt * (st.rate || 22));
      for (const rec of H.j) {
        const key = rec.f + rec.i, want = tgt[rec.f][rec.i - 1];
        let c = st.cur[key]; c = c == null ? want : c + (want - c) * k; st.cur[key] = c;
        rotLocal(rec.nd, rec.a, c);
        if (rec.sp) { const ks = 's' + rec.f, ws = tgt.spread * rec.spk; let cs = st.cur[ks]; cs = cs == null ? ws : cs + (ws - cs) * k; st.cur[ks] = cs; rotLocal(rec.nd, rec.sp, cs); }
      }
    }
  }

  /* ── IK РУКИ: плече → лікоть → зап'ястя. Якщо в reach є grip — кисть повертається під предмет (долоня й пальці
        за заданими напрямами), а зап'ястя ставиться так, щоб предмет опинився в хваті (along — уздовж кисті від
        зап'ястя, depth — у бік долоні). ── */
  function ikWeight(R) {
    const t = R.t;
    if (t < R.tIn) { const x = t / R.tIn; return x * x * (3 - 2 * x); }
    if (t < R.tIn + R.tHold) return 1;
    const x = Math.min(1, (t - R.tIn - R.tHold) / R.tOut); return 1 - x * x * (3 - 2 * x);
  }
  /* нахил корпусу в попереку, коли предмет низько / далеко (R.bend, рад): поворот навколо осі «праворуч» моделі,
     розподілений по LowerBack / Spine / Spine1 — плечі йдуть уперед і вниз, як у живої людини */
  // тіло під камерою: голова кліпу (вперед — точно, поперек — згладжено, щоб крок не трусив) на B.back позаду ока
  function placeBody() {
    const L = B._pl, a = B.actor, raw = B.headRaw; if (!L || !a || !raw) return;
    B.hlx = B.hlx == null ? raw[0] : TO.damp(B.hlx, raw[0], 4, L.dt);
    if (L.dbg) { a.pos = L.dbg; return; }
    const hx = (B.hlx * L.r[0] + raw[2] * L.f[0]) * L.s, hz = (B.hlx * L.r[2] + raw[2] * L.f[2]) * L.s;
    a.pos = [L.eyeC[0] - hx - L.f[0] * L.back + L.pu[0], L.y, L.eyeC[2] - hz - L.f[2] * L.back + L.pu[1]];
  }
  function bendApply(r) {
    const R = B.reach; if (!R || !R.bend) return;
    const ang = -R.bend; if (Math.abs(ang) < 1e-3) return;
    for (const [n, k] of [['LowerBack', 0.4], ['Spine', 0.3], ['Spine1', 0.3]]) {
      const nd = r._byName.get(n); if (!nd || !nd.parent && !n) continue;
      const G = r._globals(), par = findParent(r, nd), gp = par && G.get(par.id);
      const qp = gp ? qFromMat(gp) : [0, 0, 0, 1];
      const ax = qRot(qConj(qp), [1, 0, 0]);
      const q = Q.mul(Q.axisAngle(ax, ang * k), nd.rot); nd.rot[0] = q[0]; nd.rot[1] = q[1]; nd.rot[2] = q[2]; nd.rot[3] = q[3];
    }
  }
  function findParent(r, nd) {
    if (!r._parents) {
      r._parents = new Map();
      const walk = (list, p) => { for (const x of list) { r._parents.set(x.id, p); if (x.children) walk(x.children, x); } };
      walk(r.model.nodes, null);
    }
    return r._parents.get(nd.id) || null;
  }
  // світ ↔ простір моделі: поворот актора навколо Y і масштаб (персонаж зменшено під зріст капсули, B.s)
  function modelXf() {
    const a = B.actor, s = B.s || 1, yaw = 2 * Math.atan2(a.rot[1], a.rot[3]), cy = Math.cos(-yaw), sy = Math.sin(-yaw);
    return { a, s, yaw, toM: (v) => [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy], toW: (v) => [v[0] * cy - v[2] * sy, v[1], v[0] * sy + v[2] * cy],
      qy: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)] };
  }
  // хват g (світ) → ціль кисті в просторі моделі: T — зап'ястя, qHand — поворот кисті
  function gripTarget(X, H, g) {
    const qHand = qFromBasis(H.dirL, H.palmL, X.toM(g.D), X.toM(g.P));
    const off = v3.mul(v3.add(v3.add(v3.mul(H.dirL, g.along), v3.mul(H.palmL, g.depth)), v3.mul(H.latL, g.lat || 0)), 1 / X.s);
    return { qHand, T: v3.sub(v3.mul(X.toM(v3.sub(g.c, X.a.pos)), 1 / X.s), qRot(qHand, off)) };
  }
  // один раз на хват: пальці закриваються по геометрії предмета (у просторі кисті)
  function gripSolve(X, H, g, T, qHand, base) {
    const iq = qConj(qHand), hl = (P) => qRot(iq, v3.sub(v3.mul(X.toM(v3.sub(P, X.a.pos)), 1 / X.s), T)), hd = (d) => v3.norm(qRot(iq, X.toM(d)));
    const o = g.obj, obj = { cyl: (o.cyl || []).map(cy => ({ c: hl(cy.c), ax: hd(cy.ax), r: cy.r / X.s, half: cy.half / X.s })) };
    if (o.face) obj.pl = { p: hl(o.face), n: hd(o.nIn) };
    if (o.box) obj.box = { c: hl(o.box.c), ax: o.box.ax.map(hd), h: o.box.h.map(v => v / X.s) };
    const pose = solveGrip(H, obj, base);
    B._lastSolve = { ch: H.ch, obj, s: X.s, kind: g.kind, pose, dirL: H.dirL, palmL: H.palmL, latL: H.latL };   // для перевірки поза грою
    return pose;
  }
  function ikApply(r) {
    const R = B.reach; if (!R || !B.actor) return;
    const w = ikWeight(R); if (w <= 0.001) return;
    const H = B.H && B.H[R.side], X = modelXf();
    let T, qHand = null;
    const g = R.grip && H ? R.grip({ Lp: H.Lp * X.s, Lf: H.Lf * X.s }) : null;
    if (g) {
      ({ T, qHand } = gripTarget(X, H, g));
      R.last = g;
      if (g.obj && !R.solved) { R.pose = gripSolve(X, H, g, T, qHand, typeof R.pose === 'string' ? R.pose : 'grab'); R.solved = true; }
    } else {
      const at = typeof R.at === 'function' ? R.at() : R.at;
      T = v3.mul(X.toM(v3.sub(at, X.a.pos)), 1 / X.s);
    }
    armIK(r, R.side, T, qHand, w, R);
  }
  /* ── ПРЕДМЕТИ В РУКАХ (бита, фотоапарат, телефон): кисть щокадру йде IK до точки хвату предмета (хват — у
        локальних осях моделі предмета), пальці стискаються по його формі (циліндр ручки / коробка корпусу). Потім
        предмет доводиться до ФАКТИЧНОЇ кисті (рука коротка або IK не дотягнулась) — він ніколи не висить у повітрі.
        Дві руки: перша (права) веде предмет, друга береться за вже доведений. ── */
  const HOLD_SIDES = ['Right', 'Left'];
  function itemGrip(it, sp, H) {
    const q = it.rot, sc = Array.isArray(it.scale) ? it.scale : [1, 1, 1];
    const P = (p) => v3.add(it.pos, qRot(q, [p[0] * sc[0], p[1] * sc[1], p[2] * sc[2]])), Dd = (d) => v3.norm(qRot(q, d));
    const obj = {};
    if (sp.cyl) obj.cyl = sp.cyl.map(c => ({ c: P(c.c), ax: Dd(c.ax), r: c.r, half: c.half }));
    if (sp.box) obj.box = { c: P(sp.box.c), ax: [Dd([1, 0, 0]), Dd([0, 1, 0]), Dd([0, 0, 1])], h: sp.box.h };
    const L = { Lp: H.Lp * (B.s || 1), Lf: H.Lf * (B.s || 1) };
    return { c: P(sp.c), D: Dd(sp.D), P: Dd(sp.P), along: typeof sp.along === 'function' ? sp.along(L) : sp.along,
      depth: sp.depth, lat: sp.lat || 0, obj: (obj.cyl || obj.box) ? obj : null, kind: 'item' };
  }
  function holdsApply(r) {
    if (!B.actor || !B.H) return;
    let X = null;
    for (const side of HOLD_SIDES) {
      const R = B.holds[side]; if (!R || R.w <= 0.001) continue;
      if (B.reach && B.reach.side === side && ikWeight(B.reach) > 0.001) continue;    // рука зайнята дверима / предметом
      const H = B.H[side]; if (!H) continue;
      X = X || modelXf();
      let T, qHand;
      if (R.item && R.on) {
        const g = itemGrip(R.item, R.spec, H);
        ({ T, qHand } = gripTarget(X, H, g));
        if (g.obj && !R.pose) {
          R.pose = gripSolve(X, H, g, T, qHand, R.spec.pose || 'grab');
          if (R.spec.thumb) R.pose.thumb = R.spec.thumb.slice();      // великий — задана поза (телефон: уздовж краю, не на екрані)
        }
        R.Tm = T; R.qm = qHand;
      } else if (R.Tm) { T = R.Tm; qHand = R.qm; }                       // відпущено: рука відходить від останнього хвату
      else continue;
      armIK(r, side, T, qHand, R.w, R);
      if (!R.on || !R.item || R.spec.snap === false) continue;
      // предмет — у фактичну кисть: поправка C = (кисть зараз) · (ціль кисті)⁻¹ — з простору моделі у світ
      const k = R.w * (R.spec.snap === 'near' ? TO.clamp(1 - ((R.err || 0) - 0.02) / 0.08, 0, 1) : 1);
      if (k <= 0.001) continue;
      const gW = r._globals().get(r._byName.get(side + 'Hand').id); if (!gW) continue;
      const Wa = posOf(gW), qa = qFromMat(gW), qc = Q.mul(qa, qConj(qHand));
      if (B.debugHold) { const Hh = B.H[side], w3 = (q, v) => X.toW(qRot(q, v)).map(x => +x.toFixed(2)); R.dbgH = { palm: w3(qa, Hh.palmL), dir: w3(qa, Hh.dirL), palmT: w3(qHand, Hh.palmL), dirT: w3(qHand, Hh.dirL), dW: v3.len(v3.sub(Wa, T)) * X.s }; }
      const it = R.item, pm = v3.mul(X.toM(v3.sub(it.pos, X.a.pos)), 1 / X.s);
      const pm2 = v3.add(Wa, qRot(qc, v3.sub(pm, T)));
      const pw = v3.add(X.a.pos, X.toW(v3.mul(pm2, X.s)));
      const qcw = Q.mul(Q.mul(X.qy, qc), qConj(X.qy));
      it.pos = it.pos.map((v, i) => v + (pw[i] - v) * k);
      it.rot = qSlerp(it.rot, Q.mul(qcw, it.rot), k);
      markTransformDirty(it);
    }
  }
  /* утримувати предмет рукою: B.holdSet('Right', actor, spec) — щокадру або один раз; null — відпустити.
     spec (локальні осі моделі предмета): c — точка дотику долоні, D — куди пальці, P — куди долоня, along/depth —
     зап'ястя від точки, cyl/box — форма для пальців, pose — база стискання, snap: true | 'near' | false,
     cine — тіло видно й у кат-сцені (телефон) */
  B.holds = { Left: null, Right: null };
  B.holdSet = function (side, item, spec) {
    const R = B.holds[side];
    if (!item) { if (R) R.on = false; return; }
    if (R && R.item === item && R.spec === spec) { R.on = true; return; }
    B.holds[side] = { item, spec, on: true, w: R && R.on ? R.w : 0, pose: null };
  };
  B.holdClear = function () { B.holds.Left = B.holds.Right = null; };
  // відпустити, лише якщо ця рука тримає саме item (кожен предмет керує своїм хватом, не чіпаючи чужих)
  B.holdDrop = function (side, item) { const R = B.holds[side]; if (R && R.item === item) R.on = false; };
  const nv = (v) => v3.norm(v);
  B.GRIPS = {
    /* бита (models/ph/baseball_bat): вісь +y від ручки до бочки, торець ручки — y −0.254; у руках локальна x — ліворуч,
       z — від гравця. Права рука ззаду ручки: долоня вперед, вказівний до бочки, пальці обгортають ручку ⌀3 см */
    batR: { c: [0, -0.15, 0], P: nv([0.4, 0, 0.9]), D: nv([-0.9, 0, 0.4]), along: (L) => L.Lp - 0.006, depth: 0.035,
      cyl: [{ c: [0, -0.15, 0], ax: [0, 1, 0], r: 0.015, half: 0.07 }], pose: 'lever', snap: true, tIn: 0.15 },
    /* фотоапарат (models/ph/Camera_01): x — ліворуч, y — вгору, z — об'єктив; корпус 15 × 8 × 9 см.
       Права — на правому боці корпусу, пальці обхоплюють перед; ліва — знизу, долоня вгору */
    camR: { c: [-0.074, 0.04, -0.004], P: [1, 0, 0], D: [0, 0, 1], along: (L) => L.Lp * 0.5, depth: 0.022,
      box: { c: [0, 0.0395, 0.0255], h: [0.074, 0.0385, 0.0445] }, pose: 'grab', snap: true, tIn: 0.15 },
    camL: { c: [0.025, 0.001, 0.0], P: [0, 1, 0], D: [0, 0, 1], along: (L) => L.Lp * 0.5, depth: 0.022,
      box: { c: [0, 0.0395, 0.0255], h: [0.074, 0.0385, 0.0445] }, pose: 'grab', snap: false, tIn: 0.15 },
    /* телефон (models/int/phone.glb): x — ширина ±3.8 см, y — товщина (скло +y), z — довжина ±7.9 см (у руці +z — вниз).
       Долоня на задній кришці, пальці навскіс угору-ліворуч через спинку на лівий край, великий — на правому */
    phoneR: { c: [0.02, 0, 0.03], P: [0, 1, 0], D: nv([-0.55, 0, -0.85]), along: (L) => L.Lp * 0.5, depth: 0.021,
      box: { c: [0, 0.005, 0], h: [0.038, 0.005, 0.079] }, pose: 'grab', thumb: [0.3, 0.12, 0.08], snap: 'near', cine: true, tIn: 0.25 },
  };
  function armIK(r, side, T, qHand, w, R) {
    const sideL = side === 'Left', s = B.s || 1, yaw = 2 * Math.atan2(B.actor.rot[1], B.actor.rot[3]);
    const nS = r._byName.get(side + 'Arm'), nE = r._byName.get(side + 'ForeArm'), nW = r._byName.get(side + 'Hand');
    if (!nS || !nE || !nW) return;
    const G = r._globals();
    let gS = G.get(nS.id), gE = G.get(nE.id), gW = G.get(nW.id), gP = G.get((r._byName.get(side + 'Shoulder') || {}).id);
    if (!gS || !gE || !gW || !gP) return;
    let S = posOf(gS), E = posOf(gE), Wp = posOf(gW);
    let la = v3.len(v3.sub(E, S)), lb = v3.len(v3.sub(Wp, E));
    /* рука MPFB коротка (0.50 м від плеча до зап'ястя): якщо ручка трохи далі — плече й передпліччя подовжуються
       до 10% (зсув суглобів ліктя й зап'ястя вздовж кісток; шкіра розтягується непомітно) — кисть лягає на ручку
       з того місця, куди пускає колізія */
    {
      const need = v3.len(v3.sub(T, S)) / ((la + lb) * 0.985), k = TO.clamp(need, 1, 1.1);
      if (k > 1.0005) {
        const kk = 1 + (k - 1) * w;
        for (const nd of [nE, nW]) { nd.pos[0] *= kk; nd.pos[1] *= kk; nd.pos[2] *= kk; }
        const G3 = r._globals(); gS = G3.get(nS.id); gE = G3.get(nE.id); gW = G3.get(nW.id); gP = G3.get((r._byName.get(side + 'Shoulder') || {}).id);
        S = posOf(gS); E = posOf(gE); Wp = posOf(gW); la = v3.len(v3.sub(E, S)); lb = v3.len(v3.sub(Wp, E));
      }
    }
    const maxD = (la + lb) * 0.985;
    /* плече (ключиця) тягнеться за рукою: до 20° у бік цілі, коли рука майже випрямлена — як у живої людини, що
       дотягується, не рухаючи головою */
    const nC = r._byName.get(side + 'Shoulder'), parC = nC && findParent(r, nC), gPar = parC && G.get(parC.id);
    if (nC && gPar) {
      const C = posOf(gP), u = v3.sub(S, C), need = TO.clamp((v3.len(v3.sub(T, S)) - maxD * 0.8) / (maxD * 0.2), 0, 1);
      if (need > 0) {
        const full = qBetween(u, v3.sub(T, C)), ang = 2 * Math.acos(TO.clamp(full[3], -1, 1));
        const lim = Math.min(ang, 0.35 * need * w), q = ang > 1e-4 ? qSlerp([0, 0, 0, 1], full, lim / ang) : [0, 0, 0, 1];
        const loc = Q.mul(Q.mul(qConj(qFromMat(gPar)), q), qFromMat(gP));
        for (let k = 0; k < 4; k++) nC.rot[k] = loc[k];
        const G2 = r._globals(); gS = G2.get(nS.id); gE = G2.get(nE.id); gW = G2.get(nW.id); gP = G2.get(nC.id);
        S = posOf(gS); E = posOf(gE); Wp = posOf(gW);
      }
    }
    let toT = v3.sub(T, S), dist = v3.len(toT);
    // не дістає — гнеться поперек / короткий крок (tick: B.reach.E); напрям — у світі, по горизонталі
    R.excess = (dist - maxD * 0.94) * s;           // у метрах світу
    R.err = Math.max(0, dist - maxD) * s;          // скільки зап'ястю бракує до цілі (0 — кисть на ручці)
    R.dbg = { dist: +dist.toFixed(3), maxD: +maxD.toFixed(3), la: +la.toFixed(3), lb: +lb.toFixed(3), S: S.map(v => +v.toFixed(3)), T: T.map(v => +v.toFixed(3)) };
    { const c = Math.cos(yaw), s = Math.sin(yaw), dx = toT[0] * c + toT[2] * s, dz = -toT[0] * s + toT[2] * c, l = Math.hypot(dx, dz) || 1; R.dirW = [dx / l, dz / l]; }
    if (dist > maxD) { toT = v3.mul(v3.norm(toT), maxD); T = v3.add(S, toT); dist = maxD; }
    // площина згину: лікоть униз і назовні від тіла (модель дивиться в −Z: права рука — +X)
    const pole = v3.norm([sideL ? -0.6 : 0.6, -1.0, 0.25]);
    const dirT = v3.norm(toT);
    const cosA = TO.clamp((la * la + dist * dist - lb * lb) / (2 * la * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const bend = v3.norm(v3.sub(pole, v3.mul(dirT, v3.dot(pole, dirT))));
    const E2 = v3.add(S, v3.add(v3.mul(dirT, la * cosA), v3.mul(bend, la * sinA)));
    const qP = qFromMat(gP), qSg = qFromMat(gS), qEg = qFromMat(gE), qWg = qFromMat(gW);
    const d1 = qBetween(v3.sub(E, S), v3.sub(E2, S));
    const qS2 = Q.mul(d1, qSg);
    const qE1 = Q.mul(d1, qEg), Wr = v3.add(E2, qRot(d1, v3.sub(Wp, E)));
    const d2 = qBetween(v3.sub(Wr, E2), v3.sub(T, E2));
    const qE2 = Q.mul(d2, qE1);
    const locS = Q.mul(qConj(qP), qS2), locE = Q.mul(qConj(qS2), qE2);
    const sl = qSlerp(nS.rot, locS, w), el = qSlerp(nE.rot, locE, w);
    for (let k = 0; k < 4; k++) { nS.rot[k] = sl[k]; nE.rot[k] = el[k]; }
    if (qHand) {
      // фактичний глобальний поворот передпліччя (після змішування) → локальний поворот кисті
      const qEact = Q.mul(Q.mul(qP, sl), el);
      const hg = qSlerp(qWg, qHand, w), hl = Q.mul(qConj(qEact), hg);
      for (let k = 0; k < 4; k++) nW.rot[k] = hl[k];
    }
  }
  /* рука до точки світу або під хват: o.grip(H) → { c, D, P, along, depth, lat } (світ: c — центр предмета,
     D — куди дивляться пальці, P — куди дивиться долоня); o.pose — поза пальців у хваті, o.pre — під час підходу */
  B.reachTo = function (at, o) {
    o = o || {};
    B.reach = { side: o.side || 'Right', at: typeof at === 'function' ? at : (at ? at.slice() : null), grip: o.grip || null,
      pose: o.pose || 'grab', pre: o.pre || 'open', t: 0, tIn: o.tIn || 0.2, tHold: o.tHold || 0.12, tOut: o.tOut || 0.3, onHit: o.onHit || null, hit: false };
  };
  function reachPose(dt) {
    const R = B.reach;
    for (const sd of ['Left', 'Right']) {
      const st = B.hp[sd], Hd = B.holds[sd];
      if ((!R || R.side !== sd) && Hd && Hd.on && Hd.w > 0.25) { st.want = Hd.pose || Hd.spec.pose || 'grab'; st.rate = 20; continue; }   // предмет у руці
      if (!R || R.side !== sd) { st.want = 'relax'; st.rate = 14; continue; }
      if (R.needContact && !R.contact) { st.want = R.pre; st.rate = 18; }        // доки кисть не на ручці — розкрита
      else if (R.t < R.tIn * 0.6 && !R.needContact) { st.want = R.pre; st.rate = 18; }   // кисть розкривається на підході
      else if (R.t < R.tIn + R.tHold + R.tOut * 0.25) { st.want = R.pose; st.rate = 26; }   // стискається на предметі
      else { st.want = 'relax'; st.rate = 12; }
    }
  }

  // камера на мить «прив'язана»: погляд — до точки, керування заблоковане secs секунд (без смуг кат-сцени)
  B.lockLook = function (at, secs) {
    const P = TO.Player;
    B.lock = { at, y0: P.yaw, p0: P.pitch, t: 0, T: secs };
    P.frozen = true;
  };
  function lockTick(dt) {
    const L = B.lock; if (!L) return;
    const P = TO.Player; L.t += dt;
    // від справжнього ока (з нахилом тіла), не від капсули: рука на ручці завжди в кадрі
    const at = typeof L.at === 'function' ? L.at() : L.at, e = B.eye || P.eye();
    const ty = P.yaw + TO.angNorm(Math.atan2(-(at[0] - e[0]), -(at[2] - e[2])) - P.yaw);
    const tp = TO.clamp(Math.atan2(at[1] - e[1], Math.hypot(at[0] - e[0], at[2] - e[2])), -1.15, 0.5);
    const k = 1 - Math.exp(-dt * (L.t < L.T * 0.8 ? 12 : 4));
    P.yaw = TO.lerp(P.yaw, ty, k); P.pitch = TO.lerp(P.pitch, tp, k);
    if (L.t >= L.T) { B.lock = null; P.frozen = false; }
  }

  /* ── РУЧКИ ДВЕРЕЙ: геометрія з handles.json у координатах моделі → світ (позиція петлі, поворот полотна, масштаб
        актора). Бік — той, де стоїть гравець. Якщо з цього боку ручки немає — долоня на полотно. ── */
  // refPos / refYaw — для знімків з вільної камери (гравець «стоїть» там, де був)
  const camRight = () => { const y = B.refYaw != null ? B.refYaw : TO.Player.yaw; return [Math.cos(y), 0, -Math.sin(y)]; };
  function modelKey(a) { const p = (a && (a.importedFrom || a.asset || '')) || ''; const m = /([^/\\]+)\.gl(?:tf|b)$/i.exec(p); return m ? m[1] : ''; }
  // чи гравець з того боку прорізу, куди стулка відчиняється (world.js: def.swing / def.axis)
  function swingSide(door, P) {
    const d = door.def || {}, sw = d.axis === 'x' ? [0, -(d.swing || 1)] : [(d.swing || 1), 0];
    return ((P[0] - door.hinge[0]) * sw[0] + (P[2] - door.hinge[2]) * sw[1]) > 0;
  }
  function doorHandle(door) {
    const a = door.actor, yw = door.yaw(), c = Math.cos(yw), s = Math.sin(yw);
    const sc = Array.isArray(a.scale) ? a.scale : [1, 1, 1];
    const hg = door.hinge;
    const L2W = (p) => { const x = p[0] * sc[0], y = p[1] * sc[1], z = p[2] * sc[2]; return [hg[0] + x * c + z * s, hg[1] + y, hg[2] - x * s + z * c]; };
    const tW = [c, 0, -s], zW = [s, 0, c], P = B.refPos || TO.Player.pos;
    // бік — відносно ЗАЧИНЕНИХ дверей (площина прорізу): з коридору — ручка коридорного боку, навіть коли стулка
    // відчинена в кімнату
    const y0 = door.yaw0, z0 = [Math.sin(y0), 0, Math.cos(y0)];
    // бік і «від себе / на себе» фіксуються в момент натискання E (B.act): гравець переступає поріг — бік не міняється
    const A = B.act && B.act.door === door ? B.act : null;
    const sg0 = A && A.sg0 ? A.sg0 : (((P[0] - hg[0]) * z0[0] + (P[2] - hg[2]) * z0[2]) > 0 ? 1 : -1);
    // гравець з того боку, куди стулка відчиняється (зачиняє «від себе»): ручка — та, що зараз дивиться на нього
    const push = A && A.push != null ? A.push : (swingSide(door, P) && door.open > 0.05);
    const sg = push ? (((P[0] - hg[0]) * zW[0] + (P[2] - hg[2]) * zW[2]) > 0 ? 1 : -1) : sg0;
    const n = [zW[0] * sg, 0, zW[2] * sg];
    const all = B.handles && B.handles[modelKey(a)];
    const h = all && all[sg > 0 ? '+' : '-'];
    const other = all && all[sg > 0 ? '-' : '+'];
    return { h, n, n0: [z0[0] * sg0, 0, z0[2] * sg0], push, tW, L2W, sg, sc, face: h ? h.face : (other ? -other.face : 0.02 * sg), door };
  }
  B.doorHandle = doorHandle;
  // точка хвату й напрям кисті для ручки; phase(t) — збурення (натиснути важіль, провернути кноб)
  function handleGrip(door, opts) {
    opts = opts || {};
    return (H) => {
      const d = doorHandle(door), h = d.h, n = d.n, up = [0, 1, 0], rt = camRight();
      const fx = opts.fx || null;
      if (!h || opts.flat) {
        // долоня на полотні біля засувного краю, на рівні грудей
        const W = door.w / d.sc[0];
        const xl = h ? h.c[0] - 0.13 * Math.sign(h.c[0] || 1) : (W - 0.2) * (modelKey(door.actor) === 'door_front_r' ? -1 : 1);
        const c = d.L2W([xl, 1.2 / d.sc[1], d.face / d.sc[2]]);
        return { c, P: v3.mul(n, -1), D: v3.norm(v3.sub(up, v3.mul(rt, 0.35))), along: H.Lp * 0.55, depth: 0.018, kind: 'flat' };
      }
      const r = Math.min(h.r, 0.02);
      if (h.kind === 'knob') {
        // кноб: долоня на торці, пальці обхоплюють обідок; центр — посередині вильоту
        const c = d.L2W([h.c[0], h.c[1], h.face + d.sg * h.out * 0.5]);
        // напрям пальців — від дверей, а не від камери (праворуч для того, хто стоїть лицем до полотна): той самий
        // хват з будь-якого кута погляду
        const rD = [n[2], 0, -n[0]];
        let D = v3.norm(v3.sub(v3.mul(up, 0.85), v3.mul(rD, 0.5)));
        if (fx && fx.twist) D = rotAxis(D, n, fx.twist);              // провертання навколо осі кноба
        const cc = fx && fx.pull ? v3.add(c, v3.mul(n, fx.pull)) : c;
        /* кноб-«гриб»: голівка (≤3.2 см глибини) на тонкій ніжці. Долоня — над голівкою з западиною ~3 см,
           п'ясткові суглоби над краєм обідка: пальці заходять за верх голівки й загинаються до ніжки, великий —
           обходить збоку (перевірено на схемі руки з кісток моделі). */
        const face = d.L2W([h.c[0], h.c[1], h.face]), R0 = h.r * d.sc[0], BD = Math.min(h.out, 0.032);
        const cyl = [{ c: v3.add(face, v3.mul(n, h.out - BD / 2)), ax: n, r: R0, half: BD / 2 },
          { c: v3.add(face, v3.mul(n, (h.out - BD) / 2)), ax: n, r: 0.014, half: Math.max(0.001, (h.out - BD) / 2) }];
        return { c: cc, P: v3.mul(n, -1), D, along: Math.max(H.Lp * 0.45, H.Lp - R0 * 0.92) + 0.01, depth: h.out * 0.5 + 0.046, kind: 'knob',
          obj: { cyl, face, nIn: v3.mul(n, -1) } };
      }
      if (h.kind === 'lever') {
        // важіль: долоня зверху, пальці через стрижень униз до полотна; натиснути — поворот навколо розетки
        let c = d.L2W(h.c), D = v3.norm(v3.add(v3.mul(n, -1), v3.mul(up, -0.35))), P = v3.norm(v3.add(v3.mul(up, -1), v3.mul(n, -0.25)));
        if (fx && fx.press) {
          const piv = d.L2W([h.root, h.c[1], h.c[2]]), ax = v3.mul(n, -h.axis[0] * d.sg);   // важіль іде вниз
          c = v3.add(piv, rotAxis(v3.sub(c, piv), ax, fx.press)); D = rotAxis(D, ax, fx.press); P = rotAxis(P, ax, fx.press);
        }
        if (fx && fx.pull) c = v3.add(c, v3.mul(n, fx.pull));
        // стрижень у складці між долонею й пальцями (під п'ястковими суглобами) — пальці обгортають його
        return { c, P, D, along: H.Lp - 0.006, depth: r + 0.02, kind: 'lever',
          obj: { cyl: [{ c: d.L2W(h.c), ax: d.tW, r, half: h.len * 0.5 * d.sc[0] }], face: d.L2W([h.c[0], h.c[1], h.face]), nIn: v3.mul(n, -1) } };
      }
      // вертикальна скоба: пальці до полотна, долоня вбік
      let c = d.L2W(h.c); if (fx && fx.pull) c = v3.add(c, v3.mul(n, fx.pull));
      return { c, P: v3.mul(rt, -1), D: v3.mul(n, -1), along: H.Lp - 0.006, depth: r + 0.02, kind: 'bar',
        obj: { cyl: [{ c: d.L2W(h.c), ax: [0, 1, 0], r, half: h.len * 0.5 * d.sc[1] }], face: d.L2W([h.c[0], h.c[1], h.face]), nIn: v3.mul(n, -1) } };
    };
  }
  const poseFor = (door) => { const h = doorHandle(door).h; return !h ? 'flat' : h.kind === 'knob' ? 'knob' : 'lever'; };
  const handlePoint = (door) => { const d = doorHandle(door); return d.h ? d.L2W(d.h.c) : d.L2W([(door.w / d.sc[0]) - 0.2, 1.1 / d.sc[1], d.face / d.sc[2]]); };
  B.handleGrip = handleGrip; B.poseFor = poseFor; B.handlePoint = handlePoint;

  /* ── ДВЕРІ (як в Outlast): послідовність з умовами, а не таймери.
       1. approach — гравець плавно стає на своє місце перед ручкою (≈0.38 м від полотна, ручка під правою рукою),
          капсула з колізією, погляд повертається на ручку; камера лишається в капсулі (голова вперед не йде).
       2. reach — рука йде до ручки; кисть повертається під її форму.
       3. умова: зап'ястя в цілі (R.err < 1.5 см) — кисть фізично на ручці; пальці стискаються по геометрії.
       4. act — ЛИШЕ ТЕПЕР: відчинити (провернути кноб / натиснути важіль, двері пішли, рука веде їх),
          зачинити (потягнути на себе, рука йде з ручкою), замкнено (смикає, не піддається).
       5. release — рука відпускає, керування повертається. Якщо за 1.2 с кисть так і не лягла (заблоковано) —
          дія все одно виконується, щоб гра не застрягла. ── */
  B.doorAct = function (door, mode, go) {
    if (B.act) return;
    const P = TO.Player;
    const d0 = doorHandle(door);
    B.act = { door, mode, go: go || (() => { }), t: 0, phase: 'approach', fx: {}, last: P.pos.slice(), still: 0, done: false, sg0: d0.n0 ? (d0.n0[0] * Math.sin(door.yaw0) + d0.n0[2] * Math.cos(door.yaw0) > 0 ? 1 : -1) : 0, push: d0.push };
    P.frozen = true; B.lock = null;
  };
  B.busy = () => !!B.act;
  function aimAt(at, dt, k) {
    const P = TO.Player, e = P.eye();
    const ty = P.yaw + TO.angNorm(Math.atan2(-(at[0] - e[0]), -(at[2] - e[2])) - P.yaw);
    const tp = TO.clamp(Math.atan2(at[1] - e[1], Math.hypot(at[0] - e[0], at[2] - e[2])), -1.0, 0.5);
    const a = 1 - Math.exp(-dt * k); P.yaw = TO.lerp(P.yaw, ty, a); P.pitch = TO.lerp(P.pitch, tp, a);
  }
  // крок гравця до місця перед ручкою hp (зі свого боку полотна d.n): ручка під правою рукою; повертає відстань
  function stepTo(A, d, hp, dt, clampSide) {
    const P = TO.Player, door = A.door, n = d.n, f = [-n[0], 0, -n[2]], r = [-f[2], 0, f[0]];   // праворуч від погляду −n
    const st = [hp[0] + n[0] * 0.25 - r[0] * 0.2, hp[2] + n[2] * 0.25 - r[2] * 0.2];
    // не ближче 0.33 м до площини зачинених дверей зі свого боку (не заходить у кімнату); для «на себе» — у проріз
    // не далі 0.9 м за поріг (стулка не обганяє — door.hold, вихід через середину прорізу)
    const lim = clampSide ? 0.33 : -0.9;
    const hg = door.hinge, sd = (st[0] - hg[0]) * d.n0[0] + (st[1] - hg[2]) * d.n0[2];
    if (sd < lim) { st[0] += d.n0[0] * (lim - sd); st[1] += d.n0[2] * (lim - sd); }
    const dx = st[0] - P.pos[0], dz = st[1] - P.pos[2], L = Math.hypot(dx, dz);
    if (L > 0.02) {
      const m = Math.min(L, 4.5 * dt);
      P.pos[0] += dx / L * m; P.pos[2] += dz / L * m;
      TO.World.collide(P.pos, TO.PCFG.radius, P.pos[1], TO.PCFG.step, TO.PCFG.height - P.crouch * (TO.PCFG.height - 1.2));
    }
    return L;
  }
  function actTick(dt) {
    const A = B.act; if (!A) return;
    const P = TO.Player, door = A.door, d = doorHandle(door), hp = handlePoint(door);
    A.t += dt;
    // рука йде до ручки одночасно з підходом (як в Outlast: E — і кисть уже на ручці за ~0.15 с)
    if (!B.reach || B.reach.act !== A) {
      B.reachTo(null, { grip: handleGrip(door, { fx: A.fx }), pose: poseFor(door), tIn: 0.14, tHold: 99, tOut: 0.2 });
      B.reach.act = A; B.reach.needContact = true;
    }
    if (A.phase === 'approach') {
      // місце: від ручки до гравця по нормалі полотна + ручка трохи праворуч від центру тіла (права рука)
      // місце — від ручки ЗАРАЗ; зачинити «на себе» (стулка відчинена від гравця, вглиб кімнати) — крок у проріз
      // до ручки, потім (act) гравець відступає разом зі стулкою; в інших випадках — не заходить за площину прорізу
      const L = stepTo(A, d, hp, dt, !(A.mode === 'close' && !d.push));
      aimAt(hp, dt, 14);
      const moved = Math.hypot(P.pos[0] - A.last[0], P.pos[2] - A.last[2]); A.last = P.pos.slice();
      A.still = moved < 0.002 ? A.still + dt : 0;
      if (L <= 0.03 || A.still > 0.06 || A.t > 0.6) { A.phase = 'reach'; A.t = 0; }
    }
    const R = B.reach;
    if (A.phase !== 'approach') aimAt(hp, dt, 8);
    // умова: кисть фізично на ручці (зап'ястя в цілі ≤1.5 см) — і лише тоді пальці стискаються й рука діє
    const onHandle = R && R.t >= R.tIn && R.err != null && R.err < 0.015;
    if (A.phase === 'approach' || A.phase === 'reach') {
      if (!R) { A.phase = 'release'; return; }
      if (onHandle || (A.phase === 'reach' && A.t > (A.mode === 'close' ? 0.9 : 0.45))) {
        A.phase = 'grip'; A.t = 0; A.reached = onHandle; R.contact = !!onHandle;   // без дотику пальці не стискаються в повітрі
      }
      return;
    }
    if (A.phase === 'grip') {                       // пальці стискаються (≈0.05 с), лише потім — дія
      if (A.t > 0.05) { A.phase = 'act'; A.t = 0; }
      return;
    }
    if (A.phase === 'act') {
      const kind = d.h ? d.h.kind : 'flat', fx = A.fx, t = A.t;
      if (A.mode === 'open') {
        const e = TO.smooth(0, 0.08, t);
        if (kind === 'knob') fx.twist = 0.55 * e; else if (kind === 'lever') fx.press = 0.5 * e;
        if (t >= 0.08 && !A.done) { A.done = true; A.go(); }
        if (t > 0.3 || (t > 0.12 && R && R.err > 0.04)) A.phase = 'release';
      } else if (A.mode === 'close') {
        if (!A.done) { A.done = true; A.go(); }      // тягне на себе / штовхає від себе: рука йде разом з ручкою
        // на себе: гравець відступає разом зі стулкою — через проріз на своє кінцеве місце в коридорі (перед ручкою
        // зачинених дверей), а не навпростець за ручкою (так упирався в одвірок і лишався в кімнаті)
        if (!d.push) {
          // вихід — через середину прорізу (не впритул до одвірка): спершу на поріг, потім у коридор
          const y0 = door.yaw0, t0w = [Math.cos(y0), 0, -Math.sin(y0)], hg = door.hinge;
          const mid = [hg[0] + t0w[0] * door.w * 0.5, hg[2] + t0w[2] * door.w * 0.5];
          const sdP = (P.pos[0] - hg[0]) * d.n0[0] + (P.pos[2] - hg[2]) * d.n0[2];
          const goal = sdP < 0.08 ? [mid[0] + d.n0[0] * 0.15, mid[1] + d.n0[2] * 0.15] : [mid[0] + d.n0[0] * 0.5, mid[1] + d.n0[2] * 0.5];
          const gx = goal[0] - P.pos[0], gz = goal[1] - P.pos[2], gL = Math.hypot(gx, gz);
          if (gL > 0.02) {
            const m = Math.min(gL, 4.5 * dt); P.pos[0] += gx / gL * m; P.pos[2] += gz / gL * m;
            TO.World.collide(P.pos, TO.PCFG.radius, P.pos[1], TO.PCFG.step, TO.PCFG.height - P.crouch * (TO.PCFG.height - 1.2));
          }
          A.exitL = sdP >= 0.3 ? 0 : gL;
          // кут гравця від петлі (0 — площина прорізу, π/2 — уздовж відчиненої стулки): стулка не обганяє гравця
          const df = door.def || {}, sw = df.axis === 'x' ? [0, -(df.swing || 1)] : [(df.swing || 1), 0];
          const t0 = [Math.cos(door.yaw0), -Math.sin(door.yaw0)], vx = P.pos[0] - door.hinge[0], vz = P.pos[2] - door.hinge[2];
          const phi = Math.atan2(vx * sw[0] + vz * sw[1], Math.abs(vx * t0[0] + vz * t0[1]));
          door.hold = phi > 0 ? phi / (Math.PI / 2) + 0.2 : null;
        }
        const out = d.push || (A.exitL != null && A.exitL < 0.06);        // «на себе» — лише коли вже вийшов у коридор
        if ((door.open < 0.02 && out) || t > 0.9 || (t > 0.1 && out && R && R.err > (d.push ? 0.04 : 0.09))) A.phase = 'release';
      } else {                                       // замкнено: смикає — не піддається
        const k = Math.sin(t * 34), e = Math.min(1, t * 10, Math.max(0, (0.36 - t) * 10));
        if (kind === 'knob') { fx.twist = 0.22 * k * e; fx.pull = 0.006 * Math.abs(k) * e; }
        else if (kind === 'lever') { fx.press = (0.16 + 0.1 * k) * e; fx.pull = 0.006 * Math.abs(k) * e; }
        else fx.pull = 0.012 * Math.abs(k) * e;
        if (t > 0.08 && !A.done) { A.done = true; A.go(); }
        if (t > 0.36) A.phase = 'release';
      }
      return;
    }
    // release: рука відпускає (tOut), керування — одразу
    if (R) { R.tHold = Math.max(0, R.t - R.tIn); }
    door.hold = null;
    if (!A.done) A.go();
    B.act = null; P.frozen = false;
  }
  // сумісність: старі виклики
  B.door = (door, opening, go) => { B.doorAct(door, opening ? 'open' : 'close', go); return 0; };
  B.doorLocked = (door, go) => { B.doorAct(door, 'locked', go); return 0; };

  /* ── ПРЕДМЕТИ: поза пальців за тим, що це (аркуш і ключ — щіпка, кнопки — вказівний, ручки шафок — гачок,
        решта — у долоню). Кисть зверху, пальці від гравця вперед-униз. ── */
  B.use = function (hot) {
    if (!hot || !hot.pos) return;
    const lb = String(hot.label || '');
    let pose = 'grab';
    if (/ключ|Читать|Прочитать|Взять ключи/i.test(lb)) pose = 'pinch';
    else if (/код|Выключить/i.test(lb)) pose = 'point';
    else if (/Спрятаться|Открыть/i.test(lb)) pose = 'hook';
    else if (/Спать/i.test(lb)) pose = 'flat';
    const c = hot.pos.slice();
    B.reachTo(null, {
      pose, pre: pose === 'point' ? 'point' : 'open', tIn: 0.24, tHold: 0.18, tOut: 0.35,
      grip: (H) => {
        const e = TO.Player.eye(), f = v3.norm([c[0] - e[0], 0, c[2] - e[2]]), up = [0, 1, 0];
        if (pose === 'point') return { c, D: v3.norm(v3.sub(c, e)), P: v3.mul(up, -1), along: H.Lp + H.Lf, depth: 0.0 };
        if (pose === 'flat') return { c, D: f, P: v3.mul(up, -1), along: H.Lp * 0.55, depth: 0.018 };
        if (pose === 'hook') return { c, D: v3.norm(v3.add(f, v3.mul(up, -0.6))), P: v3.mul(f, -1), along: H.Lp + 0.03, depth: 0.02 };
        const D = v3.norm(v3.add(f, v3.mul(up, -0.9)));
        if (pose === 'pinch') return { c, D, P: v3.norm(v3.add(v3.mul(up, -0.6), v3.mul(f, -0.8))), along: H.Lp + H.Lf * 0.62, depth: 0.012 };
        return { c, D, P: v3.norm(v3.add(v3.mul(up, -0.6), v3.mul(f, -0.8))), along: H.Lp + 0.015, depth: 0.035 };
      },
    });
  };

  function pick(P) {
    const sp = Math.hypot(P.vel[0], P.vel[2]);
    const f = TO.fwd(P.yaw, 0), fwd = (P.vel[0] * f[0] + P.vel[2] * f[2]);
    const crouch = P.crouch > 0.5;
    if (sp < 0.35) return [crouch ? 'crouch_idle' : 'idle', 1];
    const back = fwd < -0.3 * sp;
    let c;
    if (crouch) c = back ? 'crouch_back' : 'crouch_walk';
    else if (back) c = 'walk_back';
    else c = sp > 3.4 ? 'run' : 'walk';
    return [c, TO.clamp(sp / CLIP_SPEED[c], 0.6, 1.8)];
  }

  // кадр: поставити тіло під гравця, вибрати кліп, просунути анімацію, камера — в голову
  B.tick = function (dt) {
    const a = B.actor, rig = B.rig;
    if (!a || !rig || !actors.includes(a)) return;
    const P = TO.Player, K = TO.Kit, cine = K && K.Cine && K.Cine.on;
    // утримання: вага руки плавно 0 ↔ 1 (≈0.2 с), відпущене — геть
    for (const sd of HOLD_SIDES) {
      const Hd = B.holds[sd]; if (!Hd) continue;
      Hd.w = TO.clamp(Hd.w + (Hd.on ? 1 : -1) * dt / (Hd.spec.tIn || 0.2), 0, 1);
      if (!Hd.on && Hd.w <= 0) B.holds[sd] = null;
    }
    // у кат-сцені тіло видно, лише коли предмет у руці (телефон): камера — сюжету, тіло ставиться під неї
    const cineHold = cine && HOLD_SIDES.some(sd => B.holds[sd] && B.holds[sd].spec.cine && B.holds[sd].w > 0);
    B.cineView = cineHold;
    const hide = !B.on || (cine && !cineHold) || (P.noclip && !B.debugShow) || B.hidden;   // debugShow: тіло видно з вільної камери (F8)
    if ((a.visible !== false) === hide) { a.visible = !hide; markBatchesDirty(); }
    if (hide) {   // тіла не видно (кат-сцена, шафка) — дія дверей без руки, щоб гравець не лишився замороженим
      if (B.act) { const A = B.act; B.act = null; P.frozen = false; A.door.hold = null; if (!A.done) A.go(); }
      return;
    }
    if (B.reach) { B.reach.t += dt; const R = B.reach; if (!R.hit && R.t >= R.tIn) { R.hit = true; R.onHit && R.onHit(); } if (R.t > R.tIn + R.tHold + R.tOut) B.reach = null; }
    actTick(dt);
    reachPose(dt);
    lockTick(dt);
    const [clip, rate] = pick(P);
    if (clip !== B.cur) { rig.play(clip, { fade: clip.startsWith('crouch') !== B.cur.startsWith('crouch') ? 0.35 : 0.22 }); B.cur = clip; }
    rig.speed = rate;
    /* Положення тіла — від капсули гравця: голова кліпу (згладжена, у просторі моделі — без зворотного зв'язку з
       камерою) ставиться ~0.1 м позаду ока; що нижче погляд, то далі тіло відходить назад. У присіді тулуб
       нахилений уперед — голова кліпу теж, тож тіло зсувається назад рівно настільки, і груди не лізуть у камеру. */
    const cv = cineHold ? K.Cine.cur : null;
    const yaw = cv ? cv.yaw : P.yaw, pitch = cv ? cv.pitch : P.pitch;
    a.rot = TO.qyaw(B.debugShow && B.debugAt ? (B.debugYaw || 0) : yaw);
    // зріст: модель MPFB вища за капсулу (голова 1.72 м) — масштаб так, щоб голова стояла під камерою
    if (!B.s && B.headRaw) {
      B.s = TO.clamp((TO.PCFG.eye - B.eyeUp) / B.headRaw[1], 0.85, 1.0);
      a.scale = [B.s, B.s, B.s]; devlog('ok', 'тіло: масштаб ' + B.s.toFixed(3));
    }
    const s = B.s || 1;
    const f = TO.fwd(yaw, 0), r = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const down = TO.smooth(0.15, 1.2, -pitch);
    /* рука не дістає — голова й камера НЕ рухаються (камера завжди в капсулі — не залазить у стіни й двері):
       «зусилля» E (м) росте, доки зап'ястя не дістає цілі, і йде в нахил корпусу в попереку (≤29°, плечі вперед і
       вниз, голова схована — не видно), а якщо мало — короткий крок капсулою (≤25 см, з колізією). Гравця на місце
       перед дверима ставить doorAct (approach), тож зазвичай вистачає нахилу. */
    const R = B.reach, rw = R ? ikWeight(R) : 0;
    if (R && R.dirW && !B.debugShow) {
      R.E = TO.clamp((R.E || 0) + (R.excess || 0) * Math.min(1, dt * 22), 0, 1.0);
      const E = R.E * (R.t > R.tIn + R.tHold ? rw : 1);
      R.bend = 0;   // нахил у попереку вимкнено: з утриманням голови під камерою він відсував плече від ручки (розбіжність)
      const stepWant = Math.min(0.25, Math.max(0, R.E - 0.32)), dS = stepWant - (R.stepped || 0);
      if (dS > 0.002 && !P.noclip && R.t <= R.tIn + R.tHold && !B.act) {   // двері: місце задає doorAct
        P.pos[0] += R.dirW[0] * dS; P.pos[2] += R.dirW[1] * dS; R.stepped = stepWant;
        TO.World.collide(P.pos, TO.PCFG.radius, P.pos[1], TO.PCFG.step, TO.PCFG.height - P.crouch * (TO.PCFG.height - 1.2));
      }
    }
    B.back = TO.damp(B.back || 0, 0.1 + (0.26 * down + (P.crouch > 0.5 ? 0.06 : 0)) * (1 - rw), 10, dt);   // хват: голова під камерою, плечі ближче до ручки
    const eyeC = cv ? cv.pos.slice() : P.eye(), pu = [0, 0];
    B._pu = pu;
    // кат-сцена: ступні — так, щоб голова кліпу була під камерою сюжету (лежачи на ліжку — тіло під нею, не над)
    const footY = cv && B.headRaw ? cv.pos[1] - B.headRaw[1] * s - B.eyeUp : P.pos[1];
    /* тіло ставиться всередині rig.update (onPose → placeBody), за позою голови ЦЬОГО кадру — до IK, тож тіло
       ніколи не випереджає й не відстає від камери (раніше — згладжена голова минулих кадрів: на шві циклу бігу
       тіло на мить вилітало вперед) */
    B._pl = { eyeC, f, r, back: B.back, pu, s, y: footY, dt,
      dbg: B.debugShow && B.debugAt ? [B.debugAt[0] + pu[0] - (B.debugPu || [0, 0])[0], B.debugAt[1], B.debugAt[2] + pu[1] - (B.debugPu || [0, 0])[1]] : null };
    rig.update(dt);
    markTransformDirty(a);
    const cur = B.headRaw;
    if (!cur) return;
    // висота камери — з голови кліпу ДО нахилу корпусу (кроки, присід); горизонталь — капсула (камера в ній завжди)
    const hy = a.pos[1] + cur[1] * s + B.eyeUp;
    B.camY = B.camY == null ? hy : TO.damp(B.camY, hy, 14, dt);
    const sway = B.hlx != null ? (cur[0] - B.hlx) * s : 0;
    B.sway = TO.damp(B.sway || 0, TO.clamp(sway, -0.05, 0.05), 8, dt);
    B.eye = [eyeC[0] + r[0] * B.sway * 0.35, B.camY, eyeC[2] + r[2] * B.sway * 0.35];
    if (cv) { B.camY = null; return; }      // кат-сцена — камеру не чіпаємо (висота ока після неї — з нуля)
    if (B.debugShow) return;                // вільна камера — не чіпаємо
    const ca = getCamActor(); if (!ca) return;
    ca.pos[0] = B.eye[0]; ca.pos[1] = B.eye[1]; ca.pos[2] = B.eye[2];
    if (B.act) { ca.rot = Q.mul(Q.axisAngle([0, 1, 0], P.yaw), Q.axisAngle([1, 0, 0], P.pitch)); cam.yaw = P.yaw; cam.pitch = P.pitch; }   // погляд на ручку — без запізнення кадру
    TO.Audio.listener(ca.pos, TO.fwd(P.yaw, P.pitch));
  };
})();
