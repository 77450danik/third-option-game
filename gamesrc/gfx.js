/* ТРЕТЬЯ ОПЦИЯ — пауза (Esc) і налаштування графіки. Вибір живе в localStorage 'to.gfx' і накладається
   після кожного завантаження сцени (сцена має власні налаштування рендеру й перетирала б вибір гравця). */
'use strict';
(function () {
  const TO = window.TO;
  const KEY = 'to.gfx';
  const DEF = { aa: 'msaa4', scale: 1, ssr: true, gtao: true, cs: true, lamps: 'high', sens: 1, fps: false, cap: 0 };
  const OPTS = [
    { k: 'aa', label: 'Сглаживание', v: [['msaa4', 'MSAA 4×'], ['smaa', 'SMAA'], ['cmaa2', 'CMAA2'], ['fxaa', 'FXAA'], ['tsr', 'TSR'], ['off', 'Выкл']] },
    { k: 'scale', label: 'Разрешение', v: [[1, '100%'], [0.85, '85%'], [0.75, '75%'], [0.67, '67%']] },
    { k: 'cap', label: 'Лимит FPS', v: [[0, 'Нет'], [60, '60'], [45, '45'], [30, '30']] },
    { k: 'lamps', label: 'Тени ламп', v: [['ultra', 'Ультра'], ['high', 'Высокие'], ['medium', 'Средние'], ['low', 'Низкие'], ['off', 'Выкл']] },
    { k: 'ssr', label: 'Отражения', v: [[true, 'Вкл'], [false, 'Выкл']] },
    { k: 'gtao', label: 'Затенение (AO)', v: [[true, 'Вкл'], [false, 'Выкл']] },
    { k: 'cs', label: 'Контактные тени', v: [[true, 'Вкл'], [false, 'Выкл']] },
    { k: 'sens', label: 'Мышь', v: [[0.6, '0.6'], [0.8, '0.8'], [1, '1.0'], [1.3, '1.3'], [1.7, '1.7']] },
    { k: 'fps', label: 'Счётчик FPS', v: [[true, 'Вкл'], [false, 'Выкл']] },
  ];
  const load = () => { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); } };
  const save = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { } };
  const call = (f, ...a) => { try { if (typeof window[f] === 'function') return window[f](...a); } catch (e) { devlog('warn', 'gfx ' + f + ': ' + ((e && e.message) || e)); } };

  const Gfx = TO.Gfx = {
    cfg: load(), open: false,
    apply() {
      const c = this.cfg;
      // MSAA 4× — апаратне + FXAA поверх (як було); SMAA / CMAA2 / FXAA — без MSAA, лише пост-згладжування
      if (c.aa === 'tsr') { call('setAAMode', 'tsr'); call('setPostAA', 'off'); }
      else {
        call('setAAMode', 'msaa'); call('setMSAA', c.aa === 'msaa4' ? 4 : 1);
        call('setPostAA', c.aa === 'msaa4' ? 'fxaa' : (c.aa === 'off' ? 'off' : c.aa));
      }
      // масштаб: у MSAA — пряме розтягування, у TSR — внутрішня роздільність апскейлера
      call('setRenderScale', c.aa === 'tsr' ? 1 : c.scale);
      call('setTsrScale', Math.max(0.55, c.scale), true);
      call('setLocalShadowQuality', c.lamps);
      call('setSSR', c.ssr); call('setGTAO', c.gtao); call('setContactShadows', c.cs);
      TO.Input.sens = 0.0022 * c.sens;
      window.__fpsCap = c.cap | 0;   // ліміт FPS (рушій пропускає rAF): ноутбук не доходить до тротлінгу
      if (TO.Game) { TO.Game.fpsOn = c.fps || /[?&]fps=1/.test(location.search); const el = TO.UI.el && TO.UI.el['to-fps']; if (el) el.classList.toggle('on', TO.Game.fpsOn); }
    },
    set(k, v) { this.cfg[k] = v; save(this.cfg); this.apply(); this.render(); },

    build() {
      if (this.el) return;
      const el = this.el = document.createElement('div'); el.id = 'to-pause';
      el.innerHTML = '<div class="p-col"><button class="p-go">Продолжить</button><div class="p-rows"></div></div>';
      document.body.appendChild(el);
      el.querySelector('.p-go').addEventListener('click', () => this.close());
      el.addEventListener('mousedown', (e) => e.stopPropagation());   // клік по меню не захоплює мишу
      this.render();
    },
    render() {
      if (!this.el) return;
      const c = this.cfg;
      this.el.querySelector('.p-rows').innerHTML = OPTS.map(o =>
        '<div class="p-row"><span class="p-l">' + o.label + '</span><span class="p-v">' +
        o.v.map(([val, t]) => '<button data-k="' + o.k + '" data-i="' + o.v.findIndex(x => x[0] === val) + '"' + (c[o.k] === val ? ' class="on"' : '') + '>' + t + '</button>').join('') +
        '</span></div>').join('');
      for (const b of this.el.querySelectorAll('.p-v button')) b.addEventListener('click', () => { const o = OPTS.find(x => x.k === b.dataset.k); this.set(o.k, o.v[+b.dataset.i][0]); });
    },
    show() {
      this.build(); this.open = true; this.el.classList.add('on');
      TO.Input.uiMode = true; this._frz = TO.Player.frozen; TO.Player.frozen = true;
      TO.UI.lockHint(false);
    },
    close() {
      if (!this.open) return;
      this.open = false; this.el.classList.remove('on');
      TO.Input.uiMode = false; TO.Player.frozen = !!this._frz;
      TO.Input.lock();
    },
    install() {
      // Esc у грі: браузер сам відпускає мишу → відкриваємо паузу (не в головному меню, не в телефоні)
      document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement) return;
        if (this.open || TO.Input.uiMode) return;
        const menu = document.getElementById('to-menu');
        if (menu && menu.classList.contains('on')) return;
        if (!TO.Game || !TO.Game.level) return;
        this.show();
      });
    },
  };
})();
