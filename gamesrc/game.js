/* ТРЕТЬЯ ОПЦИЯ — головний цикл. Сюжет глав підключається окремо (story_*.js). */
'use strict';
(function () {
  const TO = window.TO;
  const G = TO.Game = { t: 0, level: null, hot: null, fpsOn: /[?&]fps=1/.test(location.search), _fa: 0, _fn: 0, _fps: 0 };

  G.footstep = function () { };   // звук кроків — після підбору семплів

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (G._last || now)) / 1000) || 0.016;
    G._last = now; G.t += dt;
    const I = TO.Input, P = TO.Player;
    if (selectedId != null) selectedId = null;   // у грі нічого не «вибирається», як у редакторі (жодного підсвічування)

    if (I.hit('F8')) { P.noclip = !P.noclip; TO.UI.sub('', P.noclip ? 'Свободная камера' : 'Обычный режим', 1.2); }
    if (I.hit('F3')) { G.fpsOn = !G.fpsOn; TO.UI.el['to-fps'].classList.toggle('on', G.fpsOn); }

    P.update(dt);
    TO.World.update(dt);

    // ціль погляду й взаємодія
    const eye = P.eye(), f = TO.fwd(P.yaw, P.pitch);
    const hot = P.frozen ? null : TO.World.pick(eye, f, TO.PCFG.reach);
    G.hot = hot;
    if (hot && hot.toggle) TO.UI.prompt('E', hot.open > 0.5 || hot.target > 0.5 ? 'Закрыть' : 'Открыть');
    else if (hot && hot.label) TO.UI.prompt('E', hot.label);
    else TO.UI.prompt('', '');
    if (hot && I.hit('KeyE') && !(TO.Body && (TO.Body.lock || TO.Body.act))) {
      const body = TO.Body && TO.Body.rig && !P.noclip ? TO.Body : null;
      if (hot.toggle) {
        const c = hot.center ? hot.center() : null;
        const front = /front/i.test(hot.name || '');
        const opening = hot.target < 0.5;
        // двері як в Outlast: відчинити — рука штовхає на ходу; зачинити — камера на пів секунди до дверей, рука захлопує
        const go = () => {
          if (hot.toggle()) { TO.Sfx && TO.Sfx.door(c, { open: hot.target > 0.5, front, closeIn: hot.open / 2.8 }); }
          else { TO.UI.sub('', 'Заперто', 1.2); TO.Sfx && TO.Sfx.door(c, { locked: true }); }
        };
        // гравець стає перед ручкою, кисть лягає на неї — і лише тоді go(): провернути / потягнути / «Заперто»
        if (body) body.doorAct(hot, hot.locked ? 'locked' : opening ? 'open' : 'close', go);
        else go();
      }
      else if (hot.use) {
        // рука тягнеться до предмета (ключі, документи, шухляди, клавіатура сейфа, шафка…)
        if (body && hot.pos) body.use(hot);   // кисть під предмет: щіпка / кнопка / гачок / у долоню
        hot.use();
      }
    }
    if (G.story && G.story.update) G.story.update(dt);

    P.applyCamera();
    if (TO.Body) TO.Body.tick(dt);   // тіло від першої особи: камера — в голові персонажа
    if (G.cine) G.cine(dt);   // кат-сцена: камера сюжету поверх гравця
    TO.UI.tick(dt);
    // лічильник — НАМАЛЬОВАНІ кадри (з лімітом FPS рушій пропускає частину rAF; window.__fpsCapLast — мітка останнього)
    if (G.fpsOn) {
      if (window.__fpsCapLast !== G._lastDraw) { G._lastDraw = window.__fpsCapLast; G._fn++; }
      if (!G._fa) { G._fa = now; G._fn = 0; }
      else if (now - G._fa > 500) {
        G._fps = G._fn * 1000 / (now - G._fa); G._fa = now; G._fn = 0;
        TO.UI.el['to-fps'].textContent = G._fps.toFixed(0) + ' fps\n' + P.pos.map(v => v.toFixed(1)).join(' ');
      }
    }
    requestRender();
    I.endFrame();
  }

  window.TOGame = {
    async start(level) {
      try { hideLoading(); } catch (e) { }
      document.body.classList.add('in-project');
      selectedId = null;
      G.level = level;
      TO.UI.build();
      TO.Input.install();
      TO.World.init(level);
      const sp = /[?&]spawn=([-\d.]+),([-\d.]+)(?:,([-\d.]+))?/.exec(location.search);
      TO.Player.spawn(sp ? { pos: [+sp[1], 5, +sp[2]], yaw: sp[3] ? +sp[3] * Math.PI / 180 : 0 } : level.spawn);
      cam.fov = 70 * Math.PI / 180;
      try { window.__setPost && window.__setPost({ grain: 0.03, grainSize: 1.2 }); } catch (e) { }
      try { window.__releaseEnvSource && window.__releaseEnvSource(); } catch (e) { }
      if (G.fpsOn) TO.UI.el['to-fps'].classList.add('on');
      TO.Gfx.install(); TO.Gfx.apply();   // налаштування графіки гравця — поверх налаштувань сцени
      TO.Player.applyCamera(); updateCameraMatrices(); requestRender();
      TO.UI.lockHint(true);
      if (TO.Body && !window.__lmBakeMode) TO.Body.ensure();
      requestAnimationFrame(frame);
      // для автоматичних прогонів
      window.__to = { G, P: TO.Player, W: TO.World, I: TO.Input };
    },
    /* Інший рівень у ТІЙ САМІЙ сторінці (сцену вже замінено enterProject): колізії, двері, точки.
       Інтерфейс, ввід і цикл кадрів лишаються ті самі — start() вдруге не викликається. */
    swapLevel(level, spawn) {
      G.level = level;
      TO.World.interact.length = 0;
      TO.World.init(level);
      TO.Player.spawn(spawn || level.spawn);
      cam.fov = 70 * Math.PI / 180;
      try { window.__setPost && window.__setPost({ grain: 0.03, grainSize: 1.2 }); } catch (e) { }
      try { window.__releaseEnvSource && window.__releaseEnvSource(); } catch (e) { }
      TO.Gfx.apply();
      TO.Player.applyCamera(); updateCameraMatrices(); requestRender();
      window.__to = { G, P: TO.Player, W: TO.World, I: TO.Input };
      if (TO.Body) { TO.Body.drop(); TO.Body.ensure(); }   // нова сцена — тіло заново (старе пішло разом зі сценою)
    },
  };
})();
