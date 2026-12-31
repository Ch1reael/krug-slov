(function () {
  'use strict';

  // ============================================================
  //  Telegram setup
  // ============================================================
  const tg = (window.Telegram && window.Telegram.WebApp) || null;
  function tgCall(fn) { try { fn(); } catch (e) { /* older Telegram version */ } }
  function tgHas(ver) { try { return !!(tg && tg.initData && tg.isVersionAtLeast(ver)); } catch (e) { return false; } }
  const HAS_CLOUD = tgHas('6.9'), HAS_BACK = tgHas('6.1'), HAS_HAPTIC = tgHas('6.1');
  if (tg) {
    tgCall(() => tg.ready());
    tgCall(() => tg.expand());
    // True full screen (no Telegram title bar) on phones and tablets, Telegram 8.0+.
    // Skip only the desktop / browser versions of Telegram.
    const desktop = /^(tdesktop|macos|web|weba|webk|unigram)$/.test(tg.platform || '');
    tgCall(() => tg.onEvent('fullscreenFailed', (e) => { window.__fsError = (e && e.error) || 'ошибка'; }));
    const goFull = () => { if (!tg.isFullscreen) tgCall(() => tg.requestFullscreen()); };
    if (tgHas('8.0') && !desktop) {
      goFull();
      setTimeout(goFull, 600);   // some clients ignore a request made while the app is still opening
    }
    tgCall(() => tg.disableVerticalSwipes());          // swipes must not close the app
    tgCall(() => tg.enableClosingConfirmation && tg.disableClosingConfirmation());
  }
  function haptic(kind) {
    if (!HAS_HAPTIC) return;
    tgCall(() => {
      if (kind === 'tap') tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.notificationOccurred(kind); // success | error | warning
    });
  }

  // ============================================================
  //  Helpers
  // ============================================================
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s).toUpperCase().replace(/Ё/g, 'Е').replace(/\s+/g, '');
  function counts(str) { const m = {}; for (const ch of str) m[ch] = (m[ch] || 0) + 1; return m; }
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0; return h.toString(36); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffleArr(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }

  // ============================================================
  //  Crossword layout generator
  // ============================================================
  function tryLayout(words, order, rnd) {
    const grid = new Map();              // "r,c" -> { ch, h, v }
    const placed = [];                   // { w, r, c, dir }
    let inter = 0;
    let minR = 0, maxR = 0, minC = 0, maxC = 0;
    const key = (r, c) => r + ',' + c;

    function check(word, r, c, dir) {
      const dr = dir === 'v' ? 1 : 0, dc = dir === 'h' ? 1 : 0;
      if (grid.has(key(r - dr, c - dc))) return -1;
      if (grid.has(key(r + dr * word.length, c + dc * word.length))) return -1;
      let n = 0;
      for (let i = 0; i < word.length; i++) {
        const rr = r + dr * i, cc = c + dc * i;
        const cell = grid.get(key(rr, cc));
        if (cell) {
          if (cell.ch !== word[i] || cell[dir]) return -1;
          n++;
        } else {
          if (grid.has(key(rr + dc, cc + dr)) || grid.has(key(rr - dc, cc - dr))) return -1;
        }
      }
      return n;
    }
    function put(wi, r, c, dir) {
      const word = words[wi];
      const dr = dir === 'v' ? 1 : 0, dc = dir === 'h' ? 1 : 0;
      for (let i = 0; i < word.length; i++) {
        const rr = r + dr * i, cc = c + dc * i, k = key(rr, cc);
        const cell = grid.get(k) || { ch: word[i], h: false, v: false };
        cell[dir] = true; grid.set(k, cell);
        minR = Math.min(minR, rr); maxR = Math.max(maxR, rr);
        minC = Math.min(minC, cc); maxC = Math.max(maxC, cc);
      }
      placed.push({ w: wi, r, c, dir });
    }

    put(order[0], 0, 0, 'h');
    let pending = order.slice(1);
    for (let pass = 0; pass < 2 && pending.length; pass++) {
      const left = [];
      for (const wi of pending) {
        const word = words[wi];
        let best = null;
        for (const [k, cell] of grid) {
          const [r0, c0] = k.split(',').map(Number);
          for (let i = 0; i < word.length; i++) {
            if (word[i] !== cell.ch) continue;
            for (const dir of ['h', 'v']) {
              if (cell[dir]) continue;
              const r = dir === 'v' ? r0 - i : r0, c = dir === 'h' ? c0 - i : c0;
              const n = check(word, r, c, dir);
              if (n < 1) continue;
              const nr = Math.max(maxR, r + (dir === 'v' ? word.length - 1 : 0)) - Math.min(minR, r) + 1;
              const nc = Math.max(maxC, c + (dir === 'h' ? word.length - 1 : 0)) - Math.min(minC, c) + 1;
              const score = n * 6 - Math.max(nc, nr * 1.25) * 2 - nr * nc * 0.15 + rnd() * 3;
              if (!best || score > best.score) best = { score, r, c, dir, n };
            }
          }
        }
        if (best) { put(wi, best.r, best.c, best.dir); inter += best.n; } else left.push(wi);
      }
      pending = left;
    }
    const rows = maxR - minR + 1, cols = maxC - minC + 1;
    placed.forEach((p) => { p.r -= minR; p.c -= minC; });
    return { placed, unplaced: pending, rows, cols, inter };
  }

  function buildLayout(words, seed) {
    const rnd = mulberry32(seed);
    const base = words.map((_, i) => i).sort((a, b) => words[b].length - words[a].length || a - b);
    let best = null;
    for (let attempt = 0; attempt < 250; attempt++) {
      let order = base;
      if (attempt > 0) {
        const keys = base.map((i) => ({ i, k: words[i].length + rnd() * 2.5 }));
        keys.sort((a, b) => b.k - a.k);
        order = keys.map((x) => x.i);
      }
      const res = tryLayout(words, order, rnd);
      // Bigger cells on screen = better. Board area is roughly 1 : 0.8 (w : h).
      const fit = Math.min(1 / res.cols, 0.8 / res.rows);
      res.score = res.placed.length * 1000 + fit * 500 + res.inter * 4;
      if (!best || res.score > best.score) best = res;
    }
    return best;
  }

  // ============================================================
  //  Level preparation
  // ============================================================
  function prepareLevel(raw, index) {
    const seen = new Set();
    let words = [];
    for (const w of raw.words || []) {
      const disp = String(w).toUpperCase().replace(/\s+/g, '');
      const n = norm(disp);
      if (n.length < 3) { console.warn('Уровень ' + (index + 1) + ': слово короче 3 букв пропущено:', w); continue; }
      if (seen.has(n)) continue;
      seen.add(n); words.push({ disp, n });
    }
    let letters;
    if (raw.letters) {
      letters = norm(raw.letters).split('');
    } else {
      const need = {};
      words.forEach((w) => { const c = counts(w.n); for (const k in c) need[k] = Math.max(need[k] || 0, c[k]); });
      // Start from the longest word's letter order, then add whatever is missing.
      const longest = words.reduce((a, b) => (b.n.length > a.n.length ? b : a), words[0] || { n: '' });
      letters = longest.n.split('');
      const have = counts(longest.n);
      for (const k in need) for (let i = have[k] || 0; i < need[k]; i++) letters.push(k);
    }
    const have = counts(letters.join(''));
    words = words.filter((w) => {
      const c = counts(w.n);
      for (const k in c) if (c[k] > (have[k] || 0)) {
        console.warn('Уровень ' + (index + 1) + ': слово «' + w.disp + '» нельзя составить из букв ' + letters.join(''));
        return false;
      }
      return true;
    });

    const id = hash(words.map((w) => w.n).join(','));
    return { id, index, raw, words, letters, ready: false };
  }

  // The crossword layout takes a moment, so it is made only when a level is opened.
  function finishLevel(lv) {
    if (lv.ready) return lv;
    const { words, raw, id } = lv;
    const layout = buildLayout(words.map((w) => w.n), parseInt(id, 36) || 1);

    // grid cells
    const cells = new Map(); // "r,c" -> { r, c, ch, words: [wordIndex] }
    const wordCells = {};    // wordIndex -> ["r,c", ...]
    for (const p of layout.placed) {
      const w = words[p.w];
      wordCells[p.w] = [];
      for (let i = 0; i < w.n.length; i++) {
        const r = p.r + (p.dir === 'v' ? i : 0), c = p.c + (p.dir === 'h' ? i : 0), k = r + ',' + c;
        if (!cells.has(k)) cells.set(k, { r, c, ch: w.disp[i], words: [] });
        else if (w.disp[i] === 'Ё') cells.get(k).ch = 'Ё';
        cells.get(k).words.push(p.w);
        wordCells[p.w].push(k);
      }
    }
    const targets = layout.placed.map((p) => p.w);
    const extra = new Set(layout.unplaced.map((i) => words[i].n));
    (raw.bonus || []).forEach((b) => extra.add(norm(b)));

    Object.assign(lv, { rows: layout.rows, cols: layout.cols, cells, wordCells, targets, extra, ready: true });
    return lv;
  }

  const LEVELS = (window.LEVELS || []).map(prepareLevel).filter((l) => l.words.length > 0);
  LEVELS.forEach((l, i) => { l.index = i; });
  window.__levels = LEVELS; // handy for checking levels in the browser console
  window.__finish = finishLevel;

  // ============================================================
  //  Saved progress
  //  • on the device: localStorage (the whole save under one key);
  //  • in Telegram's cloud (same bot + same Telegram account on any device):
  //    one CloudStorage key per level ("l_<id>") plus "meta" for hints, theme
  //    and current level. A cloud value may hold at most 4096 characters, so
  //    one key per level stays small however many levels are added;
  //  • when the game opens, the cloud copy and the device copy are merged
  //    level by level: the copy of a level that was changed last wins.
  // ============================================================
  const STORE_KEY = 'krug_slov_v1';
  let save = { ts: 0, current: null, levels: {} };
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && s.levels) save = s; } catch (e) {}

  // ---------- hint bank: change these numbers to make hints rarer or more generous ----------
  const HINTS_START = 5;      // hints in the bank when the game is opened for the first time
  const HINTS_PER_BONUS = 1;  // reward for each bonus word (first time it is found)
  const HINTS_PER_LEVEL = 1;  // reward for each level (first time it is completed)
  function normLevel(l) {
    l.f = l.f || []; l.h = l.h || []; l.b = l.b || [];
    l.d = l.d ? 1 : 0;
    l.r = l.r || l.d;   // levels done before the hint bank existed were already "rewarded"
    l.t = l.t || 0;     // when this level last changed (0 = unknown)
    return l;
  }
  function fixSave() {
    if (typeof save.hints !== 'number') save.hints = HINTS_START;
    save.ht = save.ht || 0;   // when the hint bank last changed
    save.mt = save.mt || 0;   // when the theme / current level was last changed by hand
    for (const id in save.levels) normLevel(save.levels[id]);
  }
  fixSave();

  // ---------- light / dark theme ----------
  function isDark() {
    return save.theme === 'dark';   // light unless dark was chosen with the 🌙 button
  }
  function applyTheme() {
    const dark = isDark();
    document.documentElement.classList.toggle('dark', dark);
    const bg = dark ? '#1d1916' : '#f6efe3';
    if (tgHas('6.1')) { tgCall(() => tg.setHeaderColor(bg)); tgCall(() => tg.setBackgroundColor(bg)); }
    const btn = document.getElementById('themeBtn');
    if (btn) { btn.textContent = dark ? '☀️' : '🌙'; btn.setAttribute('aria-label', dark ? 'Светлая тема' : 'Тёмная тема'); }
  }
  applyTheme();

  function levelState(lv) {
    if (!save.levels[lv.id]) save.levels[lv.id] = normLevel({});
    return save.levels[lv.id];
  }

  let saveTimer = null;
  let booting = true;       // until the cloud copy has been read and merged
  let cloudReady = false;   // only then may the cloud be written to
  let cloudStatus = HAS_CLOUD ? 'загружается…' : 'недоступно';
  const known = {};         // level id -> its content as last seen (to notice changes)
  const knownMeta = {};
  const dirty = new Set();  // cloud keys waiting to be uploaded

  function levelBody(l) { return JSON.stringify([l.f, l.h, l.b, l.d, l.r || 0]); }
  function metaJSON() {
    return JSON.stringify({ hints: save.hints, ht: save.ht, theme: save.theme || null, current: save.current, mt: save.mt });
  }
  // find what changed since last time; stamp it with the time so the newest copy wins later
  function noteChanges() {
    const now = Date.now(), stamp = !booting;
    for (const id in save.levels) {
      const l = save.levels[id], b = levelBody(l);
      if (known[id] !== b) { if (stamp) l.t = now; known[id] = b; dirty.add('l_' + id); }
    }
    if (knownMeta.hints !== save.hints) {
      if (stamp) save.ht = now;
      knownMeta.hints = save.hints; dirty.add('meta');
    }
    if (knownMeta.theme !== save.theme || knownMeta.current !== save.current) {
      if (stamp) save.mt = now;
      knownMeta.theme = save.theme; knownMeta.current = save.current; dirty.add('meta');
    }
  }
  noteChanges(); dirty.clear();   // what is on the device now counts as "seen"

  function persist() {
    save.ts = Date.now();
    noteChanges();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch (e) {}
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushCloud, 600);
  }
  function flushCloud() {
    if (!HAS_CLOUD || !cloudReady || !dirty.size) return;
    const keys = [...dirty]; dirty.clear();
    keys.forEach((k) => {
      const val = k === 'meta' ? metaJSON() : save.levels[k.slice(2)] && JSON.stringify(save.levels[k.slice(2)]);
      if (!val) return;
      tgCall(() => tg.CloudStorage.setItem(k, val, (err) => {
        if (err) { dirty.add(k); cloudStatus = 'ошибка записи: ' + err; }
        else cloudStatus = 'сохранено ✓';
      }));
    });
  }

  // which copy of a level to keep: the one changed last; if unknown, the one with more progress
  function progressOf(l) { return (l.d ? 1000 : 0) + l.f.length; }
  function cloudWins(c, l) {
    if (!l) return true;
    if (c.t !== l.t) return c.t > l.t;
    return progressOf(c) > progressOf(l);
  }

  function loadCloud() {
    if (!HAS_CLOUD) { booting = false; return; }
    const fail = (err) => { cloudStatus = 'ошибка чтения: ' + err; booting = false; };
    tgCall(() => tg.CloudStorage.getKeys((err, keys) => {
      if (err) return fail(err);
      const want = (keys || []).filter((k) => k === 'meta' || k === STORE_KEY || k.indexOf('l_') === 0);
      const chunks = [];
      for (let i = 0; i < want.length; i += 50) chunks.push(want.slice(i, i + 50));
      const got = {};
      let left = chunks.length, failed = false;
      if (!left) return mergeCloud(got);
      chunks.forEach((ch) => tgCall(() => tg.CloudStorage.getItems(ch, (e, vals) => {
        if (failed) return;
        if (e) { failed = true; return fail(e); }
        Object.assign(got, vals || {});
        if (--left === 0) mergeCloud(got);
      })));
    }));
  }

  function mergeCloud(got) {
    const parse = (v) => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
    const hadLocalProgress = Object.keys(save.levels).some((id) => progressOf(save.levels[id]) > 0);
    let changed = false;

    // cloud levels: from the per-level keys, plus the single key used by earlier versions
    const cloud = {};
    const old = parse(got[STORE_KEY]);
    if (old && old.levels) for (const id in old.levels) cloud[id] = normLevel(old.levels[id]);
    for (const k in got) {
      if (k.indexOf('l_') !== 0) continue;
      const c = parse(got[k]); if (!c) continue;
      const id = k.slice(2); normLevel(c);
      if (!cloud[id] || cloudWins(c, cloud[id])) cloud[id] = c;
    }
    for (const id in cloud) {
      if (cloudWins(cloud[id], save.levels[id])) {
        save.levels[id] = cloud[id]; known[id] = levelBody(cloud[id]); changed = true;
      }
    }
    // upload every level whose cloud copy is missing or different
    for (const id in save.levels) {
      const c = parse(got['l_' + id]);
      if (!c || levelBody(normLevel(c)) !== levelBody(save.levels[id]) || c.t !== save.levels[id].t) dirty.add('l_' + id);
    }

    // hints, theme, current level: the copy changed last wins (the cloud wins a tie)
    let m = parse(got.meta);
    if (!m && old && !hadLocalProgress) m = { hints: old.hints, ht: 0, theme: old.theme, current: old.current, mt: 0 };
    if (m) {
      if (typeof m.hints === 'number' && (m.ht || 0) >= save.ht) {
        if (save.hints !== m.hints) changed = true;
        save.hints = m.hints; save.ht = m.ht || 0;
      }
      if ((m.mt || 0) >= save.mt) {
        if (save.theme !== (m.theme || undefined) || (m.current && save.current !== m.current)) changed = true;
        save.theme = m.theme || undefined;
        if (m.current) save.current = m.current;
        save.mt = m.mt || 0;
      }
    }
    knownMeta.hints = save.hints; knownMeta.theme = save.theme; knownMeta.current = save.current;
    if (!got.meta || got.meta !== metaJSON()) dirty.add('meta');

    try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch (e) {}
    booting = false; cloudReady = true; cloudStatus = 'сохранено ✓';
    flushCloud();
    if (got[STORE_KEY]) tgCall(() => tg.CloudStorage.removeItem(STORE_KEY, () => {}));  // old format, now copied
    if (changed) { applyTheme(); openLevel(currentIndexFromSave()); }
  }
  function currentIndexFromSave() {
    const i = LEVELS.findIndex((l) => l.id === save.current);
    if (i >= 0) return i;
    const firstUndone = LEVELS.findIndex((l) => !(save.levels[l.id] && save.levels[l.id].d));
    return firstUndone >= 0 ? firstUndone : 0;
  }

  // ============================================================
  //  Game state & rendering
  // ============================================================
  let lv = null;          // current prepared level
  let st = null;          // its saved state
  let order = [];         // letter positions in wheel (shuffle)
  let sel = [];           // selected letter indexes
  let dragging = false, swiped = false, pointerPos = null;
  let cellEls = new Map();
  let letterEls = [];
  let cellSize = 40;

  const gridEl = $('grid'), boardEl = $('board'), wheelEl = $('wheel'), linesEl = $('lines');
  const wordEl = $('word'), msgEl = $('msg');

  function isOpen(k) {
    if (st.h.includes(k)) return 'hint';
    const cell = lv.cells.get(k);
    return cell.words.some((wi) => st.f.includes(lv.words[wi].n)) ? 'open' : '';
  }

  function openLevel(i) {
    if (!LEVELS.length) { $('levelTitle').textContent = 'Нет уровней'; return; }
    lv = finishLevel(LEVELS[Math.max(0, Math.min(i, LEVELS.length - 1))]);
    st = levelState(lv);
    save.current = lv.id; persist();
    order = lv.letters.map((_, k) => k);
    shuffleArr(order, Math.random);
    sel = []; dragging = false;
    $('levelTitle').innerHTML = '<span class="lvw">Уровень </span>' + (lv.index + 1);
    buildGrid(); buildWheel(); layout(); updateProgress(); updateWord();
    setMsg('');
  }

  function buildGrid() {
    gridEl.innerHTML = ''; cellEls = new Map();
    for (const [k, cell] of lv.cells) {
      const el = document.createElement('div');
      el.className = 'cell';
      el.textContent = cell.ch;
      gridEl.appendChild(el); cellEls.set(k, el);
    }
    refreshCells();
  }
  function refreshCells() {
    for (const [k, el] of cellEls) {
      const s = isOpen(k);
      el.classList.toggle('open', s === 'open');
      el.classList.toggle('hint', s === 'hint');
    }
  }

  function buildWheel() {
    letterEls.forEach((e) => e.remove());
    letterEls = lv.letters.map((ch) => {
      const el = document.createElement('div');
      el.className = 'letter'; el.textContent = ch;
      wheelEl.appendChild(el); return el;
    });
  }

  function layout() {
    if (!lv) return;
    const vh = window.innerHeight, vw = window.innerWidth;
    document.documentElement.style.setProperty('--app-h', vh + 'px');
    const landscape = vw > vh;
    const controls = $('controls');
    let size;
    if (landscape) {
      // measure the real free height of the right column: it already excludes the header
      // and the space kept free for Telegram's buttons / the iPad status bar
      const colW = controls.clientWidth || vw * 0.44;
      const colH = $('main').clientHeight || vh * 0.8;
      const used = $('preview').offsetHeight + $('msg').offsetHeight + $('buttons').offsetHeight + 3 * 8 + 12;
      size = Math.min(colW - 24, colH - used);
    } else {
      // phones: a slightly smaller wheel leaves more height for the crossword
      size = Math.min(vw - 60, vh * (vw <= 600 ? 0.29 : 0.36));
    }
    size = Math.max(200, Math.min(size, 560));
    wheelEl.style.width = wheelEl.style.height = size + 'px';
    placeLetters(size);

    // grid sizing (after wheel size is applied)
    requestAnimationFrame(() => {
      const W = boardEl.clientWidth, H = boardEl.clientHeight;
      const gap = 0.08;
      cellSize = Math.floor(Math.min(W / lv.cols, H / lv.rows, 115));
      const inner = Math.floor(cellSize * (1 - gap));
      gridEl.style.width = cellSize * lv.cols + 'px';
      gridEl.style.height = cellSize * lv.rows + 'px';
      for (const [k, el] of cellEls) {
        const c = lv.cells.get(k);
        el.style.left = c.c * cellSize + 'px';
        el.style.top = c.r * cellSize + 'px';
        el.style.width = el.style.height = inner + 'px';
        el.style.fontSize = Math.round(inner * 0.7) + 'px';
      }
    });
  }

  function placeLetters(size) {
    const n = lv.letters.length;
    const ls = size * (n <= 3 ? 0.34 : n <= 5 ? 0.3 : n <= 7 ? 0.26 : 0.23);
    const R = size / 2 - ls / 2 - size * 0.04;
    letterEls.forEach((el, i) => {
      const pos = order.indexOf(i);
      const a = -Math.PI / 2 + (2 * Math.PI * pos) / n;
      el.style.width = el.style.height = ls + 'px';
      el.style.fontSize = Math.round(ls * 0.58) + 'px';
      el.style.left = size / 2 + R * Math.cos(a) + 'px';
      el.style.top = size / 2 + R * Math.sin(a) + 'px';
      el._r = ls / 2;
    });
    drawLines();
  }

  function letterCenter(i) {
    const el = letterEls[i];
    return { x: parseFloat(el.style.left), y: parseFloat(el.style.top), r: el._r };
  }

  function drawLines() {
    if (!sel.length) { linesEl.innerHTML = ''; return; }
    const pts = sel.map((i) => letterCenter(i));
    if (dragging && pointerPos) pts.push(pointerPos);
    const w = Math.max(8, wheelEl.clientWidth * 0.03);
    linesEl.innerHTML = '<polyline fill="none" stroke="var(--line)" stroke-width="' + w +
      '" stroke-linecap="round" stroke-linejoin="round" points="' + pts.map((p) => p.x + ',' + p.y).join(' ') + '"/>';
  }

  function currentWord() { return sel.map((i) => lv.letters[i]).join(''); }
  function updateWord() {
    wordEl.className = '';
    wordEl.textContent = currentWord();
    if (sel.length) { clearTimeout(msgTimer); msgEl.style.opacity = 0; }  // typing: the word replaces the message
    letterEls.forEach((el, i) => el.classList.toggle('sel', sel.includes(i)));
    const tapMode = sel.length > 0 && !dragging;
    $('sideLeft').classList.toggle('show', tapMode);
    $('sideRight').classList.toggle('show', tapMode);
    $('checkBtn').disabled = sel.length < 3;
    drawLines();
  }

  function updateProgress() {
    const found = lv.targets.filter((wi) => st.f.includes(lv.words[wi].n)).length;
    $('progress').textContent = found + ' / ' + lv.targets.length;
    // solved level: swap hint/shuffle for a big "next level" button
    const solved = found === lv.targets.length;
    const lastLevel = lv.index >= LEVELS.length - 1;
    $('hintBtn').hidden = solved;
    $('shuffleBtn').hidden = solved;
    $('levelNextBtn').hidden = !solved;
    $('levelNextBtn').textContent = lastLevel ? 'К списку уровней' : 'Следующий уровень ▶';
    updateHints();
  }

  function updateHints() {
    $('hintCount').textContent = save.hints;
    $('hintBtn').classList.toggle('empty', save.hints <= 0);
  }
  function addHints(n) {
    save.hints += n; persist(); updateHints();
    const b = $('hintCount'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }

  let msgTimer = null;
  function setMsg(text, color) {
    msgEl.textContent = text;
    msgEl.style.color = color || '';
    // a long message must not spill onto the letter wheel: shrink it until it fits in two lines
    msgEl.style.fontSize = '';
    let fs = parseFloat(getComputedStyle(msgEl).fontSize);
    while (text && msgEl.scrollHeight > msgEl.clientHeight + 1 && fs > 13) {
      fs -= 1; msgEl.style.fontSize = fs + 'px';
    }
    msgEl.style.opacity = text ? 1 : 0;
    clearTimeout(msgTimer);
    if (text) msgTimer = setTimeout(() => { msgEl.style.opacity = 0; }, 2200);
  }

  // ============================================================
  //  Word checking
  // ============================================================
  const praise = ['Отлично!', 'Здорово!', 'Молодец!', 'Верно!', 'Прекрасно!', 'Умница!'];

  function submit() {
    const w = currentWord();
    sel = [];
    if (w.length === 0) { updateWord(); return; }
    if (w.length < 3) { updateWord(); setMsg('Нужно хотя бы 3 буквы'); return; }

    const wi = lv.targets.find((t) => lv.words[t].n === w);
    wordEl.textContent = w;
    letterEls.forEach((el) => el.classList.remove('sel'));
    linesEl.innerHTML = '';
    $('sideLeft').classList.remove('show'); $('sideRight').classList.remove('show');

    if (wi !== undefined) {
      if (st.f.includes(w)) {
        flashWord(wi, 'flash');
        setMsg('Это слово уже найдено');
        haptic('warning');
        fadeWord('');
      } else {
        st.f.push(w);
        persist();
        refreshCells();
        flashWord(wi, 'pop');
        setMsg(praise[Math.floor(Math.random() * praise.length)], 'var(--ok)');
        haptic('success');
        fadeWord('good');
        afterFound();
      }
    } else if (lv.extra.has(w)) {
      if (!st.b.includes(w)) {
        st.b.push(w); addHints(HINTS_PER_BONUS);
        setMsg('Бонусное слово! ⭐ +' + HINTS_PER_BONUS + ' 💡', 'var(--ok)'); haptic('success');
      }
      else setMsg('Это слово уже найдено');
      fadeWord('good');
    } else {
      setMsg('Такого слова здесь нет');
      haptic('error');
      fadeWord('shake');
    }
  }

  function fadeWord(cls) {
    wordEl.className = cls;
    setTimeout(() => { if (!sel.length) { wordEl.textContent = ''; wordEl.className = ''; } }, 750);
  }

  function flashWord(wi, cls) {
    (lv.wordCells[wi] || []).forEach((k, n) => {
      const el = cellEls.get(k);
      setTimeout(() => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }, n * 60);
    });
  }

  let lastRewarded = false;   // did the level just completed give a hint?
  function afterFound() {
    // a word whose every cell is already visible (via hints / crossings) counts as found
    let changed = true;
    while (changed) {
      changed = false;
      for (const wi of lv.targets) {
        const n = lv.words[wi].n;
        if (!st.f.includes(n) && lv.wordCells[wi].every((k) => isOpen(k))) { st.f.push(n); changed = true; }
      }
    }
    persist(); refreshCells(); updateProgress();
    const done = lv.targets.every((wi) => st.f.includes(lv.words[wi].n));
    if (done && !st.d) {
      st.d = 1; persist();
      // hint reward only the first time a level is completed (not after "start again")
      lastRewarded = !st.r;
      if (!st.r) { st.r = 1; addHints(HINTS_PER_LEVEL); }
      setTimeout(showWin, 1100);
    }
  }

  // ============================================================
  //  Input: swipe or tap letters
  // ============================================================
  function hitLetter(x, y, generous) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < letterEls.length; i++) {
      const c = letterCenter(i);
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < c.r * (generous ? 1.15 : 0.85) && d < bestD) { best = i; bestD = d; }
    }
    return best;
  }
  function localPoint(e) {
    const r = wheelEl.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  wheelEl.addEventListener('pointerdown', (e) => {
    if (!lv) return;
    e.preventDefault();
    const p = localPoint(e);
    const i = hitLetter(p.x, p.y, true);
    if (i < 0) return;
    if (sel.length && !dragging) {
      // tap mode: add the letter, or remove it if it was the last one
      if (sel[sel.length - 1] === i) sel.pop();
      else if (!sel.includes(i)) sel.push(i);
      else return;
    } else {
      sel = [i];
    }
    haptic('tap');
    dragging = true; swiped = false; pointerPos = p;
    try { wheelEl.setPointerCapture(e.pointerId); } catch (err) {}
    updateWord();
  });

  wheelEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    e.preventDefault();
    const p = localPoint(e);
    pointerPos = p;
    const i = hitLetter(p.x, p.y, false);
    if (i >= 0) {
      if (!sel.includes(i)) { sel.push(i); swiped = true; haptic('tap'); updateWord(); return; }
      if (sel.length > 1 && sel[sel.length - 2] === i) { sel.pop(); swiped = true; updateWord(); return; }
    }
    drawLines();
  });

  function endDrag() {
    if (!dragging) return;
    dragging = false; pointerPos = null;
    const w = currentWord();
    if (swiped) { submit(); return; }
    // tap mode: auto-submit as soon as it matches a word that's still hidden
    const wi = lv.targets.find((t) => lv.words[t].n === w);
    if (w.length >= 3 && wi !== undefined && !st.f.includes(w)) { submit(); return; }
    updateWord();
  }
  wheelEl.addEventListener('pointerup', endDrag);
  wheelEl.addEventListener('pointercancel', endDrag);

  $('clearBtn').addEventListener('click', () => { sel = []; updateWord(); });
  $('checkBtn').addEventListener('click', () => { if (sel.length >= 3) submit(); });

  // ============================================================
  //  Buttons
  // ============================================================
  $('shuffleBtn').addEventListener('click', () => {
    sel = []; updateWord();
    const old = order.join();
    for (let t = 0; t < 5 && order.join() === old; t++) shuffleArr(order, Math.random);
    placeLetters(wheelEl.clientWidth);
  });

  $('hintBtn').addEventListener('click', () => {
    const open = lv.targets.filter((wi) => !st.f.includes(lv.words[wi].n));
    if (!open.length) return;
    if (save.hints <= 0) {
      setMsg('Подсказки закончились. Найди бонусное слово ⭐');
      clearTimeout(msgTimer); msgTimer = setTimeout(() => { msgEl.style.opacity = 0; }, 4000);
      haptic('warning');
      return;
    }
    // help with the word that is closest to being solved
    open.sort((a, b) => lv.wordCells[a].filter((k) => !isOpen(k)).length - lv.wordCells[b].filter((k) => !isOpen(k)).length);
    const wi = open[0];
    const k = lv.wordCells[wi].find((key) => !isOpen(key));
    if (!k) { afterFound(); return; }
    st.h.push(k);
    save.hints--; updateHints();
    persist(); refreshCells();
    const el = cellEls.get(k);
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    haptic('tap');
    afterFound();
  });

  // ---------- level menu ----------
  function showMenu() {
    // small grey line at the bottom of the menu: helps find out why full screen does not work
    if (tg && tg.initData) {
      $('tgInfo').textContent = 'Telegram ' + tg.version + ' · ' + tg.platform +
        ' · полный экран: ' + (tg.isFullscreen ? 'да' : 'нет') +
        (window.__fsError ? ' (' + window.__fsError + ')' : '') +
        ' · облако: ' + cloudStatus;
    }
    // levels in groups of 10, one group per garden plot
    const list = $('levelList'); list.innerHTML = '';
    let current = null;
    for (let p = 0; p < plotCount(); p++) {
      const info = plotInfo(p);
      const group = document.createElement('div'); group.className = 'lvl-group';
      const head = document.createElement('div'); head.className = 'lvl-head';
      let done = 0;
      for (let i = info.first; i < info.first + info.size; i++) if (isDone(i)) done++;
      head.innerHTML = '<span>' + info.theme.icon + ' ' + info.theme.name + '</span><small>' +
        info.season.name.toLowerCase() + ' · ' + (info.first + 1) + '–' + (info.first + info.size) +
        (done === info.size ? ' · ✓' : '') + '</small>';
      const grid = document.createElement('div'); grid.className = 'lvl-grid';
      for (let i = info.first; i < info.first + info.size; i++) {
        const l = LEVELS[i];
        const b = document.createElement('button');
        b.className = 'lvl' + (isDone(i) ? ' done' : '') + (isGold(i) ? ' gold' : '') + (l === lv ? ' current' : '');
        b.textContent = i + 1;
        b.addEventListener('click', () => { hide('menu'); openLevel(i); });
        if (l === lv) current = b;
        grid.appendChild(b);
      }
      group.appendChild(head); group.appendChild(grid); list.appendChild(group);
    }
    show('menu');
    // show the current level in the middle of the list
    if (current) list.scrollTop = Math.max(0, current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2);
  }
  function show(id) {
    $(id).classList.add('show');
    if (HAS_BACK) tgCall(() => tg.BackButton.show());
  }
  function hide(id) {
    $(id).classList.remove('show');
    if (HAS_BACK && !document.querySelector('.overlay.show')) tgCall(() => tg.BackButton.hide());
  }
  if (HAS_BACK) tgCall(() => tg.BackButton.onClick(() => {
    const top = [...document.querySelectorAll('.overlay.show')].pop();
    if (top) hide(top.id);
  }));

  $('menuBtn').addEventListener('click', showMenu);
  $('closeMenuBtn').addEventListener('click', () => hide('menu'));
  $('resetBtn').addEventListener('click', () => show('confirm'));
  $('confirmNo').addEventListener('click', () => hide('confirm'));
  $('confirmYes').addEventListener('click', () => {
    // bonus words and the "already rewarded" mark stay, so restarting can't farm hints
    const old = save.levels[lv.id] || {};
    save.levels[lv.id] = normLevel({ f: [], h: [], b: old.b || [], d: 0, r: old.r || 0, t: old.t || 0 });
    persist();
    hide('confirm'); hide('menu');
    openLevel(lv.index);
  });

  // ============================================================
  //  Garden: plots of 10 levels, each with its own season and theme
  // ============================================================
  const PLOT_SIZE = 10;
  const SEASONS = [
    { name: 'Весна', fx: '🌸', fxCount: 5,
      sky: ['#cdeefc', '#eef9ff'], ground: ['#a6dd7f', '#74bf58'],
      nightGround: ['#3f7a3a', '#27502a'],
      themes: [
        { name: 'Цветник', icon: '🌷', plants: ['🌷', '🌼', '🌸', '🌹', '🌺', '💐', '🌻', '🌷', '🌼', '🌸'], guests: ['🦋', '🐝'] },
        { name: 'Яблоневый сад', icon: '🌳', plants: ['🌳', '🌸', '🌳', '🌷', '🌳', '🌸', '🌼', '🌳', '🌸', '🌳'], guests: ['🐦', '🐝'] },
        { name: 'Грядки', icon: '🌱', plants: ['🌱', '🥬', '🌿', '🧅', '🥔', '🌱', '🥬', '🌿', '🧅', '🥔'], guests: ['🐛', '🐓'] },
      ] },
    { name: 'Лето', fx: '', fxCount: 0,
      sky: ['#8fd3f7', '#d6f0ff'], ground: ['#6cc24a', '#3f9a35'],
      nightGround: ['#2f6b3a', '#1f4a28'],
      themes: [
        { name: 'Ягодник', icon: '🍓', plants: ['🍓', '🍒', '🫐', '🍇', '🍓', '🍒', '🫐', '🍇', '🍓', '🍒'], guests: ['🐞', '🦋'] },
        { name: 'Огород', icon: '🍅', plants: ['🍅', '🥕', '🥒', '🌽', '🫑', '🥔', '🧄', '🍆', '🥬', '🍅'], guests: ['🐌', '🐝'] },
        { name: 'У пруда', icon: '🦆', plants: ['🌾', '🌿', '🍀', '🌼', '🌾', '🌿', '🍀', '🌼', '🌾', '🌿'], guests: ['🐸', '🦆'] },
      ] },
    { name: 'Осень', fx: '🍂', fxCount: 7,
      sky: ['#f6d9a8', '#fbeed6'], ground: ['#d9a441', '#b0702c'],
      nightGround: ['#7a5424', '#4e3418'],
      themes: [
        { name: 'Урожай', icon: '🎃', plants: ['🎃', '🍎', '🍐', '🌽', '🥔', '🍎', '🎃', '🍐', '🍇', '🥕'], guests: ['🦔', '🐓'] },
        { name: 'Грибная поляна', icon: '🍄', plants: ['🍄', '🌰', '🍂', '🍄', '🌲', '🍄', '🌰', '🍁', '🍄', '🌲'], guests: ['🦔', '🐿️'] },
        { name: 'Осенний лес', icon: '🍁', plants: ['🍁', '🌲', '🍂', '🌳', '🍁', '🌲', '🍂', '🌳', '🍁', '🌲'], guests: ['🦊', '🦉'] },
      ] },
    { name: 'Зима', fx: '❄️', fxCount: 9,
      sky: ['#c9d9ea', '#eef4fa'], ground: ['#ffffff', '#dde8f2'],
      nightGround: ['#c8d3e0', '#8a99ad'],
      themes: [
        { name: 'Зимний двор', icon: '⛄', plants: ['⛄', '🌲', '🎄', '⛄', '🌲', '🛷', '🎄', '⛄', '🌲', '🎄'], guests: ['🐦', '🐈'] },
        { name: 'Новый год', icon: '🎄', plants: ['🎄', '🎁', '🎄', '⛄', '🎁', '🎄', '🕯️', '🎁', '🎄', '⛄'], guests: ['🦌', '🐦'] },
        { name: 'Снежный лес', icon: '🌲', plants: ['🌲', '🌲', '⛄', '🌲', '🎄', '🌲', '🌲', '⛄', '🌲', '🌲'], guests: ['🐇', '🦊'] },
      ] },
  ];
  // where plants stand on a plot, in the order they appear: [left %, bottom %, size]
  const SPOTS = [
    [50, 4, 1.1], [26, 30, .9], [74, 30, .9], [38, 52, .75], [62, 52, .75],
    [15, 4, 1.1], [85, 4, 1.1], [50, 30, .9], [14, 52, .75], [86, 52, .75],
  ];

  function plotInfo(p) {
    const season = SEASONS[p % SEASONS.length];
    const theme = season.themes[Math.floor(p / SEASONS.length) % season.themes.length];
    const first = p * PLOT_SIZE;
    const size = Math.min(PLOT_SIZE, LEVELS.length - first);
    return { p, season, theme, first, size };
  }
  function plotOf(i) { return Math.floor(i / PLOT_SIZE); }
  function plantFor(i) { const t = plotInfo(plotOf(i)).theme; return t.plants[(i % PLOT_SIZE) % t.plants.length]; }
  function isDone(i) { const l = LEVELS[i]; return !!(l && save.levels[l.id] && save.levels[l.id].d); }
  // golden flower: level completed without a single hint
  function isGold(i) { return isDone(i) && !(save.levels[LEVELS[i].id].h || []).length; }
  function plotCount() { return Math.ceil(LEVELS.length / PLOT_SIZE); }
  function lastOpenPlot() {   // the plots she has reached so far
    let last = 0;
    LEVELS.forEach((_, i) => { if (isDone(i)) last = Math.max(last, plotOf(i)); });
    const firstUndone = LEVELS.findIndex((_, i) => !isDone(i));
    if (firstUndone >= 0) last = Math.max(last, plotOf(firstUndone));
    return Math.min(last, plotCount() - 1);
  }

  // ---------- win ----------
  // ---------- praise on the win screen ----------
  // [title, line under it]; a random one is picked, never the same twice in a row
  const PRAISE = {
    usual: [
      ['Молодец!', 'Все слова найдены!'], ['Отлично!', 'Так держать!'], ['Умница!', 'Голова работает как часы.'],
      ['Браво!', 'Кроссворд разгадан.'], ['Здорово!', 'Ещё одна победа.'], ['Вот это да!', 'Ни одно слово не ускользнуло.'],
      ['Прекрасно!', 'Цветок в саду уже растёт.'], ['Замечательно!', 'Слова сами складываются.'],
      ['Ура!', 'Уровень пройден.'], ['Чудесно!', 'Приятно посмотреть.'],
    ],
    gold: [
      ['Великолепно! ✨', 'Ни одной подсказки!'], ['Блестяще! ✨', 'Всё сама, от первой буквы до последней.'],
      ['Настоящий мастер слова! ✨', 'Без единой подсказки.'], ['Высший класс! ✨', 'Подсказки даже не понадобились.'],
      ['Золотые руки, золотая голова! ✨', 'Ни одной подсказки.'], ['Вот это эрудиция! ✨', 'Всё сама, без подсказок.'],
    ],
    bonus: [
      ['Какой богатый словарный запас! ⭐', 'Нашлись даже лишние слова.'], ['Нашлись даже лишние слова! ⭐', 'Вот это словарный запас.'],
      ['Слов больше, чем нужно было! ⭐', 'Отличная находчивость.'],
    ],
    morning: [['С добрым утром и с победой! ☀️', 'Отличное начало дня.']],
    evening: [['Отличное завершение дня! 🌙', 'Уровень пройден.']],
  };
  const BONUS_FOR_PRAISE = 3;   // this many bonus words in a level earns the "bonus" praise
  let lastPraise = '';
  function pickPraise(list) {
    const pool = list.length > 1 ? list.filter((p) => p[0] !== lastPraise) : list;
    const p = pool[Math.floor(Math.random() * pool.length)];
    lastPraise = p[0];
    return p;
  }
  function praiseFor(gold) {
    const st = save.levels[lv.id] || {};
    if (gold) return pickPraise(PRAISE.gold);
    if ((st.b || []).length >= BONUS_FOR_PRAISE) return pickPraise(PRAISE.bonus);
    const h = new Date().getHours();
    if (Math.random() < 0.25) {   // now and then, a greeting for the time of day
      if (h >= 5 && h < 11) return pickPraise(PRAISE.morning);
      if (h >= 20 || h < 2) return pickPraise(PRAISE.evening);
    }
    return pickPraise(PRAISE.usual);
  }

  function showWin() {
    const last = lv.index >= LEVELS.length - 1;
    const info = plotInfo(plotOf(lv.index));
    const plantEl = $('winPlant');
    const gold = isGold(lv.index);
    plantEl.textContent = plantFor(lv.index);
    plantEl.classList.toggle('gold', gold);
    plantEl.classList.remove('grow'); void plantEl.offsetWidth; plantEl.classList.add('grow');
    let grown = 0;
    for (let i = info.first; i < info.first + info.size; i++) if (isDone(i)) grown++;
    let [title, line] = praiseFor(gold);
    const n = lv.index + 1;
    let text = line + ' На участке «' + info.theme.name + '» выросло новое растение' + (gold ? ', и оно золотое ✨' : '') + '.';
    if (grown === info.size && !last) {
      const next = plotInfo(info.p + 1);
      title = 'Участок «' + info.theme.name + '» весь в цветах! ' + info.theme.icon;
      text = line + ' Дальше тебя ждёт новый участок: «' + next.theme.name + '» ' + next.theme.icon +
        ' (' + next.season.name.toLowerCase() + ').';
    }
    if (n % 100 === 0) title = n + ' уровней позади! Это настоящий рекорд! 🏆';
    else if (n % 50 === 0) title = 'Уже ' + n + ' уровней! Какая ты упорная! 🎉';
    if (last) { title = 'Все уровни пройдены! Ты чемпион! 👑'; text = line + ' Ты прошла все ' + LEVELS.length + ' уровней.'; }
    if (lastRewarded) text += ' Награда за уровень: +' + HINTS_PER_LEVEL + ' 💡';
    $('winTitle').textContent = title;
    $('winText').textContent = text;
    $('nextBtn').textContent = last ? 'К списку уровней' : 'Следующий уровень ▶';
    show('win');
  }
  function goNext() {
    if (lv.index >= LEVELS.length - 1) showMenu();
    else openLevel(lv.index + 1);
  }
  $('nextBtn').addEventListener('click', () => { hide('win'); goNext(); });
  $('levelNextBtn').addEventListener('click', goNext);
  $('winGardenBtn').addEventListener('click', () => { hide('win'); showGarden(lv.index, true); });

  // ---------- garden screen ----------
  let gardenThenNext = false, gardenPlot = 0, gardenGrow = -1;

  function renderPlot() {
    const info = plotInfo(gardenPlot);
    const { season, theme } = info;
    const dark = isDark();
    const sky = dark ? ['#0f1b3a', '#2a3a66'] : season.sky;
    const ground = dark ? season.nightGround : season.ground;
    $('garden').style.background =
      'linear-gradient(' + sky[0] + ', ' + sky[1] + ' 30%, ' + ground[0] + ' 30%, ' + ground[1] + ')';

    $('gTitle').textContent = theme.icon + ' ' + theme.name;
    $('gSub').textContent = season.name + ' · участок ' + (gardenPlot + 1);
    $('gPrev').disabled = gardenPlot <= 0;
    $('gNext').disabled = gardenPlot >= lastOpenPlot();

    $('gardenSky').innerHTML = dark
      ? '<span style="right:5%;top:4%">🌙</span><span class="star" style="left:10%;top:6%">✨</span>' +
        '<span class="star" style="left:34%;top:16%">✨</span><span class="star" style="left:60%;top:5%">✨</span>'
      : '<span style="right:5%;top:3%">☀️</span><span style="left:8%;top:4%">☁️</span>' +
        '<span style="left:44%;top:12%;font-size:1.8rem">☁️</span>';

    const fx = $('gardenFx'); fx.innerHTML = '';
    for (let k = 0; k < season.fxCount; k++) {
      const s = document.createElement('span');
      s.textContent = season.fx;
      const dur = 7 + (k % 4) * 1.5;
      s.style.left = (4 + (k * 37) % 90) + '%';
      s.style.animationDuration = dur + 's';
      s.style.animationDelay = -((k * 2.9) % dur) + 's';
      fx.appendChild(s);
    }

    const beds = $('beds'); beds.innerHTML = '';
    let grown = 0, golds = 0;
    for (let n = 0; n < info.size; n++) {
      const i = info.first + n;
      if (!isDone(i)) continue;
      grown++;
      const [x, y, sc] = SPOTS[n];
      const spot = document.createElement('div');
      spot.className = 'spot';
      spot.style.left = x + '%'; spot.style.bottom = y + '%';
      spot.style.setProperty('--s', sc);
      spot.style.zIndex = Math.round(100 - y);
      const p = document.createElement('span');
      p.className = 'plant' + (i === gardenGrow ? ' grow' : '');
      if (i === gardenGrow) p.style.animationDelay = '.35s';
      p.textContent = theme.plants[n % theme.plants.length];
      spot.appendChild(p);
      if (isGold(i)) {
        golds++;
        p.classList.add('gold');
        const sp = document.createElement('span'); sp.className = 'sparkle'; sp.textContent = '✨';
        sp.style.animationDelay = (n * 0.37) + 's';
        spot.appendChild(sp);
      }
      beds.appendChild(spot);
    }

    const guests = $('gardenGuests'); guests.innerHTML = '';
    const guestSpots = [[6, 34], [86, 44]];
    theme.guests.forEach((emo, k) => {
      if (grown < (k === 0 ? Math.ceil(info.size / 2) : info.size)) return;
      const s = document.createElement('span');
      s.textContent = emo;
      s.style.left = guestSpots[k][0] + '%'; s.style.top = guestSpots[k][1] + '%';
      s.style.animationDelay = (k * 0.8) + 's';
      guests.appendChild(s);
    });

    const left = info.size - grown;
    $('gardenCount').textContent = left === 0
      ? 'Участок расцвёл полностью! 🎉'
      : grown === 0
        ? 'Здесь пока пусто. Пройди уровень ' + (info.first + 1) + ', и появится первое растение.'
        : 'Выросло ' + grown + ' из ' + info.size + '. Ещё ' + left + ' ' + plural(left, 'уровень', 'уровня', 'уровней') + ' до полного цветения.';
    if (golds) $('gardenCount').textContent += ' Золотых: ' + golds + ' ✨';
  }
  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }

  function showGarden(growIndex, thenNext) {
    gardenThenNext = !!thenNext;
    gardenGrow = growIndex;
    gardenPlot = growIndex >= 0 ? plotOf(growIndex) : (lv ? Math.min(plotOf(lv.index), lastOpenPlot()) : 0);
    $('closeGardenBtn').textContent = gardenThenNext && lv.index < LEVELS.length - 1 ? 'Следующий уровень ▶' : 'Вернуться к игре';
    renderPlot();
    show('gardenView');
  }
  $('gPrev').addEventListener('click', () => { if (gardenPlot > 0) { gardenPlot--; gardenGrow = -1; renderPlot(); } });
  $('gNext').addEventListener('click', () => { if (gardenPlot < lastOpenPlot()) { gardenPlot++; gardenGrow = -1; renderPlot(); } });
  $('gardenBtn').addEventListener('click', () => showGarden(-1, false));
  $('gardenView').addEventListener('click', (e) => { if (e.target.id === 'gardenView') $('closeGardenBtn').click(); });
  $('closeGardenBtn').addEventListener('click', () => {
    hide('gardenView');
    if (gardenThenNext) { gardenThenNext = false; goNext(); }
  });
  // ---------- theme button ----------
  // red ✕ in the top corner: leave the game (progress is saved first)
  if (tg && tg.initData) {
    $('exitBtn').hidden = false;
    $('exitBtn').addEventListener('click', () => {
      persist(); clearTimeout(saveTimer); flushCloud();
      setTimeout(() => tgCall(() => tg.close()), 400);
    });
  }

  $('themeBtn').addEventListener('click', () => {
    save.theme = isDark() ? 'light' : 'dark';
    persist(); applyTheme();
  });

  // ============================================================
  //  Start
  // ============================================================
  let resizeTimer = null;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 80); });
  if (tg) ['viewportChanged', 'fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged']
    .forEach(ev => tgCall(() => tg.onEvent(ev, () => layout())));
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // no pinch zoom on iPad

  openLevel(currentIndexFromSave());
  loadCloud();
})();
