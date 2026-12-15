/* ============================================================================
   HAnim — скелетна анімація glTF/GLB для движка Horizon.

   Движок імпортує лише геометрію (JOINTS_0/WEIGHTS_0 і animations ігноруються),
   тому програвання анімації робимо тут:
     1) читаємо skin + animations із того самого GLB (через loadGLTF/gltfAccessor движка);
     2) кожен кадр семплимо кліп(и) і пишемо TRS у ВУЗЛИ МОДЕЛІ движка (ті самі об'єкти,
        що бачить рендер) — тож скелет живий і в ієрархії;
     3) CPU-скінінг вершин (pos/normal/tangent) у локальний простір меш-вузла і заливка
        у той самий вершинний буфер (device.queue.writeBuffer) — модель деформується.

   Чому CPU: у движка єдиний вершинний формат (pos3 nrm3 uv2 tan4) і батчинг за
   геометрією; додавати skinning-атрибути в пайплайни = переписати весь рендер.
   Для 5.5k вершин монстра це ~0.3 мс/кадр — дешевше за будь-яку переробку.
   ============================================================================ */
'use strict';
(function () {

  /* ---- дрібна матрична математика без алокацій ---------------------------- */
  function mIdent(o) { o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0; o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0; o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1; return o; }
  function mMul(o, a, b) { // o = a*b  (column-major)
    for (let c = 0; c < 4; c++) {
      const bc = c * 4, b0 = b[bc], b1 = b[bc + 1], b2 = b[bc + 2], b3 = b[bc + 3];
      o[bc] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[bc + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[bc + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[bc + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  }
  function mCompose(o, t, q, s) { // T*R*S
    const x = q[0], y = q[1], z = q[2], w = q[3];
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    const sx = s[0], sy = s[1], sz = s[2];
    o[0] = (1 - (yy + zz)) * sx; o[1] = (xy + wz) * sx; o[2] = (xz - wy) * sx; o[3] = 0;
    o[4] = (xy - wz) * sy; o[5] = (1 - (xx + zz)) * sy; o[6] = (yz + wx) * sy; o[7] = 0;
    o[8] = (xz + wy) * sz; o[9] = (yz - wx) * sz; o[10] = (1 - (xx + yy)) * sz; o[11] = 0;
    o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1;
    return o;
  }
  function mInvert(o, a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return mIdent(o);
    det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  }
  function qSlerp(out, a, b, t) {
    let ax = a[0], ay = a[1], az = a[2], aw = a[3];
    let bx = b[0], by = b[1], bz = b[2], bw = b[3];
    let cos = ax * bx + ay * by + az * bz + aw * bw;
    if (cos < 0) { cos = -cos; bx = -bx; by = -by; bz = -bz; bw = -bw; }
    let s0, s1;
    if (1 - cos > 1e-6) { const om = Math.acos(cos), si = Math.sin(om); s0 = Math.sin((1 - t) * om) / si; s1 = Math.sin(t * om) / si; }
    else { s0 = 1 - t; s1 = t; }
    out[0] = s0 * ax + s1 * bx; out[1] = s0 * ay + s1 * by; out[2] = s0 * az + s1 * bz; out[3] = s0 * aw + s1 * bw;
    return out;
  }

  /* ---- пошук ключа (лінійно з підказкою — треки короткі, шукаємо вперед) --- */
  function findKey(times, t, hint) {
    const n = times.length;
    if (n < 2) return 0;
    let i = hint | 0; if (i < 0 || i >= n - 1) i = 0;
    if (times[i] > t) i = 0;
    while (i < n - 2 && times[i + 1] < t) i++;
    return i;
  }

  const PATH_T = 0, PATH_R = 1, PATH_S = 2;

  class Rig {
    constructor(model, meshNode, prim) {
      this.model = model;
      this.meshNode = meshNode;
      this.prim = prim;
      this.clips = [];
      this.byName = new Map();
      this.nodes = [];          // вузли движка, які анімуються
      this.slotOf = new Map();  // node.id → слот у позі
      this.base = null;         // Float32Array(n*10): дефолтний TRS
      this.pose = null;
      this.poseA = null;
      this.poseB = null;
      this.cur = null; this.prev = null; this.range = null;
      this.time = 0; this.prevTime = 0;
      this.fade = 0; this.fadeDur = 0;
      this.speed = 1; this.loop = true;
      this.finished = false;
      this.onEnd = null;
      this._skinAcc = 0;
      this.skinInterval = 0;    // 0 = кожен кадр
      this.enabled = true;
      // Компенсація одиниць скіна. У багатьох FBX→glTF конверсіях вершини лежать у
      // «сантиметровому» просторі, а inverse-bind матриці містять перерахунок у метри
      // (тут — рівно ×200). Без компенсації зіскінена модель роздувається у стільки ж
      // разів, бо масштаб актора вже враховує цей перерахунок. Рахуємо його з самих
      // матриць (медіана довжини стовпця) і гасимо — так масштаб актора лишається тим,
      // що виставив автор сцени.
      this.postScale = 1;
    }

    /* ---- керування кліпами ---- */
    has(name) { return this.byName.has(name); }
    // opt.range = [t0,t1] — програвати лише відрізок доріжки. Потрібно для моделей,
    // де всі дії злиті в один «Take 001» (типовий FBX-експорт).
    play(name, opt) {
      opt = opt || {};
      const clip = this.byName.get(name);
      if (!clip) return false;
      const sameRange = (!opt.range && !this.range) ||
        (opt.range && this.range && opt.range[0] === this.range[0] && opt.range[1] === this.range[1]);
      if (this.cur === clip && sameRange && !opt.force) { this.loop = opt.loop !== false; return true; }
      this.range = opt.range || null;
      const fade = opt.fade != null ? opt.fade : 0.22;
      if (this.cur && fade > 0) {
        this.prev = this.cur; this.prevTime = this.time;
        this.fade = 0; this.fadeDur = fade;
      } else { this.prev = null; this.fade = 1; this.fadeDur = 0; }
      this.cur = clip;
      this.time = (opt.at != null) ? opt.at : (this.range ? this.range[0] : 0);
      this.speed = opt.speed != null ? opt.speed : 1;
      this.loop = opt.loop !== false;
      this.finished = false;
      this.onEnd = opt.onEnd || null;
      return true;
    }
    get currentName() { return this.cur ? this.cur.name : null; }
    get currentDur() { return this.cur ? this.cur.dur : 0; }
    /* нормалізований прогрес поточного кліпу 0..1 */
    get phase() { return this.cur && this.cur.dur > 0 ? (this.time / this.cur.dur) % 1 : 0; }

    /* ---- семпл кліпу в позу ---- */
    _sample(clip, t, out) {
      out.set(this.base);
      const tracks = clip.tracks;
      for (let k = 0; k < tracks.length; k++) {
        const tr = tracks[k];
        const times = tr.times, vals = tr.values, C = tr.comps;
        const n = times.length;
        let tt = t;
        if (tt <= times[0]) {
          const o = tr.slot * 10 + tr.off;
          for (let c = 0; c < C; c++) out[o + c] = vals[c];
          continue;
        }
        if (tt >= times[n - 1]) {
          const o = tr.slot * 10 + tr.off, b = (n - 1) * C;
          for (let c = 0; c < C; c++) out[o + c] = vals[b + c];
          continue;
        }
        const i = tr.hint = findKey(times, tt, tr.hint);
        const t0 = times[i], t1 = times[i + 1];
        const f = t1 > t0 ? (tt - t0) / (t1 - t0) : 0;
        const a = i * C, b = (i + 1) * C, o = tr.slot * 10 + tr.off;
        if (tr.step) { for (let c = 0; c < C; c++) out[o + c] = vals[a + c]; continue; }
        if (tr.path === PATH_R) {
          _q0[0] = vals[a]; _q0[1] = vals[a + 1]; _q0[2] = vals[a + 2]; _q0[3] = vals[a + 3];
          _q1[0] = vals[b]; _q1[1] = vals[b + 1]; _q1[2] = vals[b + 2]; _q1[3] = vals[b + 3];
          qSlerp(_q2, _q0, _q1, f);
          out[o] = _q2[0]; out[o + 1] = _q2[1]; out[o + 2] = _q2[2]; out[o + 3] = _q2[3];
        } else {
          for (let c = 0; c < C; c++) out[o + c] = vals[a + c] + (vals[b + c] - vals[a + c]) * f;
        }
      }
    }

    _blend(dst, A, B, w) {
      const n = this.nodes.length;
      for (let i = 0; i < n; i++) {
        const o = i * 10;
        dst[o] = A[o] + (B[o] - A[o]) * w;
        dst[o + 1] = A[o + 1] + (B[o + 1] - A[o + 1]) * w;
        dst[o + 2] = A[o + 2] + (B[o + 2] - A[o + 2]) * w;
        _q0[0] = A[o + 3]; _q0[1] = A[o + 4]; _q0[2] = A[o + 5]; _q0[3] = A[o + 6];
        _q1[0] = B[o + 3]; _q1[1] = B[o + 4]; _q1[2] = B[o + 5]; _q1[3] = B[o + 6];
        qSlerp(_q2, _q0, _q1, w);
        dst[o + 3] = _q2[0]; dst[o + 4] = _q2[1]; dst[o + 5] = _q2[2]; dst[o + 6] = _q2[3];
        dst[o + 7] = A[o + 7] + (B[o + 7] - A[o + 7]) * w;
        dst[o + 8] = A[o + 8] + (B[o + 8] - A[o + 8]) * w;
        dst[o + 9] = A[o + 9] + (B[o + 9] - A[o + 9]) * w;
      }
    }

    /* ---- кадр: просунути час, розкласти позу по вузлах, зіскінити ---- */
    update(dt, opts) {
      if (!this.enabled || !this.cur) return;
      opts = opts || {};
      const clip = this.cur;
      this.time += dt * this.speed;
      // відрізок доріжки (усі дії в одному «Take 001»)
      if (this.range) {
        const r0 = this.range[0], r1 = Math.max(this.range[1], this.range[0] + 0.05);
        if (this.time >= r1 || this.time < r0) this.time = r0 + ((this.time - r0) % (r1 - r0) + (r1 - r0)) % (r1 - r0);
      }
      else if (this.time >= clip.dur) {
        if (this.loop) { if (clip.dur > 0) this.time %= clip.dur; }
        else if (!this.finished) {
          this.time = clip.dur; this.finished = true;
          const cb = this.onEnd; this.onEnd = null;
          if (cb) cb();
        }
      }
      if (this.prev && this.fadeDur > 0) {
        this.fade = Math.min(1, this.fade + dt / this.fadeDur);
        this.prevTime += dt;
      }

      this._sample(clip, this.time, this.poseA);
      let pose = this.poseA;
      if (this.prev && this.fade < 1) {
        const pt = this.prev.dur > 0 ? (this.prevTime % this.prev.dur) : 0;
        this._sample(this.prev, pt, this.poseB);
        this._blend(this.pose, this.poseB, this.poseA, this.fade);
        pose = this.pose;
      } else if (this.prev) { this.prev = null; }

      // поза → вузли движка
      const nodes = this.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i], o = i * 10;
        nd.pos[0] = pose[o]; nd.pos[1] = pose[o + 1]; nd.pos[2] = pose[o + 2];
        nd.rot[0] = pose[o + 3]; nd.rot[1] = pose[o + 4]; nd.rot[2] = pose[o + 5]; nd.rot[3] = pose[o + 6];
        nd.scale[0] = pose[o + 7]; nd.scale[1] = pose[o + 8]; nd.scale[2] = pose[o + 9];
      }

      // гра може підправити кістки поверх кліпу (IK рук, схована голова від першої особи) — до скінінгу
      if (this.onPose) this.onPose(this, dt);
      // скінінг можна робити рідше (далекий монстр) — поза все одно вже оновлена
      if (this.skinInterval > 0) {
        this._skinAcc += dt;
        if (this._skinAcc < this.skinInterval && !opts.force) return;
        this._skinAcc = 0;
      }
      this.skin();
    }

    /* ---- глобальні матриці вузлів моделі (простір моделі) ---- */
    _globals() {
      const map = this._gmap;
      const rootParent = mIdent(this._tmpRoot);
      const walk = (list, parent) => {
        for (let i = 0; i < list.length; i++) {
          const nd = list[i];
          let m = map.get(nd.id);
          if (!m) { m = new Float32Array(16); map.set(nd.id, m); }
          mCompose(_tmpA, nd.pos, nd.rot, nd.scale);
          mMul(m, parent, _tmpA);
          if (nd.children && nd.children.length) walk(nd.children, m);
        }
      };
      walk(this.model.nodes, rootParent);
      return map;
    }

    /* ---- CPU-скінінг у вершинний буфер ---- */
    skin() {
      const map = this._globals();
      const meshG = map.get(this.meshNode.id) || mIdent(_tmpB);
      mInvert(_tmpInv, meshG);

      const J = this.joints, ibm = this.ibm, jm = this.jointMat, ps = this.postScale;
      for (let j = 0; j < J.length; j++) {
        const g = J[j] ? map.get(J[j].id) : null;
        if (!g) { mIdent(_tmpA); } else { mMul(_tmpA, _tmpInv, g); }
        mMulOff(_tmpC, _tmpA, ibm, j * 16);   // _tmpC = (inv(meshWorld)·joint) · IBM[j]
        const o = j * 12;
        jm[o] = _tmpC[0] * ps; jm[o + 1] = _tmpC[4] * ps; jm[o + 2] = _tmpC[8] * ps; jm[o + 3] = _tmpC[12] * ps;
        jm[o + 4] = _tmpC[1] * ps; jm[o + 5] = _tmpC[5] * ps; jm[o + 6] = _tmpC[9] * ps; jm[o + 7] = _tmpC[13] * ps;
        jm[o + 8] = _tmpC[2] * ps; jm[o + 9] = _tmpC[6] * ps; jm[o + 10] = _tmpC[10] * ps; jm[o + 11] = _tmpC[14] * ps;
      }

      for (const part of (this.parts || [this])) this._skinPart(part, jm);
    }

    /* CPU-скінінг однієї частини (примітиву) меша: кожен матеріал у glTF — окремий примітив зі своїми вершинами */
    _skinPart(part, jm) {
      const V = part.mesh.vertices, bp = part.basePos, bn = part.baseNrm, bt = part.baseTan;
      const ji = part.jIdx, jw = part.jWgt, n = part.vertCount;
      let mnx = 1e30, mny = 1e30, mnz = 1e30, mxx = -1e30, mxy = -1e30, mxz = -1e30;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3, i4 = i * 4, vo = i * 12;
        let m0 = 0, m1 = 0, m2 = 0, m3 = 0, m4 = 0, m5 = 0, m6 = 0, m7 = 0, m8 = 0, m9 = 0, m10 = 0, m11 = 0;
        for (let k = 0; k < 4; k++) {
          const w = jw[i4 + k];
          if (w === 0) continue;
          const o = ji[i4 + k] * 12;
          m0 += jm[o] * w; m1 += jm[o + 1] * w; m2 += jm[o + 2] * w; m3 += jm[o + 3] * w;
          m4 += jm[o + 4] * w; m5 += jm[o + 5] * w; m6 += jm[o + 6] * w; m7 += jm[o + 7] * w;
          m8 += jm[o + 8] * w; m9 += jm[o + 9] * w; m10 += jm[o + 10] * w; m11 += jm[o + 11] * w;
        }
        const px = bp[i3], py = bp[i3 + 1], pz = bp[i3 + 2];
        const x = m0 * px + m1 * py + m2 * pz + m3;
        const y = m4 * px + m5 * py + m6 * pz + m7;
        const z = m8 * px + m9 * py + m10 * pz + m11;
        V[vo] = x; V[vo + 1] = y; V[vo + 2] = z;
        if (x < mnx) mnx = x; if (y < mny) mny = y; if (z < mnz) mnz = z;
        if (x > mxx) mxx = x; if (y > mxy) mxy = y; if (z > mxz) mxz = z;

        const nx = bn[i3], ny = bn[i3 + 1], nz = bn[i3 + 2];
        let ox = m0 * nx + m1 * ny + m2 * nz, oy = m4 * nx + m5 * ny + m6 * nz, oz = m8 * nx + m9 * ny + m10 * nz;
        const nl = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
        V[vo + 3] = ox / nl; V[vo + 4] = oy / nl; V[vo + 5] = oz / nl;

        const tx = bt[i4], ty = bt[i4 + 1], tz = bt[i4 + 2];
        ox = m0 * tx + m1 * ty + m2 * tz; oy = m4 * tx + m5 * ty + m6 * tz; oz = m8 * tx + m9 * ty + m10 * tz;
        const tl = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
        V[vo + 8] = ox / tl; V[vo + 9] = oy / tl; V[vo + 10] = oz / tl;
      }
      // невеликий запас: між оновленнями меж поза може «вилізти» за поточний AABB,
      // і GPU-culling зрізав би модель на краю екрана
      const px = (mxx - mnx) * 0.08, py = (mxy - mny) * 0.08, pz = (mxz - mnz) * 0.08;
      part.mesh.min[0] = mnx - px; part.mesh.min[1] = mny - py; part.mesh.min[2] = mnz - pz;
      part.mesh.max[0] = mxx + px; part.mesh.max[1] = mxy + py; part.mesh.max[2] = mxz + pz;
      try { device.queue.writeBuffer(part.prim.gpu.vb, 0, V); } catch (e) { }
      // Межі інстанса оновлює ігровий код (markTransformDirty на акторі) — тут не дублюємо,
      // щоб не робити дві інкрементальні заливки на кадр.
    }

    /* світова позиція кістки (для прив'язки ефектів/звуку) */
    boneWorld(name, out) {
      const nd = this._byName && this._byName.get(name);
      if (!nd) return null;
      const map = this._gmap;
      const g = map.get(nd.id); if (!g) return null;
      mCompose(_tmpA, this.model.pos, this.model.rot, this.model.scale);
      mMul(_tmpC, _tmpA, g);
      out = out || [0, 0, 0];
      out[0] = _tmpC[12]; out[1] = _tmpC[13]; out[2] = _tmpC[14];
      return out;
    }
  }

  const _q0 = [0, 0, 0, 1], _q1 = [0, 0, 0, 1], _q2 = [0, 0, 0, 1];
  const _tmpA = new Float32Array(16), _tmpB = new Float32Array(16), _tmpC = new Float32Array(16);
  const _tmpInv = new Float32Array(16);
  function mMulOff(o, a, bArr, bOff) { // o = a * b, де b лежить у великому масиві зі зсувом
    for (let c = 0; c < 4; c++) {
      const bc = bOff + c * 4, b0 = bArr[bc], b1 = bArr[bc + 1], b2 = bArr[bc + 2], b3 = bArr[bc + 3];
      const oc = c * 4;
      o[oc] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[oc + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[oc + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[oc + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  }

  /* ------------------------------------------------------------------------
     attach(model, assetPath) — прочитати skin+анімації з GLB і зібрати Rig
     для вже імпортованої движком моделі.
     ------------------------------------------------------------------------ */
  async function attach(model, assetPath) {
    const ctx = await loadGLTF(assetPath);
    const json = ctx.json;
    if (!json.skins || !json.skins.length) { devlog('warn', 'HAnim: у ' + assetPath + ' немає skin'); return null; }
    if (!json.animations || !json.animations.length) { devlog('warn', 'HAnim: у ' + assetPath + ' немає анімацій'); return null; }

    // вузли движка за індексом glTF
    const byIdx = new Map(), byName = new Map();
    (function walk(list) {
      for (const nd of list) {
        if (nd.gltfIndex != null) byIdx.set(nd.gltfIndex, nd);
        if (nd.name) byName.set(nd.name, nd);
        if (nd.children) walk(nd.children);
      }
    })(model.nodes || []);

    // меш зі скіном
    let meshIdx = -1;
    for (let i = 0; i < json.nodes.length; i++) { if (json.nodes[i].mesh != null && json.nodes[i].skin != null) { meshIdx = i; break; } }
    if (meshIdx < 0) for (let i = 0; i < json.nodes.length; i++) { if (json.nodes[i].mesh != null) { meshIdx = i; break; } }
    const meshNode = byIdx.get(meshIdx);
    if (!meshNode || !meshNode.prims || !meshNode.prims.length) { devlog('warn', 'HAnim: меш-вузол не знайдено в моделі движка'); return null; }
    const prim = meshNode.prims[0];
    const gprim = json.meshes[json.nodes[meshIdx].mesh].primitives[0];

    const rig = new Rig(model, meshNode, prim);
    rig.mesh = prim.mesh;
    rig.vertCount = prim.mesh.vertices.length / 12;
    rig._byName = byName;
    rig._gmap = new Map();
    rig._gstack = [];
    rig._tmpRoot = new Float32Array(16);

    // ---- скін ----
    const skin = json.skins[json.nodes[meshIdx].skin != null ? json.nodes[meshIdx].skin : 0];
    rig.joints = skin.joints.map(i => byIdx.get(i) || null);
    rig.ibm = skin.inverseBindMatrices != null
      ? (await gltfAccessor(ctx, skin.inverseBindMatrices)).data
      : (function () { const a = new Float32Array(skin.joints.length * 16); for (let j = 0; j < skin.joints.length; j++) mIdent(a.subarray(j * 16, j * 16 + 16)); return a; })();
    rig.jointMat = new Float32Array(skin.joints.length * 12);

    // ---- частини: кожен примітив меша (матеріал) — свої ваги й базова геометрія ----
    async function makePart(engPrim, gp) {
      const n = engPrim.mesh.vertices.length / 12;
      const part = { prim: engPrim, mesh: engPrim.mesh, vertCount: n };
      const jRaw = (await gltfAccessor(ctx, gp.attributes.JOINTS_0)).data;
      const wRaw = (await gltfAccessor(ctx, gp.attributes.WEIGHTS_0)).data;
      part.jIdx = new Uint16Array(n * 4); part.jWgt = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let k = 0; k < 4; k++) { const w = wRaw[i * 4 + k] || 0; s += w; }
        if (s <= 0) { part.jIdx[i * 4] = 0; part.jWgt[i * 4] = 1; continue; }
        for (let k = 0; k < 4; k++) { part.jIdx[i * 4 + k] = jRaw[i * 4 + k] | 0; part.jWgt[i * 4 + k] = (wRaw[i * 4 + k] || 0) / s; }
      }
      const V = engPrim.mesh.vertices;
      part.basePos = new Float32Array(n * 3); part.baseNrm = new Float32Array(n * 3); part.baseTan = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const o = i * 12;
        part.basePos[i * 3] = V[o]; part.basePos[i * 3 + 1] = V[o + 1]; part.basePos[i * 3 + 2] = V[o + 2];
        part.baseNrm[i * 3] = V[o + 3]; part.baseNrm[i * 3 + 1] = V[o + 4]; part.baseNrm[i * 3 + 2] = V[o + 5];
        part.baseTan[i * 4] = V[o + 8]; part.baseTan[i * 4 + 1] = V[o + 9]; part.baseTan[i * 4 + 2] = V[o + 10]; part.baseTan[i * 4 + 3] = V[o + 11];
      }
      return part;
    }
    const gprims = json.meshes[json.nodes[meshIdx].mesh].primitives;
    rig.parts = [];
    for (let i = 0; i < meshNode.prims.length && i < gprims.length; i++) {
      if (!meshNode.prims[i].mesh || !gprims[i].attributes.JOINTS_0) continue;
      rig.parts.push(await makePart(meshNode.prims[i], gprims[i]));
    }
    // сумісність: перша частина — як раніше (rig.mesh, rig.jIdx…)
    Object.assign(rig, { jIdx: rig.parts[0].jIdx, jWgt: rig.parts[0].jWgt, basePos: rig.parts[0].basePos, baseNrm: rig.parts[0].baseNrm, baseTan: rig.parts[0].baseTan });
    const n = rig.vertCount;

    // ---- кліпи ----
    const nodeSet = new Map();   // node.id → engine node (усі, кого чіпають анімації)
    const clipsRaw = [];
    for (const an of json.animations) {
      const tracks = [];
      let dur = 0;
      for (const ch of an.channels) {
        const nd = byIdx.get(ch.target.node);
        if (!nd) continue;
        const path = ch.target.path;
        if (path !== 'translation' && path !== 'rotation' && path !== 'scale') continue;
        const smp = an.samplers[ch.sampler];
        const times = (await gltfAccessor(ctx, smp.input)).data;
        let vals = (await gltfAccessor(ctx, smp.output)).data;
        const comps = path === 'rotation' ? 4 : 3;
        if (smp.interpolation === 'CUBICSPLINE') { // беремо лише самі значення (без тангенсів)
          const out = new Float32Array(times.length * comps);
          for (let i = 0; i < times.length; i++) for (let c = 0; c < comps; c++) out[i * comps + c] = vals[(i * 3 + 1) * comps + c];
          vals = out;
        }
        nodeSet.set(nd.id, nd);
        tracks.push({
          nodeId: nd.id, path: path === 'translation' ? PATH_T : path === 'rotation' ? PATH_R : PATH_S,
          comps, times, values: vals, step: smp.interpolation === 'STEP', hint: 0, slot: -1, off: 0,
        });
        if (times.length) dur = Math.max(dur, times[times.length - 1]);
      }
      clipsRaw.push({ name: an.name || ('clip' + clipsRaw.length), dur: dur || 0.001, tracks });
    }

    rig.nodes = [...nodeSet.values()];
    rig.nodes.forEach((nd, i) => rig.slotOf.set(nd.id, i));
    const N = rig.nodes.length;
    rig.base = new Float32Array(N * 10);
    for (let i = 0; i < N; i++) {
      const nd = rig.nodes[i], o = i * 10;
      rig.base[o] = nd.pos[0]; rig.base[o + 1] = nd.pos[1]; rig.base[o + 2] = nd.pos[2];
      rig.base[o + 3] = nd.rot[0]; rig.base[o + 4] = nd.rot[1]; rig.base[o + 5] = nd.rot[2]; rig.base[o + 6] = nd.rot[3];
      rig.base[o + 7] = nd.scale[0]; rig.base[o + 8] = nd.scale[1]; rig.base[o + 9] = nd.scale[2];
    }
    rig.pose = new Float32Array(N * 10);
    rig.poseA = new Float32Array(N * 10);
    rig.poseB = new Float32Array(N * 10);

    for (const c of clipsRaw) {
      for (const tr of c.tracks) {
        tr.slot = rig.slotOf.get(tr.nodeId);
        tr.off = tr.path === PATH_T ? 0 : tr.path === PATH_R ? 3 : 7;
      }
      c.tracks = c.tracks.filter(t => t.slot != null && t.slot >= 0);
      rig.clips.push(c);
      rig.byName.set(c.name, c);
    }

    // bind-габарити (до першого скінінгу) — потрібні для визначення «переду» моделі
    rig.bindMin = prim.mesh.min.slice();
    rig.bindMax = prim.mesh.max.slice();

    // ---- калібрування одиниць скіна ----
    // Рахуємо матриці в поточній (rest) позі й дивимось на масштаб деформації.
    // Беремо медіану по КІСТКАХ, які реально мають вагу — так поза не впливає.
    rig.postScale = 1;
    rig.skin();
    const used = new Set();
    for (const part of rig.parts) for (let i = 0; i < part.vertCount * 4; i++) if (part.jWgt[i] > 0.001) used.add(part.jIdx[i]);
    const lens = [];
    for (const j of used) {
      const o = j * 12;
      const L = Math.hypot(rig.jointMat[o], rig.jointMat[o + 4], rig.jointMat[o + 8]);
      if (isFinite(L) && L > 1e-9) lens.push(L);
    }
    if (lens.length > 2) {
      lens.sort((a, b) => a - b);
      const med = lens[lens.length >> 1];
      if (isFinite(med) && med > 1e-6 && Math.abs(med - 1) > 0.02) {
        rig.postScale = 1 / med;
        devlog('info', 'HAnim: одиниці скіна ×' + med.toFixed(3) + ' — компенсовано (postScale ' + rig.postScale.toFixed(5) + ')');
      }
    }
    rig.skin();

    devlog('ok', 'HAnim: ' + assetPath + ' — ' + rig.clips.length + ' кліпів, ' +
      rig.joints.length + ' кісток, ' + n + ' вершин');
    return rig;
  }

  /* ------------------------------------------------------------------------
     МОРФ-АНІМАЦІЯ (blend shapes). Частина моделей із Sketchfab експортується не
     скелетом, а «запеченими» позами: N морф-цілей + доріжка ваг. Движок морфи
     теж ігнорує, тож рахуємо їх тут: у кожен момент ненульових ваг зазвичай дві,
     тому кадр коштує ~2 проходи по вершинах.
     ------------------------------------------------------------------------ */
  class MorphRig {
    constructor(model, node, prim) {
      this.model = model; this.node = node; this.prim = prim;
      this.mesh = prim.mesh;
      this.time = 0; this.speed = 1; this.dur = 1;
      this.enabled = true;
      this.fps = 30;            // частота перерахунку вершин
      this._acc = 0;
      this._lastW = null;
    }
    // ваги у момент t: змішуємо два сусідні ключі (у кожному — лише кілька ненульових)
    _weightsAt(t) {
      const times = this.times, n = times.length;
      let i = 0;
      if (t <= times[0]) i = 0;
      else if (t >= times[n - 1]) i = n - 2;
      else { while (i < n - 2 && times[i + 1] < t) i++; }
      const t0 = times[i], t1 = times[Math.min(i + 1, n - 1)];
      const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      return [this.keys[i], 1 - f, this.keys[Math.min(i + 1, n - 1)], f];
    }
    update(dt, force) {
      if (!this.enabled) return;
      this.time = (this.time + dt * this.speed) % this.dur;
      this._acc += dt;
      if (!force && this._acc < 1 / this.fps) return;
      this._acc = 0;
      this.apply();
    }
    apply() {
      const [k0, w0, k1, w1] = this._weightsAt(this.time);
      const V = this.mesh.vertices, base = this.base, n = this.vertCount;
      // 1) базова поза
      for (let i = 0; i < n; i++) {
        const o = i * 12, b = i * 3;
        V[o] = base[b]; V[o + 1] = base[b + 1]; V[o + 2] = base[b + 2];
      }
      // 2) внесок ненульових цілей
      const addKey = (key, kw) => {
        if (kw <= 0.0005 || !key) return;
        for (let e = 0; e < key.length; e += 2) {
          const w = key[e + 1] * kw;
          if (w <= 0.0005) continue;
          const T = this.targets[key[e]];
          if (!T) continue;
          for (let i = 0; i < n; i++) {
            const o = i * 12, b = i * 3;
            V[o] += T[b] * w; V[o + 1] += T[b + 1] * w; V[o + 2] += T[b + 2] * w;
          }
        }
      };
      addKey(k0, w0); addKey(k1, w1);
      // межі (для culling) — по 32-й вершині, точності вистачає
      let mnx = 1e30, mny = 1e30, mnz = 1e30, mxx = -1e30, mxy = -1e30, mxz = -1e30;
      for (let i = 0; i < n; i += 32) {
        const o = i * 12, x = V[o], y = V[o + 1], z = V[o + 2];
        if (x < mnx) mnx = x; if (y < mny) mny = y; if (z < mnz) mnz = z;
        if (x > mxx) mxx = x; if (y > mxy) mxy = y; if (z > mxz) mxz = z;
      }
      const px = (mxx - mnx) * 0.06, py = (mxy - mny) * 0.06, pz = (mxz - mnz) * 0.06;
      this.mesh.min[0] = mnx - px; this.mesh.min[1] = mny - py; this.mesh.min[2] = mnz - pz;
      this.mesh.max[0] = mxx + px; this.mesh.max[1] = mxy + py; this.mesh.max[2] = mxz + pz;
      try { device.queue.writeBuffer(this.prim.gpu.vb, 0, V); } catch (e) { }
    }
  }

  async function attachMorph(model, assetPath) {
    const ctx = await loadGLTF(assetPath);
    const json = ctx.json;
    let meshIdx = -1;
    for (let i = 0; i < json.nodes.length; i++) if (json.nodes[i].mesh != null) { meshIdx = i; break; }
    if (meshIdx < 0) return null;
    const gprim = json.meshes[json.nodes[meshIdx].mesh].primitives[0];
    if (!gprim.targets || !gprim.targets.length) { devlog('warn', 'HAnim: у ' + assetPath + ' немає морф-цілей'); return null; }
    if (!json.animations || !json.animations.length) { devlog('warn', 'HAnim: у ' + assetPath + ' немає доріжки ваг'); return null; }

    let node = null;
    (function walk(list) { for (const nd of list) { if (nd.gltfIndex === meshIdx) node = nd; if (nd.children) walk(nd.children); } })(model.nodes || []);
    if (!node || !node.prims || !node.prims.length) return null;

    const rig = new MorphRig(model, node, node.prims[0]);
    const n = rig.vertCount = rig.mesh.vertices.length / 12;
    rig.base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = i * 12, b = i * 3;
      rig.base[b] = rig.mesh.vertices[o]; rig.base[b + 1] = rig.mesh.vertices[o + 1]; rig.base[b + 2] = rig.mesh.vertices[o + 2];
    }
    rig.targets = [];
    for (const t of gprim.targets) {
      rig.targets.push(t.POSITION != null ? (await gltfAccessor(ctx, t.POSITION)).data : null);
    }
    // доріжка ваг
    const anim = json.animations.find(a => a.channels.some(c => c.target.path === 'weights')) || json.animations[0];
    const ch = anim.channels.find(c => c.target.path === 'weights');
    const smp = anim.samplers[ch.sampler];
    rig.times = (await gltfAccessor(ctx, smp.input)).data;
    const vals = (await gltfAccessor(ctx, smp.output)).data;
    const nT = rig.targets.length, nK = rig.times.length;
    // на кожен ключ лишаємо тільки ненульові ваги: [idx, w, idx, w, …]
    rig.keys = [];
    for (let k = 0; k < nK; k++) {
      const row = [];
      for (let j = 0; j < nT; j++) {
        const w = vals[k * nT + j];
        if (w > 0.0008) { row.push(j, w); }
      }
      rig.keys.push(row);
    }
    rig.dur = rig.times[nK - 1] || 1;
    rig.apply();
    devlog('ok', 'HAnim(morph): ' + assetPath + ' — ' + nT + ' цілей, ' + nK + ' ключів, ' +
      rig.dur.toFixed(2) + ' с, ' + n + ' вершин');
    return rig;
  }

  window.HAnim = { attach, attachMorph, Rig, MorphRig };
})();
