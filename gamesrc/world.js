/* ТРЕТЬЯ ОПЦИЯ — світ: статичні колізії (AABB з рівня), земля (терен), двері. */
'use strict';
(function () {
  const TO = window.TO;
  const CELL = 2.0;

  const World = TO.World = {
    boxes: [], grid: new Map(), terrain: null, doors: [], interact: [],

    init(level) {
      this.boxes = level.colliders.map(b => ({ x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5] }));
      this.grid.clear();
      for (const b of this.boxes) this._index(b);
      this.terrain = actors.find(a => a.terrain && a.terrain.heights) || null;
      // без терену «земля» — floorY рівня (інтер'єр із підвалом: -50, підлоги — колайдери-плити)
      this.floorY = level.floorY == null ? 0 : level.floorY;
      this.doors = (level.doors || []).map(d => this._door(d)).filter(Boolean);
      // подвійні двері: стулки відчиняються разом (def.pair — ім'я другої стулки)
      for (const d of this.doors) if (d.def.pair) d.pair = this.doors.find(o => o.name === d.def.pair) || null;
    },
    _key(i, j) { return i * 65536 + j; },
    _index(b) {
      for (let i = Math.floor(b.x0 / CELL); i <= Math.floor(b.x1 / CELL); i++)
        for (let j = Math.floor(b.z0 / CELL); j <= Math.floor(b.z1 / CELL); j++) {
          const k = this._key(i, j); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
        }
    },
    near(x, z, r, out) {
      out.length = 0; const seen = this._seen || (this._seen = new Set()); seen.clear();
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
        for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
          const a = this.grid.get(this._key(i, j)); if (!a) continue;
          for (const b of a) if (!seen.has(b)) { seen.add(b); out.push(b); }
        }
      return out;
    },

    terrainH(x, z) {
      const t = this.terrain; if (!t) return this.floorY || 0;
      return terrainHeightLocal(t.terrain, x - t.pos[0], z - t.pos[2]) + t.pos[1];
    },
    // Найвища опора під колом (x,z,r) не вища за feet+step.
    ground(x, z, r, feet, step) {
      let g = this.terrainH(x, z);
      for (const b of this.near(x, z, r, _cand)) {
        if (x + r * 0.6 < b.x0 || x - r * 0.6 > b.x1 || z + r * 0.6 < b.z0 || z - r * 0.6 > b.z1) continue;
        if (b.y1 <= feet + step && b.y1 > g) g = b.y1;
      }
      return g;
    },
    // Виштовхування кола з перешкод, що перетинають висоту тіла [feet+step, feet+height].
    collide(p, r, feet, step, height) {
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const b of this.near(p[0], p[2], r, _cand)) {
          if (b.y1 <= feet + step || b.y0 >= feet + height) continue;
          const cx = TO.clamp(p[0], b.x0, b.x1), cz = TO.clamp(p[2], b.z0, b.z1);
          let dx = p[0] - cx, dz = p[2] - cz; const d2 = dx * dx + dz * dz;
          if (d2 >= r * r) continue;
          if (d2 > 1e-10) { const d = Math.sqrt(d2); p[0] = cx + dx / d * r; p[2] = cz + dz / d * r; }
          else {   // центр усередині коробки — виштовхуємо по найкоротшій осі
            const l = p[0] - b.x0, rr = b.x1 - p[0], n = p[2] - b.z0, f = b.z1 - p[2], m = Math.min(l, rr, n, f);
            if (m === l) p[0] = b.x0 - r; else if (m === rr) p[0] = b.x1 + r; else if (m === n) p[2] = b.z0 - r; else p[2] = b.z1 + r;
          }
          moved = true;
        }
        for (const d of this.doors) moved = d.pushOut(p, r) || moved;
        if (!moved) break;
      }
    },

    /* ---- двері: актор з початком на петлі; відчиняються на ±90° у бік swing */
    _door(d) {
      const a = TO.actor(d.actor); if (!a) { devlog('warn', 'дверь не найдена: ' + d.actor); return null; }
      const n = d.axis === 'x' ? [0, -d.swing] : [d.swing, 0];      // бік відчинення в площині рушія (x,z)
      const dirAt = (yaw) => [Math.cos(yaw), -Math.sin(yaw)];
      const t = dirAt(d.yaw0 + Math.PI / 2);
      const sign = (t[0] * n[0] + t[1] * n[1]) > 0 ? 1 : -1;
      const door = {
        actor: a, def: d, hinge: d.hinge, yaw0: d.yaw0, w: d.width, sign, open: 0, target: 0, locked: !!d.locked,
        name: d.actor,
        yaw() { return this.yaw0 + this.sign * this.open * Math.PI * 0.5; },
        center() { const v = dirAt(this.yaw()); return [this.hinge[0] + v[0] * this.w * 0.5, this.hinge[1] + 1.0, this.hinge[2] + v[1] * this.w * 0.5]; },
        toggle() { if (this.locked) return false; this.target = this.target > 0.5 ? 0 : 1; if (this.pair) this.pair.target = this.target; return true; },
        update(dt) {
          if (Math.abs(this.open - this.target) < 1e-4) return;
          const sp = 2.8;          // ≈0.35 с на відчинення / зачинення — темп Outlast (погоня збалансована під нього)
          this.open += TO.clamp(this.target - this.open, -sp * dt, sp * dt);
          // hold — стулку тягнуть «на себе», а гравець ще в прорізі: не обганяє його (body.js)
          if (this.hold != null && this.target < this.open + 1e-3) this.open = Math.max(this.open, Math.min(1, this.hold));
          a.rot = TO.qyaw(this.yaw()); markTransformDirty(a);
          /* полотно ніколи не зупиняється: якщо йде на гравця — плавно відсуває його (зі стінами); якщо відсунути
             нікуди (стіна позаду) — проходить крізь, не затискаючи капсулу між полотном і стіною (камера не тремтить) */
          const P = TO.Player;
          if (P && P.pos && !P.noclip && P.pos[1] < this.hinge[1] + 2.2 && P.pos[1] > this.hinge[1] - 1.8) {
            const R = (TO.PCFG && TO.PCFG.radius || 0.27) + 0.03, g = this.gap(P.pos);
            if (g.d < R && !this.ghost) {
              const q = [P.pos[0] + g.n[0] * (R - g.d), P.pos[1], P.pos[2] + g.n[1] * (R - g.d)];
              this.ghost = true;                        // стіни — так, це полотно — ні
              TO.World.collide(q, TO.PCFG.radius, P.pos[1], TO.PCFG.step, TO.PCFG.height);
              if (this.gap(q).d >= R - 0.015) { P.pos[0] = q[0]; P.pos[2] = q[2]; this.ghost = false; }
            }
          }
        },
        gap(p) {            // відстань від точки до полотна й нормаль від полотна до точки
          const v = dirAt(this.yaw()), hx = this.hinge[0], hz = this.hinge[2];
          const t2 = TO.clamp((p[0] - hx) * v[0] + (p[2] - hz) * v[1], 0, this.w);
          const dx = p[0] - hx - v[0] * t2, dz = p[2] - hz - v[1] * t2, d = Math.hypot(dx, dz);
          return { d, n: d > 1e-6 ? [dx / d, dz / d] : [-v[1], v[0]] };
        },
        pushOut(p, r) {     // коло проти відрізка полотна
          if (this.ghost) {   // полотно пройшло крізь гравця — не виштовхує, доки не розійдуться
            if (this.gap(p).d > r + 0.08) this.ghost = false;
            return false;
          }
          const v = dirAt(this.yaw()); const hx = this.hinge[0], hz = this.hinge[2];
          const t2 = TO.clamp((p[0] - hx) * v[0] + (p[2] - hz) * v[1], 0, this.w);
          const cx = hx + v[0] * t2, cz = hz + v[1] * t2; const R = r + 0.03;
          const dx = p[0] - cx, dz = p[2] - cz, d2 = dx * dx + dz * dz;
          if (d2 >= R * R || d2 < 1e-10) return false;
          const dd = Math.sqrt(d2); p[0] = cx + dx / dd * R; p[2] = cz + dz / dd * R; return true;
        },
      };
      a.movable = true;
      // Двері — пласке полотно: капсульні AO/тінь (для машин і персонажів) їм не потрібні, а кожна капсула
      // — це цикл з acos/asin у КОЖНОМУ пікселі екрана (7 дверей інтер'єру з'їдали ~6 мс GPU на кадр).
      a.capsule = false;
      return door;
    },
    update(dt) { for (const d of this.doors) d.update(dt); },

    /* ---- ціль погляду: найближчі двері / предмет у межах досяжності */
    pick(eye, f, reach) {
      let best = null, bestD = reach;
      const test = (obj, c, rad) => {
        const ox = c[0] - eye[0], oy = c[1] - eye[1], oz = c[2] - eye[2];
        const t = ox * f[0] + oy * f[1] + oz * f[2];
        if (t < 0 || t > bestD) return;
        const px = ox - f[0] * t, py = oy - f[1] * t, pz = oz - f[2] * t;
        if (px * px + py * py + pz * pz < rad * rad) { best = obj; bestD = t; }
      };
      // двері — лише зблизька (≤1.45 м до середини полотна): рука дістає ручку одразу, як в Outlast, без довгого підходу
      for (const d of this.doors) { const c = d.center(); if (Math.hypot(c[0] - eye[0], c[2] - eye[2]) <= 1.45) test(d, c, 0.55); }
      for (const it of this.interact) if (it.enabled !== false) test(it, it.pos, it.r || 0.35);
      return best;
    },
  };
  const _cand = [];
})();
