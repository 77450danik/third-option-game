/* ============================================================================
   ТРЕТЬЯ ОПЦИЯ — завантажувач режиму гри.
   Підключається в index.html ПЕРЕД рушієм. У редакторі лише реєструє window.HGame.
   Режим гри: /play, ?play=1 або window.__TO_SITE (збірка сайту).
   ============================================================================ */
'use strict';
(function () {
  const ASSET_BASE = '/game';
  /* /play?start=ch2 — одразу початок глави 2 (ранок удома), без меню й заставки: старі збереження (сцена
     корпусу, стан сюжету) прибираються, далі — звичайний перехідник ?cp=morning. */
  // /play?start=campus — заставка, далі одразу приїзд до кампусу (глава 2) без меню; стан глави 2 — з нуля
  if (/[?&]start=campus(&|$)/.test(location.search)) {
    try {
      for (const k of ['to.ch2.cp', 'to.ch2.st', 'to.ch2.key']) localStorage.removeItem(k);
      localStorage.setItem('to.scene', 'uni'); localStorage.setItem('to.ch1.cp', 'morning');
      history.replaceState(null, '', location.pathname + '?level=ch2&cp=arrive');
    } catch (e) { }
  }
  // /play?start=inside — одразу всередині корпусу (хол, глава 2), без меню й заставки; стан глави 2 — з нуля
  if (/[?&]start=inside(&|$)/.test(location.search)) {
    try {
      for (const k of ['to.ch2.cp', 'to.ch2.st', 'to.ch2.key']) localStorage.removeItem(k);
      localStorage.setItem('to.ch1.cp', 'morning');
      history.replaceState(null, '', location.pathname + '?level=ch2in&cp=enter');
    } catch (e) { }
  }
  if (/[?&]start=ch2(&|$)/.test(location.search)) {
    try {
      for (const k of ['to.scene', 'to.ch2.cp', 'to.ch2.st', 'to.ch2.key']) localStorage.removeItem(k);
      localStorage.setItem('to.ch1.cp', 'morning');
      history.replaceState(null, '', location.pathname + '?cp=morning&nointro=1');
    } catch (e) { }
  }
  /* Сцена: ?level=… або збережена глава. Глава 2 після ранку в домі переходить у кампус
     (окремий проєкт uni.json) — сторінка перезавантажується, localStorage 'to.scene' = 'uni'. */
  const SCENE = (() => { try { return localStorage.getItem('to.scene'); } catch (e) { return null; } })();
  const LEVEL = (/[?&]level=([\w-]+)/.exec(location.search) || [])[1] || ({ uni: 'ch2', uni_in: 'ch2in' })[SCENE] || 'ch1';
  const PROJ = (/[?&]proj=([\w.-]+\.json)/.exec(location.search) || [])[1] || ({ ch2: 'uni.json', ch2in: 'uni_in.json' })[LEVEL] || 'project.json';
  const LM_DIR = (/[?&]lmdir=([\w-]+)/.exec(location.search) || [])[1] || ({ ch2in: 'uni_in_lm' })[LEVEL] || '';   // запечене світло лише в інтер'єрі; кампус — реалтайм (рішення 2026-12-13) — окремі папки (game/<dir>/lightmaps)
  window.__toLevel = LEVEL;

  function isPlayMode() {
    try {
      const p = location.pathname.replace(/\/+$/, '');
      return !!window.__TO_SITE || p === '/play' || /[?&]play=1(&|$)/.test(location.search);
    } catch (e) { return false; }
  }
  if (isPlayMode()) {
    const m = /[?&]msaa=(\d)/.exec(location.search);
    window.__PLAY_SAMPLES = m ? (m[1] === '1' ? 1 : 4) : 4;
  }

  function loadCSS(href) {
    return new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = res; l.onerror = res; document.head.appendChild(l); });
  }
  function loadJS(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = () => rej(new Error('не загрузился ' + src)); document.head.appendChild(s); });
  }

  /* ЕКРАН ЗАВАНТАЖЕННЯ = ЗАСТАВКА. Поки рушій вантажить світ, грає відео з трьома лого (Horizon Engine, BLACKLIGHT,
     BLASTFORCE; game/ui/intro.mp4, ~13 с). <video> декодується й показується поза основним потоком, тож важке
     завантаження його не гальмує. Далі — титульна картка, як у меню (назва гри, три лого); «Загрузка» зі спінером
     на ній, лише якщо гра ще не готова. Клік / Esc / пробіл / Enter — пропустити відео.
     Без відео: перезавантаження між главами (to.auto), автопрогони (webdriver), офлайн-запікання, ?nointro=1. */
  function bootScreen() {
    const el = document.createElement('div');
    el.id = 'to-boot';
    const auto = (() => { try { return sessionStorage.getItem('to.auto') === '1'; } catch (e) { return false; } })();
    const intro = !BAKE && (!navigator.webdriver || /[?&]intro=1(&|$)/.test(location.search)) && !auto && !/[?&]nointro=1(&|$)/.test(location.search);
    const bars = Array.from({ length: 8 }, (_, i) => '<i style="--i:' + i + '"></i>').join('');
    el.innerHTML = '<div class="ti-card"><div class="ti-box"><img src="/game/ui/intro_title.jpg" alt="">' +
      '<div class="ti-load"><span class="ti-spin">' + bars + '</span><span id="to-boot-step">Загрузка</span></div></div></div>' +
      (intro ? '<video class="ti-video" src="/game/ui/intro.mp4" muted playsinline preload="auto"></video>' : '');
    document.body.appendChild(el);
    const v = el.querySelector('video');
    let videoDone = !v, loaded = false, failed = false, endT = performance.now();
    const keys = ['Escape', 'Space', 'Enter'];
    const finish = () => {
      if (!videoDone || !loaded || failed) return;
      window.removeEventListener('keydown', skip, true);
      // картку видно щонайменше ~1.4 с після відео — назва гри не мигне на мить
      setTimeout(() => { el.classList.add('gone'); setTimeout(() => { try { el.remove(); } catch (e) { } }, 1000); },
        Math.max(0, endT + 1400 - performance.now()));
    };
    const endVideo = (e) => {
      if (videoDone) return;
      window.__introEnd = (e && e.type) || 'skip';
      if (e && e.type === 'error') devlog('warn', 'заставка: відео не грає — ' + ((v.error && v.error.message) || (v.error && v.error.code) || '?'));
      videoDone = true; endT = performance.now();
      v.classList.add('gone'); setTimeout(() => { try { v.pause(); v.remove(); } catch (e) { } }, 700);
      finish();
    };
    const skip = (e) => { if (e.type === 'keydown' && !keys.includes(e.code)) return; if (!videoDone) { e.preventDefault(); endVideo(); } };
    if (v) {
      v.addEventListener('ended', endVideo); v.addEventListener('error', endVideo);
      window.addEventListener('keydown', skip, true); el.addEventListener('mousedown', skip);
      const p = v.play(); if (p && p.catch) p.catch(endVideo);   // автозапуск заборонено — одразу картка
    }
    return {
      step(t) { },   // проміжні кроки не показуємо: на картці лише «Загрузка»
      done() { loaded = true; el.classList.add('ready'); finish(); },
      fail(t) { failed = true; endVideo(); el.classList.add('fail'); const s = document.getElementById('to-boot-step'); if (s) s.textContent = t; },
    };
  }

  /* Тільки-читання «папка» проєкту поверх HTTP — щоб рушій підхопив запечене світло
     (__lmLoadVertFromDisk / __lmLoadV2FromDisk чекають FileSystemDirectoryHandle). */
  // lazy: без HEAD-запиту на кожен файл (відсутність з'ясується в getFile) — для кешу текстур
  function httpDir(base, name, lazy) {
    const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
    const nf = (p) => new DOMException('Not found: ' + p, 'NotFoundError');
    async function head(p) { try { const r = await fetch(enc(p), { method: 'HEAD', cache: 'no-cache' }); return r.ok; } catch (e) { return false; } }
    const fileH = (p, n) => ({
      kind: 'file', name: n,
      async getFile() { const r = await fetch(enc(p), { cache: 'no-cache' }); /* ETag: змінений файл не застрягає в кеші */ if (!r.ok) throw nf(p); return new File([await r.arrayBuffer()], n); },
      // запис (кеш стиснених текстур .texcache) — PUT на dev-сервер; на статичному хостингу просто не вдасться
      async createWritable() {
        const parts = [];
        return { async write(d) { parts.push(d && d.data !== undefined ? d.data : d); },
                 async close() { const r = await fetch(enc(p), { method: 'PUT', body: new Blob(parts) }); if (!r.ok) throw new Error('PUT ' + r.status); } };
      },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
    });
    return {
      kind: 'directory', name,
      async getDirectoryHandle(n, o) {
        if (o && o.create) { try { await fetch(enc(base + '/' + n), { method: 'MKCOL' }); } catch (e) { } }
        return httpDir(base + '/' + n, n, lazy);
      },
      async getFileHandle(n, o) { const p = base + '/' + n; if ((o && o.create) || lazy) return fileH(p, n); if (!await head(p)) throw nf(p); return fileH(p, n); },
      async *entries() { }, async *values() { }, async *keys() { },
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
    };
  }

  window.__httpDir = httpDir;
  /* Інша сцена в ТІЙ САМІЙ сторінці (дім ↔ кампус ↔ корпус): без перезавантаження, тож звук і захоплена миша
     лишаються, і гравцю не треба клікати по чорному екрану. level: ch1 | ch2 | ch2in. */
  window.__toSwitchScene = async (level) => {
    const PROJ_ = ({ ch2: 'uni.json', ch2in: 'uni_in.json' })[level] || 'project.json';
    const LMD = ({ ch2in: 'uni_in_lm' })[level] || '';
    const [scene, lvl] = await Promise.all([
      fetch(ASSET_BASE + '/' + PROJ_, { cache: 'no-cache' }).then(r => r.json()),
      fetch(ASSET_BASE + '/levels/' + level + '.json', { cache: 'no-cache' }).then(r => r.json()),
    ]);
    window.__toLevel = level;
    await enterProject(null, scene);
    window.__applySceneExtras(scene);
    try {
      const dir = LMD ? httpDir(ASSET_BASE + '/' + LMD, LMD) : httpDir(ASSET_BASE, 'game');
      if (await window.__lmLoadVertFromDisk(dir)) {
        window.__lmRebindVert();
        try {
          const r = await fetch(ASSET_BASE + (LMD ? '/' + LMD : '') + '/lightmaps/baked_lights.json', { cache: 'no-cache' });
          if (r.ok) { const names = new Set((await r.json()).lamps || []); for (const l of lights) if (names.has(l.name)) l.bakedDirect = true; }
        } catch (e) { }
      }
      await window.__lmLoadV2FromDisk(dir);
    } catch (e) { devlog('warn', 'запечённый свет: ' + ((e && e.message) || e)); }
    TO.World.interact.length = 0;
    window.TOGame.swapLevel(lvl, lvl.spawn);
    return lvl;
  };
  /* Поля акторів сцени, яких рушій при імпорті не переносить: mergeCell (зшивання шматків по клітинках —
     див. modelBuildMerged). Застосовуємо ДО запікання й гри однаково, інакше ключі запеченого світла розійдуться. */
  window.__applySceneExtras = (scene) => {
    let n = 0;
    for (const sa of (scene && scene.actors) || []) {
      if (!sa.mergeCell) continue;
      const a = actors.find(x => x.name === sa.name);
      if (a) { a.mergeCell = sa.mergeCell; a.__mergedDirty = true; n++; }
    }
    if (n) markBatchesDirty();
  };
  const BAKE = /[?&]bake=1(&|$)/.test(location.search);
  async function boot() {
    document.documentElement.classList.add('playmode');
    document.body.classList.add('playmode');
    document.body.classList.remove('portrait', 'landscape');
    await loadCSS('/gamesrc/hud.css');
    const scr = bootScreen();
    try {
      for (const f of ['anim.js', 'core.js', 'gfx.js', 'world.js', 'player.js', 'body.js', 'game.js', 'sfx.js', 'story_ch1.js', 'story_ch2.js', 'ch2_olarp.js']) await loadJS('/gamesrc/' + f);
      window.__setAssetBase(ASSET_BASE);
      const [scene, level] = await Promise.all([
        fetch(ASSET_BASE + '/' + PROJ, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('project.json: HTTP ' + r.status); return r.json(); }),
        fetch(ASSET_BASE + '/levels/' + LEVEL + '.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('уровень: HTTP ' + r.status); return r.json(); }),
      ]);
      scr.step('загрузка мира');
      // Готові ассети, запечені заздалегідь (tools/bake_game.js): BC7-текстури в game/texcache, LOD — у «лоди» біля моделей
      window.__texCacheDirHandle = httpDir(ASSET_BASE + '/texcache', 'texcache', true);
      /* Бюджет відеопам'яті (GTX 1050, 2 ГБ): сусідні будинки через дорогу гравець бачить не
         ближче ~8–10 м — там текстура 1K на фасад однаково показує другий мип. Верхній рівень
         не вантажимо на GPU (1K → 512, 2K → 1K): мінус ~3/4 пам'яті кожної такої текстури без
         різниці на екрані. Переповнення VRAM давало ривки 70–500 мс (Windows підкачував текстури). */
      // фотоаппарат (9 текстур 2K) у кадрі лише мить, поки його підносять до ока — йому досить 1K
      /* Інтер'єр Olarp Hall: верхній мип НЕ вантажимо для всіх текстур (2K → 1K, 1K → 512) — сцена після
         другого поверху й підвалу займала 1.2 ГБ відеопам'яті з 2 ГБ, і GTX 1050 гальмувала на всіх проходах.
         Плитка стін і підлоги 1.2–2 м: 1K на плитку — ~600 px на метр, на відстані гравця різниці не видно. */
      // (рівень — живий: у корпус заходять із кампусу без перезавантаження, story_ch2 swapInside)
      if (!BAKE) window.__texSkipFor = (asset) => (window.__toLevel === 'ch2in' ? 1 : (/^models\/street\/nb_|^models\/ph\/Camera_01\//.test(asset) ? 1 : 0));
      if (BAKE) window.__bakeDir = httpDir(ASSET_BASE, 'game', true);
      if (BAKE && LM_DIR) window.__bakeLmDir = httpDir(ASSET_BASE + '/' + LM_DIR, LM_DIR, true);
      await enterProject(null, scene);
      window.__applySceneExtras(scene);
      // запечене світло (якщо є) — з тієї ж папки по HTTP
      try {
        const dir = LM_DIR ? httpDir(ASSET_BASE + '/' + LM_DIR, LM_DIR) : httpDir(ASSET_BASE, 'game');
        if (await window.__lmLoadVertFromDisk(dir)) {
          window.__lmRebindVert();
          // повне запікання: пряме цих ламп уже в лайтмапі → на запечених поверхнях рантайм їх не рахує
          try {
            const r = await fetch(ASSET_BASE + (LM_DIR ? '/' + LM_DIR : '') + '/lightmaps/baked_lights.json', { cache: 'no-cache' });
            if (r.ok) { const names = new Set((await r.json()).lamps || []); for (const l of lights) if (names.has(l.name)) l.bakedDirect = true; }
          } catch (e) { }
        }
        await window.__lmLoadV2FromDisk(dir);
      } catch (e) { devlog('warn', 'запечённый свет: ' + ((e && e.message) || e)); }
      window.__toBootStep = (t) => scr.step(t);
      if (BAKE) window.__lmBakeMode = true;   // бейк — без тіла гравця
      await window.TOGame.start(level);
      scr.done();
      // меню → глава 1 (автопрогони без меню, якщо не ?story=1)
      if (!BAKE && window.TO && TO.Story && (!navigator.webdriver || /[?&]story=1(&|$)/.test(location.search))) TO.Story.boot();
      if (BAKE) window.__bakeGameAssets = () => bakeAssets();
    } catch (e) {
      console.error('[TOGame:boot]', e);
      scr.fail('Ошибка загрузки: ' + ((e && e.message) || e));
    }
  }

  /* Офлайн-запікання (/play?bake=1, лише на dev-сервері): текстури кешуються самі під час завантаження
     (texCacheSave → PUT), тут — LOD для моделей вулиці/дерев/інтер'єру і шаблонів рослинності. */
  async function bakeAssets() {
    const out = { lods: [], skipped: [] };
    const t0 = performance.now();
    // дочекатися шаблонів рослинності
    for (let i = 0; i < 300; i++) {
      const t = actors.find(a => a.terrain); const f = t && t.terrain.foliage;
      if (!t || !t.terrain.__pendingFoliage && f && f.sources.every(s => f.__templates[s.__key || s.asset])) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    // і дочекатися імпосторів рослинності (вони запікаються й пишуться у файли під час відновлення)
    for (let i = 0; i < 300; i++) {
      const t = actors.find(a => a.terrain); const f = t && t.terrain.foliage;
      if (!f || f.sources.every(s => s.lodGen && s.lodGen.__hasImpostor)) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    await new Promise(r => setTimeout(r, 3000));
    const seen = new Set(), models = [];
    for (const a of actors) if (a.imported && a.importedFrom && /^models\/(street|trees|int|uni)\//.test(a.importedFrom) && !seen.has(a.importedFrom)) { seen.add(a.importedFrom); models.push(a); }
    const t = actors.find(a => a.terrain); const f = t && t.terrain.foliage;
    if (f) for (const s of f.sources) { const tpl = f.__templates[s.__key || s.asset]; if (tpl && !seen.has(tpl.importedFrom)) { seen.add(tpl.importedFrom); models.push(tpl); } }
    for (const m of models) {
      let ok;
      const tm = /^models\/trees\/(\w+)\.glb$/.exec(m.importedFrom);
      if (tm) {
        /* дерева — авторські LOD з паку (lod/<name>_L1/_L2.glb). Переходи — за РОЗМІРОМ НА ЕКРАНІ,
           як screen size у UE/SpeedTree: LOD1, коли сфера дерева займає ~50% висоти кадру,
           LOD2 — ~25%. d = R / (s · tan(fovY/2)), fovY гри = 70°. Перехід — dither cross-fade
           у cull-шейдері (MESH_FADE_FRAC), тож стрибка не видно. Імпостор окремо (250 м). */
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (const n of meshNodesOf(m)) for (const p of n.prims) if (p.mesh && p.mesh.min && p.mesh.max) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p.mesh.min[k]); mx[k] = Math.max(mx[k], p.mesh.max[k]); }
        const R = 0.5 * Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
        const tanH = Math.tan(35 * Math.PI / 180);
        const d1 = Math.max(6, R / (0.5 * tanH)), d2 = Math.max(d1 * 1.6, R / (0.25 * tanH));
        out.treeLod = out.treeLod || {}; out.treeLod[tm[1]] = { R: +R.toFixed(1), d: [+d1.toFixed(1), +d2.toFixed(1)] };
        ok = await window.__applyAuthoredLODs(m, [1, 2].map(L => 'models/trees/lod/' + tm[1] + '_L' + L + '.glb'), [d1, d2]);
      } else ok = await generateLODs(m, { silent: true, impostor: false, bakeDetail: false, noSave: true });
      if (ok) ok = await saveModelLODs(m);
      (ok ? out.lods : out.skipped).push(m.importedFrom);
    }
    await new Promise(r => setTimeout(r, 2000));   // дописати файли
    out.sec = Math.round((performance.now() - t0) / 1000); out.tex = window.__texStats();
    return out;
  }

  window.HGame = { isPlayMode, boot };
})();



