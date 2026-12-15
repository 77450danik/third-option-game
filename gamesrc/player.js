/* ТРЕТЬЯ ОПЦИЯ — гравець від першої особи: рух, колізії, сходинки, погляд, взаємодія. */
'use strict';
(function () {
  const TO = window.TO;
  const C = TO.PCFG = {
    eye: 1.66, eyeCrouch: 1.05, height: 1.78, radius: 0.27, step: 0.36,
    walk: 2.7, sprint: 4.9, crouch: 1.3, accel: 14, friction: 12, gravity: 19, reach: 2.1,
  };
  const P = TO.Player = {
    pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, pitch: 0, crouch: 0, onGround: true,
    bob: 0, bobA: 0, eyeY: C.eye, frozen: false, noclip: false, look: null,

    spawn(s) {
      this.pos = s.pos.slice(); this.yaw = s.yaw || 0; this.pitch = 0; this.vel = [0, 0, 0];
      this.pos[1] = TO.World.ground(this.pos[0], this.pos[2], C.radius, this.pos[1] + 2, 3);
    },
    eye() { return [this.pos[0], this.pos[1] + this.eyeY, this.pos[2]]; },

    update(dt) {
      const I = TO.Input;
      if (!this.frozen && I.locked) {
        this.yaw -= I.dx * I.sens; this.pitch = TO.clamp(this.pitch - I.dy * I.sens, -1.45, 1.45);
      }
      if (this.noclip) return this._fly(dt);
      let mx = 0, mz = 0;
      if (!this.frozen) {
        mx = (I.keys.KeyD ? 1 : 0) - (I.keys.KeyA ? 1 : 0);
        mz = (I.keys.KeyW ? 1 : 0) - (I.keys.KeyS ? 1 : 0);
      }
      const l = Math.hypot(mx, mz); if (l) { mx /= l; mz /= l; }
      const wantCrouch = !this.frozen && !!I.keys.KeyC;
      this.crouch = TO.damp(this.crouch, wantCrouch ? 1 : 0, 12, dt);
      const sprint = !wantCrouch && !!(I.keys.ShiftLeft || I.keys.ShiftRight) && mz > 0.2;
      const sp = wantCrouch ? C.crouch : sprint ? C.sprint : C.walk;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      const wx = (-s * mz + c * mx) * sp, wz = (-c * mz - s * mx) * sp;
      const k = 1 - Math.exp(-(l ? C.accel : C.friction) * dt);
      this.vel[0] = TO.lerp(this.vel[0], wx, k); this.vel[2] = TO.lerp(this.vel[2], wz, k);

      // горизонталь у кілька підкроків (без тунелювання крізь тонкі стіни)
      const n = Math.max(1, Math.ceil(Math.hypot(this.vel[0], this.vel[2]) * dt / (C.radius * 0.5)));
      const h = C.height - this.crouch * (C.height - 1.2);
      for (let i = 0; i < n; i++) {
        const px = this.pos[0], pz = this.pos[2];
        this.pos[0] += this.vel[0] * dt / n; this.pos[2] += this.vel[2] * dt / n;
        TO.World.collide(this.pos, C.radius, this.pos[1], C.step, h);
        if (i === n - 1) { // втрата швидкості об стіну
          const ex = this.pos[0] - (px + this.vel[0] * dt / n), ez = this.pos[2] - (pz + this.vel[2] * dt / n);
          if (Math.abs(ex) > 1e-4) this.vel[0] *= 0.35; if (Math.abs(ez) > 1e-4) this.vel[2] *= 0.35;
        }
      }
      // вертикаль: земля / сходинки / падіння
      const g = TO.World.ground(this.pos[0], this.pos[2], C.radius, this.pos[1], C.step);
      if (this.pos[1] - g < 0.04 && this.vel[1] <= 0) {
        // плавний підйом на сходинку замість ривка
        this.pos[1] = g > this.pos[1] ? TO.damp(this.pos[1], g, 18, dt) : g;
        if (Math.abs(this.pos[1] - g) < 0.01) this.pos[1] = g;
        this.vel[1] = 0; this.onGround = true;
      } else if (g > this.pos[1]) {
        this.pos[1] = TO.damp(this.pos[1], g, 18, dt); this.vel[1] = 0; this.onGround = true;
      } else {
        this.vel[1] -= C.gravity * dt; this.pos[1] += this.vel[1] * dt;
        if (this.pos[1] <= g) { this.pos[1] = g; this.vel[1] = 0; this.onGround = true; } else this.onGround = false;
      }
      // покачування голови
      const spd = Math.hypot(this.vel[0], this.vel[2]);
      this.bobA = TO.damp(this.bobA, this.onGround ? TO.clamp(spd / C.sprint, 0, 1) : 0, 8, dt);
      this.bob += dt * (1.6 + spd * 1.55);
      this.eyeY = TO.lerp(C.eye, C.eyeCrouch, this.crouch);
      if (this.onGround && spd > 0.6) {
        this._stepT = (this._stepT || 0) + dt * spd / (sprint ? 1.35 : 0.95);
        if (this._stepT > 1) { this._stepT -= 1; TO.Game && TO.Game.footstep && TO.Game.footstep(sprint); }
      }
    },
    _fly(dt) {
      const I = TO.Input, f = TO.fwd(this.yaw, this.pitch);
      const r = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
      const sp = (I.keys.ShiftLeft ? 18 : 5) * dt;
      const mz = (I.keys.KeyW ? 1 : 0) - (I.keys.KeyS ? 1 : 0), mx = (I.keys.KeyD ? 1 : 0) - (I.keys.KeyA ? 1 : 0);
      const my = (I.keys.KeyE ? 1 : 0) - (I.keys.KeyQ ? 1 : 0);
      for (let k = 0; k < 3; k++) this.pos[k] += (f[k] * mz + r[k] * mx) * sp + (k === 1 ? my * sp : 0);
    },
    applyCamera() {
      const ca = getCamActor(); if (!ca) return;
      const e = this.eye();
      const by = Math.sin(this.bob * 2) * 0.028 * this.bobA, bx = Math.cos(this.bob) * 0.022 * this.bobA;
      ca.pos[0] = e[0] + Math.cos(this.yaw) * bx; ca.pos[1] = e[1] + by; ca.pos[2] = e[2] - Math.sin(this.yaw) * bx;
      ca.rot = Q.mul(Q.axisAngle([0, 1, 0], this.yaw), Q.axisAngle([1, 0, 0], this.pitch));
      cam.yaw = this.yaw; cam.pitch = this.pitch;
      TO.Audio.listener(ca.pos, TO.fwd(this.yaw, this.pitch));
    },
  };
})();
