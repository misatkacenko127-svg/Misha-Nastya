(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a), pickOne = a => a[Math.random() * a.length | 0];
const Q = new URLSearchParams(location.search), TEST = Q.get('test') === 'misha';
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
let W = innerWidth, H = innerHeight;
// камера: зсув міста, наближення, нахил неба, яскравість
const CAMS = { 's-envelope': [0, 0, 1, 0, 1], 's-letter': [-14, 70, 1.06, -.05, .92], 's-game': [16, 150, 1.12, -.12, .55], 's-tease': [-10, 0, 1.12, -.02, .95], 's-love': [30, 10, 1.45, .04, .9], 's-date': [18, 110, 1.05, -.1, .75], 's-food': [-18, 110, 1.08, -.1, .75], 's-place': [10, 70, 1.12, -.07, .85], 's-ticket': [0, 60, 1.05, -.05, .85], 's-say': [34, 0, 1.6, .05, .95], 's-hint': [0, 40, 1.15, -.03, .8] };
const CAM = { sky: 0, amb: 1 };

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
const GL = (() => { // небо: хмари, зорі, місяць і сяйво малює відеокарта
  const cv = $('#sky'); let g; try { g = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' }); } catch (e) {} if (!g) return null;
  const fs = `precision highp float;uniform vec2 R;uniform float T,C,A;
float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float F(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(11.7,5.3);a*=.5;}return s;}
void main(){vec2 u=gl_FragCoord.xy/R;float asp=R.x/R.y;vec2 p=vec2((u.x-.5)*asp,u.y-C);
vec3 c=mix(vec3(.95,.52,.42),vec3(.62,.24,.46),smoothstep(.1,.34,p.y));c=mix(c,vec3(.25,.13,.40),smoothstep(.26,.58,p.y));c=mix(c,vec3(.055,.045,.15),smoothstep(.5,1.02,p.y));
vec2 g=p*70.;vec2 id=floor(g);float k=h(id);vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;float st=smoothstep(.10,.0,length(o))*step(.90,k)*(.55+.45*sin(T*1.6+k*90.));c+=st*smoothstep(.36,.75,p.y)*vec3(.9,.92,1.);
vec2 m=vec2(asp*.24,.845);float d=length(p-m);float disc=smoothstep(.047,.044,d);float cr=F((p-m)*34.);
float w=sin(p.x*3.+T*.11+F(vec2(p.x*2.,T*.05))*4.);float au=exp(-pow((p.y-.66-w*.06)*9.,2.))*F(vec2(p.x*7.+T*.12,p.y*1.4));c+=au*vec3(.85,.22,.50)*.55;
c+=vec3(1.,.82,.62)*(.34*exp(-d*6.)+.30*exp(-d*22.));c=mix(c,vec3(1.,.95,.84)*(.80+.28*cr),disc);
float q=F(vec2(p.x*2.1+T*.016,p.y*5.2-T*.004)+F(p*2.6+T*.012)*.9);float cl=smoothstep(.50,.86,q)*smoothstep(.2,.42,p.y);vec3 lit=mix(vec3(.30,.17,.42),vec3(1.,.74,.66),exp(-d*2.7)*.9+.12*smoothstep(.6,.3,p.y));c=mix(c,lit,cl*.62);
gl_FragColor=vec4(c*A+(h(gl_FragCoord.xy+T)-.5)*.018,1.);}`;
  const sh = (t, x) => { const o = g.createShader(t); g.shaderSource(o, x); g.compileShader(o); return o; }, pr = g.createProgram();
  g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); g.attachShader(pr, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) return null; g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(pr, 0, 'a');
  const al = g.getAttribLocation(pr, 'a'); g.enableVertexAttribArray(al); g.vertexAttribPointer(al, 2, g.FLOAT, false, 0, 0);
  const U = x => g.getUniformLocation(pr, x), uR = U('R'), uT = U('T'), uC = U('C'), uA = U('A'); let cam = 0, amb = 0, slow = 0, q = .6, lt = 0;
  cv.addEventListener('webglcontextlost', () => { cv.style.display = 'none'; });
  const size = () => { cv.width = Math.min(900, W * q) | 0; cv.height = cv.width * H / W | 0; g.viewport(0, 0, cv.width, cv.height); };
  return { size, draw(t) {
    if (t - lt < 30) return; if (lt && t - lt > 70 && t - lt < 400 && ++slow > 25 && q > .3) { q *= .7; slow = 0; size(); } lt = t;
    cam += (CAM.sky - cam) * .025; amb += (CAM.amb - amb) * .03; g.uniform2f(uR, cv.width, cv.height); g.uniform1f(uT, t / 1000 + 40); g.uniform1f(uC, cam); g.uniform1f(uA, amb); g.drawArrays(g.TRIANGLES, 0, 3);
  } };
})();
const BOKEH = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fffc'); r.addColorStop(.6, '#fff6'); r.addColorStop(1, '#fff0'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return c; })();
(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 26; } x.putImageData(d, 0, 0); $('#grain').style.backgroundImage = `url(${c.toDataURL()})`; })();
const sc = $('#snow').getContext('2d'), fc = $('#fx').getContext('2d'); let flakes = [], parts = [], snowK = 1;
function resize() {
  W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2);
  for (const c of [sc, fc]) { c.canvas.width = W * d; c.canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); }
  flakes = Array.from({ length: Math.min(130, W * H / 4600 | 0) }, (_, i) => ({ x: rnd(0, W), y: rnd(0, H), r: i < 9 ? rnd(9, 20) : Math.pow(Math.random(), 2) * 2.6 + .6, p: rnd(0, 6) }));
  if (GL) GL.size();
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
    const big = f.r > 8; f.y += (big ? 1.5 + f.r * .05 : .3 + f.r * .34) * dt * snowK; f.x += Math.sin(t / 1400 + f.p) * .35 * dt * (snowK > 2 ? 3 : 1);
    if (f.y > H + f.r) { f.y = -f.r; f.x = rnd(0, W); }
    if (big) { sc.globalAlpha = .13; sc.drawImage(BOKEH, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); continue; }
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
  if (GL) GL.draw(t); stepCards(dt); requestAnimationFrame(loop);
}
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
const world = $('#world');
function show(id) {
  const c = CAMS[id] || CAMS['s-envelope']; world.style.setProperty('--cx', c[0] + 'px'); world.style.setProperty('--cy', c[1] + 'px'); world.style.setProperty('--cz', c[2]); CAM.sky = c[3]; CAM.amb = c[4];
  document.body.classList.toggle('dim', c[4] < .8); document.body.classList.add('cut'); setTimeout(() => document.body.classList.remove('cut'), 750);
  $$('.scene').forEach(s => s.classList.toggle('on', s.id === id));
}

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
$('#letNext').onclick = () => { sfx.fly(); initGame(); show('s-game'); };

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
$('#gameNext').onclick = () => { sfx.fly(); startTease(); };

