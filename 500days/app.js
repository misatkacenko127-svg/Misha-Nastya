(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a), pickOne = a => a[Math.random() * a.length | 0];
const Q = new URLSearchParams(location.search), TEST = Q.get('test') === 'misha';
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let W = innerWidth, H = innerHeight;

/* ---------- звук ---------- */
const song = $('#song'); let muted = false, AC = null, master, noiseBuf;
function audioOn() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = muted ? 0 : .5; master.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  if (AC && AC.state !== 'running') AC.resume().catch(() => {});
}
function tone(f, t = 0, len = .3, vol = .3, type = 'sine', to) {
  if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(), s = AC.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + len);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + .008); g.gain.exponentialRampToValueAtTime(.001, s + len);
  o.connect(g).connect(master); o.start(s); o.stop(s + len + .05);
}
function noise(f, len = .2, vol = .3, to, t = 0) {
  if (!AC) return; const n = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain(), s = AC.currentTime + t;
  n.buffer = noiseBuf; b.type = 'bandpass'; b.Q.value = .8; b.frequency.setValueAtTime(f, s); if (to) b.frequency.exponentialRampToValueAtTime(to, s + len);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.001, s + len);
  n.connect(b).connect(g).connect(master); n.start(s, Math.random() * .5); n.stop(s + len + .05);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
const sfx = {
  tap: () => { tone(190, 0, .14, .5, 'triangle', 90); noise(1800, .08, .25); },
  burst: () => { noise(500, .55, .8, 5000); tone(120, 0, .4, .6, 'sine', 40); [0, 2, 4, 5, 7].forEach((n, i) => tone(SCALE[n], .08 + i * .05, .6, .16, 'triangle')); },
  paper: () => { noise(2600, .22, .5, 900); noise(4200, .12, .3, 2000, .08); },
  land: () => { tone(120, 0, .09, .28, 'sine', 60); noise(1200, .05, .16); },
  good: n => { const b = SCALE[Math.min(n, 7)]; tone(b, 0, .5, .3, 'triangle'); tone(b * 1.5, .07, .55, .2, 'triangle'); tone(b * 2, .14, .6, .12); },
  bad: () => { tone(220, 0, .16, .26, 'triangle', 170); tone(165, .13, .24, .26, 'triangle', 120); },
  fly: () => noise(700, .28, .22, 3000),
  win: () => [0, 2, 3, 5, 7].forEach((n, i) => { tone(SCALE[n], i * .08, .55, .24, 'triangle'); tone(SCALE[n] / 2, i * .08, .5, .12); }),
  run: () => tone(420, 0, .16, .26, 'square', 980),
  stamp: () => { tone(90, 0, .22, .8, 'sine', 45); noise(700, .1, .5); }
};
$('#mute').onclick = e => {
  muted = !muted; e.currentTarget.setAttribute('aria-pressed', muted); song.muted = muted; if (master) master.gain.value = muted ? 0 : .5;
};
let songOn = false;
function primeSong() { // iPhone дозволяє звук тільки після дотику, тому готуємо пісню заздалегідь
  if (songOn) return; song.muted = true;
  const p = song.play(); if (p) p.then(() => { if (!songOn) { song.pause(); song.muted = muted; } }).catch(() => {});
}
function playSong() {
  if (songOn && !song.paused) return; songOn = true; song.muted = muted;
  try { song.currentTime = CFG.songStart; } catch (e) {}
  const p = song.play(); if (p) p.catch(() => { songOn = false; });
}
document.addEventListener('visibilitychange', () => {
  if (!songOn) return; if (document.hidden) song.pause(); else song.play().catch(() => {});
});

/* ---------- сніг і частинки ---------- */
const sc = $('#snow').getContext('2d'), fc = $('#fx').getContext('2d'); let flakes = [], parts = [], snowK = 1;
function resize() {
  W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2);
  for (const c of [sc, fc]) { c.canvas.width = W * d; c.canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
  flakes = Array.from({ length: Math.min(110, W * H / 5200 | 0) }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(.8, 3), p: rnd(0, 6) }));
}
const HEART = new Path2D('M0 10C-8 3-11 0-11-4.500-11-10-3-12 0-6 3-12 11-10 11-4.500 11 0 8 3 0 10z');
const COL = ['#e8365d', '#ff7d97', '#ffb454', '#fff7ea', '#c9d6ff'];
function burst(x, y, n = 24, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), v = rnd(.3, 1) * (o.v || 9);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 3), g: o.g ?? .22, r: rnd(0, 6), vr: rnd(-.2, .2), s: rnd(.5, 1.25) * (o.s || 1), c: pickOne(COL), k: o.e ? 'e' : (o.k || (Math.random() < .6 ? 'h' : 'c')), e: o.e, l: 1, d: rnd(.008, .02) });
  }
}
function rain(e, n = 26) {
  for (let i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(-H * .7, -30), vx: rnd(-.5, .5), vy: rnd(2, 4), g: .06, r: rnd(-.5, .5), vr: rnd(-.05, .05), s: rnd(.9, 1.7), k: e ? 'e' : 'c', e, c: pickOne(COL), l: 1, d: 0 });
}
let last = 0;
function loop(t) {
  const dt = Math.min(2.5, (t - last) / 16.67 || 1); last = t;
  sc.clearRect(0, 0, W, H); sc.fillStyle = '#fff';
  for (const f of flakes) {
    f.y += (.35 + f.r * .32) * dt * snowK; f.x += Math.sin(t / 1400 + f.p) * .35 * dt * (snowK > 2 ? 3 : 1);
    if (f.y > H + 4) { f.y = -4; f.x = rnd(0, W); }
    sc.globalAlpha = .25 + f.r * .2; sc.beginPath(); sc.arc(f.x, f.y, f.r, 0, 7); sc.fill();
  }
  fc.clearRect(0, 0, W, H);
  if (parts.length) {
    parts = parts.filter(p => p.l > 0 && p.y < H + 60);
    for (const p of parts) {
      p.vy += p.g * dt; p.vx *= 1 - .015 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.l -= p.d * dt;
      fc.save(); fc.globalAlpha = Math.max(0, Math.min(1, p.l * 2)); fc.translate(p.x, p.y); fc.rotate(p.r); fc.scale(p.s, p.s); fc.fillStyle = p.c;
      if (p.k === 'h') fc.fill(HEART); else if (p.k === 'c') { fc.scale(1, Math.cos(p.r * 3)); fc.fillRect(-5, -3, 10, 6); } else { fc.font = '24px serif'; fc.textAlign = 'center'; fc.fillText(p.e, 0, 8); }
      fc.restore();
    }
  }
  stepCards(dt); requestAnimationFrame(loop);
}
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function show(id) { $$('.scene').forEach(s => s.classList.toggle('on', s.id === id)); }

/* ---------- 1. конверт ---------- */
let taps = 0; const env = $('#envelope'), envHint = $('#envHint');
envHint.textContent = CFG.envelopeHints[0];
env.onclick = async () => {
  if (taps > 2) return; audioOn(); if (!taps) primeSong(); taps++; const [x, y] = mid(env);
  env.classList.remove('hit'); void env.offsetWidth;
  if (taps < 3) {
    env.classList.add('hit', 'c' + taps); sfx.tap(); buzz(25); burst(x, y + 6, 8 * taps, { v: 6, k: 'h', s: .8 }); envHint.textContent = CFG.envelopeHints[taps]; return;
  }
  envHint.style.visibility = 'hidden'; env.classList.add('open'); sfx.burst(); buzz([30, 40, 90]);
  await wait(190); flash(); burst(x, y, 70, { v: 17, up: 6 }); env.classList.add('gone');
  await wait(480); startLetter();
};