/* ---------- 3½. ти масінька? ---------- */
let enough = 0, noes = 0, busyT = false; const tz = $('#s-tease'), bear = $('#bear');
const say = { be: i => { const f = [330, 262][i % 2]; tone(f, 0, .13, .34, 'square', f * .8); tone(f * 2.02, 0, .11, .12, 'sawtooth', f * 1.5); } };
function startTease(second) {
  busyT = false; tz.classList.remove('scatter'); bear.setAttribute('class', ''); $('h1', tz).textContent = CFG.teaseTitle; $('#tryNo').textContent = second ? CFG.secondTry : '';
  $('#tYes').textContent = CFG.teaseYes; $('#tNo').textContent = CFG.teaseNo; $('#tEnough').textContent = CFG.teaseEnough; show('s-tease');
}
$('#tYes').onclick = async () => {
  if (busyT) return; busyT = true; audioOn(); bear.setAttribute('class', 'love'); sfx.win(); buzz([30, 40, 60]); const [x, y] = mid(bear); burst(x, y, 70, { v: 15, k: 'h', s: 1.2 }); await wait(1500); startDate();
};
$('#tNo').onclick = async () => {
  if (busyT) return; busyT = true; noes++; audioOn(); sfx.run(); buzz(30); bear.setAttribute('class', 'tease');
  $$('.fly', tz).forEach((e, i) => { const a = [-1.6, 2.7, .5, 1.6][i % 4] + rnd(-.4, .4); e.style.setProperty('--fx', Math.cos(a) * W * 1.3 + 'px'); e.style.setProperty('--fy', Math.sin(a) * H * 1.1 + 'px'); e.style.setProperty('--fr', rnd(-200, 200) + 'deg'); });
  tz.classList.add('scatter'); const box = $('#bebe'), end = performance.now() + 3000; let i = 0;
  while (performance.now() < end) {
    const w = document.createElement('span'); w.textContent = CFG.bebe[i % CFG.bebe.length]; w.style.color = COL[i % 5]; w.style.fontSize = Math.min(W * .15, 90) * rnd(.6, 1.15) + 'px'; w.style.setProperty('--r', rnd(-22, 22) + 'deg'); box.append(w);
    const up = i % 2; w.style.left = rnd(6, Math.max(8, W - w.offsetWidth - 6)) + 'px'; w.style.top = (up ? rnd(.06, .26) : rnd(.68, .88)) * H + 'px'; setTimeout(() => w.remove(), 1150); say.be(i); buzz(12); i++; await wait(170);
  }
  await wait(250); bear.setAttribute('class', ''); tz.classList.remove('scatter'); $('#tYes').style.setProperty('--g', Math.min(1.35, 1 + noes * .07)); sfx.paper(); await wait(600); busyT = false;
};
$('#tEnough').onclick = async () => {
  if (busyT) return; busyT = true; audioOn(); if (++enough > 1) { sfx.fly(); return startDate(); }
  sfx.paper(); const p = $('#loveText'), b = $('#loveNext'); b.textContent = CFG.secondTry; b.classList.remove('on'); p.textContent = ''; const cs = split(CFG.love).map(c => { const s = document.createElement('s'); s.textContent = c; p.append(s); return s; });
  show('s-love'); await wait(900);
  for (const s of cs) { s.classList.add('v'); const hrt = /\p{Extended_Pictographic}/u.test(s.textContent); if (hrt) { const [x, y] = mid(s); burst(x, y, 16, { v: 7, k: 'h' }); sfx.good(4); buzz(20); } await wait(hrt ? 260 : s.textContent === ',' ? 260 : 50); }
  await wait(500); b.classList.add('on');
};
$('#loveNext').onclick = () => { sfx.good(3); startTease(true); };