/* ---------- 2. лист ---------- */
const letter = $('#letter'), fTop = $('.fold.top'), fBot = $('.fold.bot'), lt = $('#letterText'), letHint = $('#letHint');
let chars = [], fold = 0, fast = false;
const split = s => window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('uk', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : s.match(/[\s\S]\uFE0F|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g);
function buildLetter() {
  lt.textContent = ''; chars = [];
  [['h2', CFG.letterTitle], ...CFG.letter.map(t => ['p', t]), ['p', CFG.letterEnd, 'end']].forEach(([tag, text, cls]) => {
    const el = document.createElement(tag); if (cls) el.className = cls;
    split(text).forEach((c, i, a) => { const s = document.createElement('s'); s.textContent = c; el.append(s); chars.push({ s, c, end: cls, stop: i === a.length - 1 }); });
    lt.append(el);
  });
  let f = 31; do lt.style.fontSize = f + 'px'; while (lt.scrollHeight > lt.clientHeight && (f -= .5) > 13);
}
function startLetter() {
  show('s-letter'); buildLetter(); if (document.fonts) document.fonts.ready.then(() => { if (!fold) buildLetter(); });
  letter.classList.add('in'); letHint.textContent = CFG.letterHints[0];
}
let dragY = null, moved = 0;
const setFold = p => { if (fold === 0) fTop.style.transform = `rotateX(${-180 + 180 * p}deg)`; else if (fold === 1) fBot.style.transform = `rotateX(${180 - 180 * p}deg)`; };
letter.onpointerdown = e => { if (fold > 1) { fast = true; return; } dragY = e.clientY; moved = 0; letter.classList.remove('snap', 'in'); try { letter.setPointerCapture(e.pointerId); } catch (x) {} };
letter.onpointermove = e => { if (dragY === null) return; moved = Math.abs(e.clientY - dragY); setFold(Math.min(.95, moved / (letter.offsetHeight / 2))); };
letter.onpointercancel = () => { if (dragY !== null) { dragY = null; letter.classList.add('snap'); setFold(0); } };
letter.onpointerup = () => {
  if (dragY === null) return; dragY = null; letter.classList.add('snap');
  if (moved > 10 && moved < 45) return setFold(0);
  audioOn(); sfx.paper(); buzz(15); setFold(1); fold++;
  if (fold === 1) letHint.textContent = CFG.letterHints[1];
  else { letHint.textContent = ''; letter.classList.add('done'); playSong(); setTimeout(typeLetter, 650); }
};
async function typeLetter() {
  for (const o of chars) {
    o.s.classList.add('v'); const c = o.c; let d = CFG.typeSpeed;
    if (/\p{Extended_Pictographic}/u.test(c)) { const [x, y] = mid(o.s); burst(x, y, o.end ? 14 : 6, { v: 5, k: 'h', s: .7 }); buzz(12); d = 170; }
    else if (o.end) d = 85; else if (c === ',') d = 200; else if (/[.!?]/.test(c)) d = 420;
    if (o.stop) d = 700; await wait(fast ? d / 5 : d);
  }
  await wait(300); $('#letNext').classList.add('on');
}
$('#letNext').onclick = () => { sfx.fly(); initGame(); show('s-game'); document.body.classList.add('dim'); };

/* ---------- 3. гра ---------- */
const table = $('#table'), hud = $('#hud'); let cards = [], cw, ch, task = -1, zTop = 10, wrongs = 0, idle = 0, combo = 0, playing = false, area;
CFG.photos.forEach(p => { const i = new Image(); i.src = `photos/${p[0]}.jpg`; });
function initGame() { $('#gameIntro h1').textContent = CFG.gameTitle; $('#gameIntro p').textContent = CFG.gameText; $('#collage h2').textContent = CFG.gameEnd; }
function measure() {
  cw = Math.min(W * .37, 210, (H - 190) * .29); ch = cw * 1.42;
  table.style.setProperty('--cw', cw * 2 + 'px'); table.style.setProperty('--ch', ch * 2 + 'px');
  const w = Math.min(W, 900); area = { x0: (W - w) / 2 + cw * .5 + 6, x1: (W + w) / 2 - cw * .5 - 6, y0: 128 + ch * .5, y1: H - ch * .5 - 24 };
}
$('#gameStart').onclick = async () => {
  audioOn(); sfx.tap(); $('#gameIntro').classList.add('off'); measure();
  const order = CFG.photos.map((p, i) => ({ p, k: Math.random() })).sort((a, b) => a.k - b.k), n = order.length;
  const cols = W > 700 ? 5 : 3, rows = Math.ceil(n / cols);
  cards = order.map(({ p }, i) => {
    const el = document.createElement('div'); el.className = 'ph'; el.innerHTML = `<img src="photos/${p[0]}.jpg" alt="" draggable="false">`;
    const c = i % cols, r = i / cols | 0, last = r === rows - 1 ? (n - r * cols) : cols;
    const tx = area.x0 + (area.x1 - area.x0) * (last > 1 ? c / (last - 1) : .5) + rnd(-.13, .13) * cw, ty = area.y0 + (area.y1 - area.y0) * (r / (rows - 1)) + rnd(-.12, .12) * ch;
    const o = { el, id: p[0], tags: p[1].split(' '), tx, ty, tr: rnd(-17, 17), ts: 1, x: W / 2 + rnd(-60, 60), y: -ch, r: rnd(-90, 90), s: 1.7, vx: 0, vy: 0, vr: 0, vs: 0, hold: true, st: 'on', z: 0 };
    clampT(o); el.style.transform = `translate(${o.x}px,${-ch * 3}px) scale(.5)`; table.append(el); bind(o); return o;
  });
  // порядок падіння випадковий, щоб купка лежала природно
  for (const o of [...cards].sort(() => Math.random() - .5)) { o.z = ++zTop; o.el.style.zIndex = o.z; o.hold = false; setTimeout(() => sfx.land(), 230); await wait(95); }
  await wait(500); hud.classList.add('on'); playing = true; nextTask();
};
function clampT(o) { o.tx = Math.max(area.x0, Math.min(area.x1, o.tx)); o.ty = Math.max(area.y0, Math.min(area.y1, o.ty)); }
function stepCards(dt) {
  if (!cards.length) return; const n = dt > 1.4 ? 2 : 1, h = dt / n;
  for (const o of cards) {
    if (o.hold) continue;
    for (let i = 0; i < n; i++) {
      const k = o.drag ? .35 : .1, d = Math.pow(o.drag ? .55 : .74, h);
      o.vx = (o.vx + (o.tx - o.x) * k * h) * d; o.vy = (o.vy + (o.ty - o.y) * k * h) * d; o.vr = (o.vr + (o.tr - o.r) * .1 * h) * Math.pow(.78, h); o.vs = (o.vs + (o.ts - o.s) * .14 * h) * Math.pow(.72, h);
      o.x += o.vx * h; o.y += o.vy * h; o.r += o.vr * h; o.s += o.vs * h;
    }
    const tilt = o.drag ? Math.max(-14, Math.min(14, o.vx * .7)) : 0;
    o.el.style.transform = `translate3d(${o.x - cw}px,${o.y - ch}px,0) rotate(${o.r + tilt}deg) scale(${Math.max(.01, o.s) / 2})`;
  }
}
const top = o => { o.z = ++zTop; o.el.style.zIndex = o.z; };
function bind(o) {
  let sx, sy, ox, oy, mv, on = false; const el = o.el;
  el.onpointerdown = e => { if (!playing || o.st !== 'on') return; e.preventDefault(); on = true; mv = false; sx = e.clientX; sy = e.clientY; ox = o.tx - sx; oy = o.ty - sy; try { el.setPointerCapture(e.pointerId); } catch (x) {} o.ts = 1.05; };
  el.onpointermove = e => {
    if (!on) return; if (!mv && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) { mv = true; o.drag = true; top(o); el.classList.add('lift'); o.ts = 1.12; idle = 0; }
    if (mv) { o.tx = e.clientX + ox; o.ty = e.clientY + oy; }
  };
  const up = e => {
    if (!on) return; on = false; o.ts = 1;
    if (mv) { o.drag = false; el.classList.remove('lift'); o.tx += o.vx * 5; o.ty += o.vy * 5; o.tr = Math.max(-20, Math.min(20, o.tr + o.vx * .5)); clampT(o); sfx.land(); }
    else if (e.type === 'pointerup') choose(o);
  };
  el.onpointerup = up; el.onpointercancel = up;
}
const left = () => cards.filter(o => o.st === 'on' && o.tags.includes(CFG.tasks[task].tag));
async function nextTask() {
  task++; if (task >= CFG.tasks.length) return finishGame();
  const n = left().length; if (!n) return nextTask();
  const tt = $('#taskText'); tt.classList.add('out'); await wait(260); tt.textContent = CFG.tasks[task].text; tt.classList.remove('out');
  $('#pips').innerHTML = '<i></i>'.repeat(n); wrongs = 0; idle = 0; combo = 0; playing = true;
}
async function choose(o) {
  if (!playing || o.st !== 'on') return; idle = 0;
  if (!o.tags.includes(CFG.tasks[task].tag)) {
    o.el.classList.add('no'); o.vr = 9; o.vx = 14; setTimeout(() => { o.vx = -14; o.vr = -9; }, 90); setTimeout(() => o.el.classList.remove('no'), 500);
    sfx.bad(); buzz([20, 30, 20]); toast(pickOne(CFG.wrong)); combo = 0; if (++wrongs % 3 === 0) hint(); return;
  }
  wrongs = 0; o.st = 'win'; top(o); o.el.style.zIndex = 5000 + zTop; o.el.classList.remove('hinted'); o.el.classList.add('win'); buzz(30); sfx.good(combo++);
  const px = o.x, py = o.y; burst(px, py, 30, { v: 11 });
  for (const c of cards) if (c.st === 'on') { const dx = c.x - px, dy = c.y - py, q = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - q / (cw * 2)); c.vx += dx / q * f * 16; c.vy += dy / q * f * 16; c.vr += rnd(-5, 5) * f; }
  o.tx = W / 2; o.ty = H * .52; o.tr = rnd(-3, 3); o.ts = Math.min(2.1, W * .8 / cw, H * .58 / ch);
  const done = left().length === 0, pip = $('#pips i:not(.f):not(.r)'); if (pip) pip.classList.add('r'); if (done) playing = false;
  await wait(900); sfx.fly(); const [hx, hy] = pip ? mid(pip) : [W / 2, 90]; o.tx = hx; o.ty = hy; o.ts = .06; o.tr = 200;
  await wait(330); o.el.remove(); o.st = 'off'; if (pip) pip.classList.add('f'); burst(hx, hy, 10, { v: 5, k: 'h', s: .6 });
  if (done) {
    await wait(280); const last = task === CFG.tasks.length - 1;
    if (!last) { const b = $('#banner'); $('span', b).textContent = CFG.praise[task % CFG.praise.length]; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); sfx.win(); rain(null, 30); await wait(1250); }
    nextTask();
  }
}
let toastT; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1500); }
function hint() {
  if (!playing) return; const a = left(); if (!a.length) return; const o = pickOne(a); idle = 0; top(o);
  o.el.classList.remove('hinted'); void o.el.offsetWidth; o.el.classList.add('hinted'); o.ts = 1.15; o.vr = 7; setTimeout(() => { if (o.st === 'on') o.ts = 1; o.el.classList.remove('hinted'); }, 2400);
}
$('#hintBtn').onclick = () => { sfx.tap(); hint(); };
setInterval(() => { if (playing && !document.hidden && ++idle >= 14) hint(); }, 1000);
async function finishGame() {
  playing = false; cards = []; hud.classList.remove('on'); $('#collage').classList.add('on'); sfx.win();
  const hb = $('#heart'), pos = []; [[.5, 1.5, 2.5 + 0, 3.5], [0, 1, 2, 3, 4], [.5, 1.5, 2.5, 3.5], [1, 2, 3], [1.5, 2.5], [2]].forEach((r, y) => r.forEach(x => pos.push([x, y])));
  [0, 1, 2, 3].forEach(i => { pos[i][0] = [.35, 1.3, 2.7, 3.65][i]; });
  const cx = 50, imgs = CFG.photos.map((p, i) => {
    const m = new Image(); m.src = `photos/${p[0]}.jpg`; m.alt = ''; const [x, y] = pos[i % pos.length];
    m.style.left = x * 20.2 + '%'; m.style.top = y * 16.6 + '%'; m.style.opacity = 0; m.style.transform = `translate(${rnd(-W, W)}px,${rnd(-H, H)}px) rotate(${rnd(-300, 300)}deg) scale(2)`; hb.append(m); return m;
  });
  await wait(250);
  for (const [i, m] of imgs.entries()) { m.style.opacity = 1; m.style.transform = 'none'; tone(SCALE[i % 8], .2, .3, .12, 'triangle'); await wait(85); }
  await wait(900); hb.classList.add('beat'); const [x, y] = mid(hb); burst(x, y, 90, { v: 18, up: 5 }); flash(); sfx.win(); buzz([40, 60, 40]); $('#collage').classList.add('end');
}
$('#gameNext').onclick = () => { sfx.fly(); startDate(); };