/* ---------- 4–5. вибір ---------- */
const choice = {};
function buildPick(id, title, list, onSel, onOk) {
  const s = $(id), box = $('.cards', s), ok = $('.pick-foot .btn', s); $('h1', s).textContent = title; box.textContent = ''; box.classList.remove('has'); ok.disabled = true; let cur = null;
  list.forEach((d, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--i', i); b.innerHTML = ART[d.id] + '<span></span>'; $('span', b).append(Object.assign(document.createElement('b'), { textContent: d.name })); if (d.desc) $('span', b).append(Object.assign(document.createElement('small'), { textContent: d.desc }));
    b.onclick = () => { audioOn(); if (cur === d) return; cur = d; $$('.card', box).forEach(c => { c.classList.toggle('sel', c === b); c.setAttribute('aria-pressed', c === b); }); box.classList.add('has'); ok.disabled = false; sfx.good(i + 1); buzz(20); onSel(d, b); }; box.append(b);
  });
  ok.onclick = () => { if (!cur) return; sfx.win(); burst(W / 2, H * .6, 50, { v: 15 }); onOk(cur); };
}
function mood(id) {
  snowK = id === 'steps' ? 5 : 1;
}
function startDate() {
  buildPick('#s-date', CFG.dateTitle, CFG.dates, (d, b) => {
    mood(d.id); const [x, y] = mid(b);
    const E = { future: '🍂', steps: '☕️', sweet: '🍰', wish: '⭐️' }; burst(x, y, 26, { v: 12, e: E[d.id], s: .9 });
  }, d => { choice.d = d; mood(''); startFood(); });
  show('s-date'); setupRunaway();
}
function setupRunaway() {
  const b = $('#runaway'); let n = 0, x, y, busy = false; b.textContent = CFG.runaway[0]; b.classList.add('idle');
  const put = (r = 0) => { b.style.transform = `translate(${x}px,${y}px) rotate(${r}deg)`; };
  const home = () => { const f = $('#s-date .pick-foot').getBoundingClientRect(); x = (W - b.offsetWidth) / 2; y = Math.min(H - 54, f.bottom + 6); put(); };
  b.style.opacity = 0; setTimeout(() => { home(); b.style.opacity = 1; setTimeout(() => b.classList.remove('idle'), 60); }, 1300);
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
  buildPick('#s-food', CFG.foodTitle, CFG.foods, d => rain(d.fx), d => { choice.f = d; startPlace(); }); show('s-food');
}
function startPlace() {
  buildPick('#s-place', CFG.placeTitle, CFG.places, d => rain(d.fx, 18), d => { choice.p = d; startTicket(); }); show('s-place');
}