/* ---------- 4–5. вибір ---------- */
const choice = {};
function buildPick(id, title, list, onSel, onOk) {
  const s = $(id), box = $('.cards', s), ok = $('.pick-foot .btn', s); $('h1', s).textContent = title; box.textContent = ''; box.classList.remove('has'); ok.disabled = true; let cur = null;
  list.forEach((d, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--i', i); b.innerHTML = ART[d.id] + '<span></span>'; $('span', b).textContent = d.name;
    b.onclick = () => { audioOn(); if (cur === d) return; cur = d; $$('.card', box).forEach(c => { c.classList.toggle('sel', c === b); c.setAttribute('aria-pressed', c === b); }); box.classList.add('has'); ok.disabled = false; sfx.good(i + 1); buzz(20); onSel(d, b); }; box.append(b);
  });
  ok.onclick = () => { if (!cur) return; sfx.win(); burst(W / 2, H * .6, 50, { v: 15 }); onOk(cur); };
}
function mood(id) {
  document.body.classList.toggle('cinema', id === 'movie'); snowK = id === 'walk' ? 5 : 1;
}
function startDate() {
  buildPick('#s-date', CFG.dateTitle, CFG.dates, (d, b) => {
    mood(d.id); const [x, y] = mid(b);
    if (d.id === 'gift') burst(x, y, 60, { v: 14, k: 'c' }); else if (d.id === 'skate') burst(x, y, 26, { v: 10, e: '❄️', s: .7 }); else if (d.id === 'movie') burst(x, y, 24, { v: 11, e: '🍿', s: .9 }); else burst(x, y, 20, { v: 9, k: 'h' });
  }, d => { choice.d = d; mood(''); startFood(); });
  show('s-date'); setupRunaway();
}
function setupRunaway() {
  const b = $('#runaway'); let n = 0, x, y, busy = false; b.textContent = CFG.runaway[0]; b.style.opacity = 1; b.classList.add('idle');
  const put = (r = 0) => { b.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`; };
  const home = () => { const f = $('#s-date .pick-foot').getBoundingClientRect(); x = (W - b.offsetWidth) / 2; y = Math.min(H - 54, f.bottom + 6); put(); };
  requestAnimationFrame(() => { home(); requestAnimationFrame(() => b.classList.remove('idle')); });
  const run = e => {
    if (e) e.preventDefault(); if (busy) return; busy = true; setTimeout(() => { busy = false; }, 260);
    audioOn(); burst(x + b.offsetWidth / 2, y + 22, 8, { v: 5, k: 'c', s: .7 }); n++;
    if (n >= CFG.runaway.length - 1) { b.textContent = CFG.runaway[CFG.runaway.length - 1]; sfx.win(); x = (W - b.offsetWidth) / 2; y = H - 60; put(); b.style.pointerEvents = 'none'; setTimeout(() => { y = H + 90; put(50); b.style.opacity = 0; }, 1300); return; }
    sfx.run(); buzz(15); b.textContent = CFG.runaway[n]; const px = x, py = y; let i = 0;
    do { x = rnd(10, W - b.offsetWidth - 10); y = rnd(70, H - 60); } while (Math.hypot(x - px, y - py) < Math.min(W, H) * .35 && ++i < 40); put(rnd(-12, 12));
  };
  b.style.pointerEvents = 'auto'; b.onpointerdown = run; b.onpointerenter = e => { if (e.pointerType === 'mouse') run(e); }; b.onclick = e => { if (e.detail === 0) run(e); };
}
function startFood() {
  buildPick('#s-food', CFG.foodTitle, CFG.foods, d => rain(d.fx), d => { choice.f = d; startTicket(); }); show('s-food');
}

/* ---------- 6. квиток ---------- */
function startTicket() {
  $('#tDate').textContent = choice.d.name; $('#tFood').textContent = choice.f.name; $('#tArt1').innerHTML = ART[choice.d.id]; $('#tArt2').innerHTML = ART[choice.f.id];
  show('s-ticket'); setTimeout(() => { sfx.stamp(); buzz(60); burst(W / 2, H * .45, 60, { v: 15 }); }, 1500);
  if (!TEST) try { localStorage.setItem('days500done', '1'); } catch (e) {}
}
$('#share').onclick = async e => {
  const b = e.currentTarget, text = CFG.shareText(choice.d.name, choice.f.name);
  if (navigator.share) { try { await navigator.share({ text }); } catch (x) {} return; }
  try { await navigator.clipboard.writeText(text); b.textContent = 'Скопійовано, встав Міші в чат'; } catch (x) { b.textContent = 'Зроби скріншот для Міші'; }
};
$('#home').onclick = () => { try { if (TEST) sessionStorage.setItem('days500skip', '1'); } catch (e) {} };

/* ---------- старт ---------- */
addEventListener('resize', () => { const ow = W; resize(); if (cards.length && ow !== W) { measure(); cards.forEach(clampT); } });
document.addEventListener('gesturestart', e => e.preventDefault());
resize(); requestAnimationFrame(loop);
const s = TEST && Q.get('s');   // для перевірки: &s=letter | game | heart | date | food | ticket
if (s === 'letter') startLetter(); else if (s === 'game') { initGame(); show('s-game'); document.body.classList.add('dim'); }
else if (s === 'heart') { initGame(); show('s-game'); $('#gameIntro').classList.add('off'); finishGame(); }
else if (s === 'date') startDate(); else if (s === 'food') { choice.d = CFG.dates[0]; startFood(); }
else if (s === 'ticket') { choice.d = CFG.dates[0]; choice.f = CFG.foods[0]; startTicket(); } else show('s-envelope');
})();