/* ---------- 6. квиток ---------- */
function startTicket() {
  $('#tDate').textContent = choice.d.name; $('#tFood').textContent = choice.f.name; $('#tPlace').textContent = choice.p.name; $('#tArt1').innerHTML = ART[choice.d.id]; $('#tArt2').innerHTML = ART[choice.f.id];
  show('s-ticket'); setTimeout(() => { sfx.stamp(); buzz(60); burst(W / 2, H * .45, 60, { v: 15 }); }, 1500);
}
$('#tickNext').onclick = () => { sfx.fly(); startSay(); };
function startSay() {
  $('#sayLead').textContent = CFG.sayLead; $('#sayText').textContent = CFG.sayText; const b = $('#said'); b.textContent = CFG.said; show('s-say'); setTimeout(() => { const [x, y] = mid($('#sayText')); burst(x, y, 26, { v: 9, k: 'h' }); sfx.good(4); }, 1100); setTimeout(() => b.classList.add('on'), 2200);
}
$('#said').onclick = () => { sfx.win(); startHint(); };
async function startHint() {
  $('#hintText').textContent = CFG.hint; show('s-hint'); if (!TEST) try { localStorage.setItem('days500done', '1'); } catch (e) {}
  await wait(1300); sfx.tap(); buzz(40); $('#s-hint').classList.add('ajar'); await wait(900); $('#s-hint').classList.replace('ajar', 'open'); sfx.burst(); buzz([40, 50, 90]); const [x, y] = mid($('#ward')); await wait(350); burst(x, y, 80, { v: 16, up: 5 }); await wait(500); sfx.win();
}
$('#share').onclick = async e => {
  const b = e.currentTarget, text = CFG.shareText(choice.d.name, choice.f.name, choice.p.name.toLowerCase());
  if (navigator.share) { try { await navigator.share({ text }); } catch (x) {} return; }
  try { await navigator.clipboard.writeText(text); b.textContent = 'Скопійовано, встав Міші в чат'; } catch (x) { b.textContent = 'Зроби скріншот для Міші'; }
};
$('#home').onclick = () => { try { if (TEST) sessionStorage.setItem('days500skip', '1'); } catch (e) {} };

/* ---------- старт ---------- */
addEventListener('resize', () => { const ow = W; resize(); if (cards.length && ow !== W) { measure(); cards.forEach(clampT); } });
document.addEventListener('gesturestart', e => e.preventDefault());
resize(); requestAnimationFrame(loop);
const s = TEST && Q.get('s');   // для перевірки: &s=letter | game | heart | tease | date | food | place | ticket | say | hint
Object.assign(choice, s ? { d: CFG.dates[0], f: CFG.foods[0], p: CFG.places[0] } : {});
const jump = { letter: startLetter, game: () => { initGame(); show('s-game'); }, heart: () => { initGame(); show('s-game'); $('#gameIntro').classList.add('off'); finishGame(); }, tease: startTease, date: startDate, food: startFood, place: startPlace, ticket: startTicket, say: startSay, hint: startHint };
CAM.amb = 1; requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('lit')));
if (jump[s]) jump[s](); else setTimeout(() => show('s-envelope'), 1500);
})();
