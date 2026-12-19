/*!
 * Blight Theory: an original pandemic strategy game.
 * Loader: fetches its own CSS, markup (ui.html) and map data (world.json) from the same
 * folder as this script, so it works from a local server, GitHub Pages or jsDelivr
 * (https://cdn.jsdelivr.net/gh/USER/REPO@TAG/blight-theory.js) and inside a Google Sites embed.
 * Set window.BLIGHT_BASE = 'https://your.host/path/' before loading to override the folder.
 */
(function () {
  'use strict';
  var el = document.currentScript;
  var BASE = window.BLIGHT_BASE || (el && el.src ? el.src.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') : './');
  if (BASE && BASE.slice(-1) !== '/') BASE += '/';

  function fetchOk(file, kind) {
    return fetch(BASE + file).then(function (r) {
      if (!r.ok) throw new Error(file + ' (' + r.status + ')');
      return kind === 'json' ? r.json() : r.text();
    });
  }
  function addLink(href) {
    return new Promise(function (resolve) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
      l.onload = l.onerror = function () { resolve(); };
      document.head.appendChild(l);
    });
  }
  function ready(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }

  ready(function () {
    var boot = document.createElement('div');
    boot.id = 'boot';
    boot.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#05090d;color:#8a948f;font:500 12px/1.4 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;z-index:50';
    boot.textContent = 'Loading Blight Theory';
    document.body.appendChild(boot);
    document.body.style.margin = '0';
    var fonts = addLink('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800;900&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap');
    Promise.all([addLink(BASE + 'blight-theory.css'), fonts, fetchOk('ui.html', 'text'), fetchOk('world.json', 'json')])
      .then(function (r) {
        document.body.insertAdjacentHTML('afterbegin', r[2]);
        start(r[3]);
      })
      .catch(function (err) {
        boot.style.whiteSpace = 'pre-wrap'; boot.style.padding = '24px'; boot.style.textAlign = 'center';
        boot.textContent = 'Could not load game files from ' + BASE + '\n' + err.message + '\nCheck the folder layout in README.md';
      });
  });

function start(WORLD) {
"use strict";
/* ============================================================
   Helpers
   ============================================================ */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = Math.random;
const pick = a => a[(rnd() * a.length) | 0];
const lerp = (a, b, t) => a + (b - a) * t;
function fmt(n) {
  n = Math.max(0, Math.round(n));
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + 'M';
  if (n >= 1e4) return Math.round(n / 1e3) + 'K';
  return n.toLocaleString('en-US');
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('pir.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pir.' + k, JSON.stringify(v)); } catch (e) {} }
};
const settings = Object.assign({ sound: true, routes: true, seenTip: false }, store.get('settings', {}));
/* ============================================================
   Icons (custom inline SVG, 24x24, drawn for this game)
   ============================================================ */
const CRES = '<path d="M12 9.8c-2.8-1.9-3.3-5.4 0-6.8 3.3 1.4 2.8 4.9 0 6.8z"/>';
const ICON = {
  dna: '<path d="M7 3c0 5 10 5 10 9s-10 4-10 9"/><path d="M17 3c0 5-10 5-10 9s10 4 10 9"/><path d="M8.6 6.6h6.8M8.6 17.4h6.8"/>',
  plane: '<path fill="currentColor" stroke="none" d="M12 2c.9 0 1.5.9 1.5 2v5.6l7.5 4.4v2l-7.5-2.2v4.1l2 1.6V21l-3.5-.9L8.5 21v-1.5l2-1.6v-4.1L3 15.999v-2l7.5-4.4V4c0-1.1.6-2 1.5-2z"/>',
  ship: '<path d="M3 15h18l-2.2 4.5H5.2z"/><path d="M6.5 15V10h11v5M12 10V6h3.5M2 22c1.7-1 3.3-1 5 0s3.3 1 5 0 3.3-1 5 0 3.3 1 5 0" stroke-width="1.3"/>',
  flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M7.4 15h9.2"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  biohaz: '<circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="12" r="3.7"/>' + CRES + CRES.replace('<path','<path transform="rotate(120 12 12)"') + CRES.replace('<path','<path transform="rotate(240 12 12)"'),
  pause: '<path fill="currentColor" stroke="none" d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  play: '<path fill="currentColor" stroke="none" d="M7 4l13 8-13 8z"/>',
  ff: '<path fill="currentColor" stroke="none" d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>',
  fff: '<path fill="currentColor" stroke="none" d="M1 6l7 6-7 6zM9 6l7 6-7 6zM17 6l6.5 6-6.5 6z"/>',
  ffff: '<path fill="currentColor" stroke="none" d="M0 7l5 5-5 5zM6 7l5 5-5 5zM12 7l5 5-5 5zM18 7l5.5 5-5.5 5z"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M12 10v4.500M9.75 12.250h4.5"/>',
  skull: '<path d="M5 12a7 7 0 1 1 14 0c0 2.2-1 3.2-2 3.800V19H7v-3.200C6 15.2 5 14.2 5 12z"/><circle cx="9.3" cy="12" r="1.4"/><circle cx="14.7" cy="12" r="1.4"/><path d="M10.5 19v-2.200M13.5 19v-2.2"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  border: '<path d="M3 20V6M21 20V6M3 10h18M3 16h18M12 20V6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3.3 3.5 14.7 0 18M12 3c-3.5 3.3-3.5 14.7 0 18"/>',
  news: '<path d="M3 10v4h4l7 4V6L7 10z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  // pathogens
  bacteria: '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-30 12 12)"/><circle cx="9.5" cy="12.8" r=".9" fill="currentColor"/><circle cx="14" cy="10.5" r=".9" fill="currentColor"/><path d="M4.5 19c1.6-.6 2.1.8 3.5.2M16 5c1.6-.6 2.1.8 3.5.2"/>',
  virus: '<circle cx="12" cy="12" r="4.5"/><path d="M12 7.500V4M12 16.500V20M7.5 12H4M16.5 12H20M8.8 8.8 6.4 6.400M15.2 15.200l2.4 2.400M15.2 8.800l2.4-2.400M8.8 15.200l-2.4 2.4"/><circle cx="12" cy="3.2" r="1.1"/><circle cx="12" cy="20.8" r="1.1"/><circle cx="3.2" cy="12" r="1.1"/><circle cx="20.8" cy="12" r="1.1"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  fungus: '<path d="M3.5 12a8.5 7 0 0 1 17 0z"/><path d="M10 12v6.500a2 2 0 0 0 4 0V12"/><circle cx="8" cy="9.3" r=".8" fill="currentColor"/><circle cx="12.5" cy="7.7" r=".8" fill="currentColor"/><circle cx="16" cy="9.7" r=".8" fill="currentColor"/>',
  parasite: '<path d="M4 20c-2-3.5 1-5.5 4-5.500s5.5-2 4.5-5C11.5 7 13 4.5 16 4.5"/><circle cx="18" cy="5.5" r="2.3"/><path d="M6 17.700l1.8-1.500M10.2 14l.3-2.200M13.6 7.600l2.1-.2"/>',
  prion: '<path d="M4 9l3.5-3 3 3.500L14 6l3.5 3L20 7M4 17l3.5 3 3-3.500L14 20l3.5-3L20 19"/><path d="M4 9c-1 2 0 5 3 6s6 .5 8-1.500M20 7c1 2 .5 5-2 6.5"/>',
  nano: '<path d="M12 2.500l8 4.500v10l-8 4.5-8-4.500V7z"/><circle cx="12" cy="12" r="2.3"/><path d="M12 9.700V6.500M14 13.200l2.8 1.600M10 13.200l-2.8 1.6"/>',
  worm: '<path d="M3 18c3 3.5 8.5 2.5 9.5-1s5-4 6-8"/><circle cx="18" cy="6.3" r="3.2"/><circle cx="18" cy="6.3" r="1.1" fill="currentColor"/><path d="M6 17.200l1-2M10 18l.3-2.4"/>',
  revenant: '<circle cx="12" cy="12" r="10.5" stroke-dasharray="2 3"/><path d="M7 12.200a5 5 0 1 1 10 0c0 1.6-.8 2.4-1.5 2.900V17.500h-7V15C7.8 14.6 7 13.8 7 12.200z"/><circle cx="10.2" cy="12" r="1"/><circle cx="13.8" cy="12" r="1"/>',
  // categories
  trans: '<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 12h4l6-6M11 12l6 6"/>',
  sym: '<path d="M2 12h5l2.5-6.5 4 13 2.5-6.500H22"/>',
  abil: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M12 8v8M8 12h8"/>',
  // transmission
  air: '<path d="M3 8h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 18h7"/>',
  water: '<path d="M2 9c2.5-3 4.5 3 7 0s4.5 3 7 0 4 2 6 .5M2 15c2.5-3 4.5 3 7 0s4.5 3 7 0 4 2 6 .5"/>',
  blood: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 14.500a3 3 0 0 0 2.5 2.5"/>',
  insect: '<ellipse cx="12" cy="14" rx="2.2" ry="4.5"/><circle cx="12" cy="8" r="1.6"/><path d="M12 6.400V3M10 9.800C6 6.5 3 7 3 9c1.5 2 5 2.5 7 2M14 9.800c4-3.3 7-2.8 7-.8-1.5 2-5 2.5-7 2M10 14l-4 3M14 14l4 3M10 17l-3 4M14 17l3 4"/>',
  rodent: '<path d="M3.5 16.500c0-4 3-7 7.5-7 2 0 3.5.8 4.5 2l4.5 1.5-4.5 1.200v2.300z"/><circle cx="15.2" cy="12" r=".8" fill="currentColor"/><circle cx="9.5" cy="8.8" r="2.2"/><path d="M5 16.500c-1 2-2.5 3.2-4 3M17.5 14.500l3 1"/>',
  bird: '<path d="M3 16c3 0 6-2 8-6 1-2 3-3.5 6-3.500l3 2-2.2 1.200C17.5 13 15 17 10 18.5 7 19 4.5 18.5 3 16z"/><circle cx="17" cy="8.8" r=".7" fill="currentColor"/><path d="M8 18l-2 3M11 18.500l-1 2.5"/>',
  livestock: '<path d="M7 8.500C4 8 2.5 6 2.5 4M17 8.500c3-.5 4.5-2.5 4.5-4.5"/><path d="M7 8c1.5-1 3-1.5 5-1.500S15.5 7 17 8c1 3 .5 6-1 8.5-.8 1.5-2 2.5-4 2.500s-3.2-1-4-2.500C6.5 14 6 11 7 8z"/><circle cx="9.8" cy="11.5" r=".8" fill="currentColor"/><circle cx="14.2" cy="11.5" r=".8" fill="currentColor"/><path d="M10 16h4"/>',
  // symptom groups
  resp: '<path d="M12 4v8"/><path d="M12 8c-1-1-2-1.5-3-1.5-3 0-5.5 5.5-5.5 10 0 2.5 1.5 3 3 3 2 0 4-1.5 4-4v-2"/><path d="M12 8c1-1 2-1.5 3-1.5 3 0 5.5 5.5 5.5 10 0 2.5-1.5 3-3 3-2 0-4-1.5-4-4v-2"/>',
  skin: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="14.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="11" cy="14" r="1.3" fill="currentColor"/><circle cx="16" cy="15" r=".9" fill="currentColor"/>',
  digest: '<path d="M9 3v4c0 2-3 2.5-3 6 0 4 3 7 7 7 4 0 6-2.5 6-5.5 0-2.5-2-3-3.5-3.500C13 10.5 12 9 12 7V3"/><path d="M9 3h-1.500M12 3h1.5"/>',
  neuro: '<path d="M12 4.500A3 3 0 0 0 6.5 6 3 3 0 0 0 4.5 10.5 3.2 3.2 0 0 0 6 16.500a3 3 0 0 0 6 3"/><path d="M12 4.500A3 3 0 0 1 17.5 6a3 3 0 0 1 2 4.5 3.2 3.2 0 0 1-1.5 6 3 3 0 0 1-6 3"/><path d="M12 4.500v15M12 9h-2.500M12 14h2.5"/>',
  system: '<path d="M12 20s-8-4.7-8-10.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.500C20 15.3 12 20 12 20z"/><path d="M6 12.500h3l1.5-2.5 2 5 1.5-2.500h4"/>',
  therm: '<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7.5"/>',
  drop: '<path d="M12 4s5 5.5 5 9.500a5 5 0 0 1-10 0C7 9.5 12 4 12 4z"/>',
  // abilities
  cold: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  heat: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2.1 2.100M16.9 16.900L19 19M19 5l-2.1 2.100M7.1 16.900L5 19"/>',
  drug: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M9.8 9.300l4.4 5.4"/>',
  env: '<path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15z"/><path d="M5 19c3-5 6-8 10-10"/>',
  gene: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9.5 8c0 2.5 5 2.5 5 5s-5 2.5-5 5M14.5 8c0 2.5-5 2.5-5 5s5 2.5 5 5"/>',
  shuffle: '<path d="M3 7h4c4 0 6 10 10 10h4M3 17h4c1.5 0 2.7-1.3 3.7-3M14 9c1-1.3 2-2 3-2h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  spore: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="4" r="1.2" fill="currentColor"/><circle cx="12" cy="20" r="1.2" fill="currentColor"/><circle cx="4" cy="12" r="1.2" fill="currentColor"/><circle cx="20" cy="12" r="1.2" fill="currentColor"/><circle cx="6.3" cy="6.3" r="1" fill="currentColor"/><circle cx="17.7" cy="17.7" r="1" fill="currentColor"/><circle cx="17.7" cy="6.3" r="1" fill="currentColor"/><circle cx="6.3" cy="17.7" r="1" fill="currentColor"/>',
  symb: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/><circle cx="12" cy="17" r="1.3" fill="currentColor"/>',
  cloak: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 21L21 3"/>',
  hook: '<path d="M12 12a1.5 1.5 0 1 1 3 0 3.5 3.5 0 1 1-7 0 5.5 5.5 0 1 1 11 0 7.5 7.5 0 0 1-15 0"/>',
  tomb: '<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M12 8v6M9.5 10.500h5M4 21h16"/>'
};
function ic(n, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || '') + '</svg>'; }
const icImgs = {};
function icImg(n, col) {
  const k = n + col; if (icImgs[k]) return icImgs[k];
  const im = new Image();
  im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" color="' + col + '" fill="none" stroke="' + col + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICON[n] + '</svg>');
  return icImgs[k] = im;
}
function hydrateIcons(root) { (root || document).querySelectorAll('[data-ic]').forEach(e => { if (!e.dataset.done) { e.innerHTML = ic(e.dataset.ic); e.dataset.done = 1; e.style.display = 'inline-flex'; } }); }


/* ============================================================
   Audio (tiny synthesized blips)
   ============================================================ */
let actx = null;
function beep(f, d = .1, type = 'sine', vol = .06, slide = 0) {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, actx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), actx.currentTime + d);
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + d);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
  } catch (e) {}
}
const sfx = {
  pop() { beep(660, .12, 'sine', .07, 700); },
  evolve() { beep(330, .12, 'square', .04); setTimeout(() => beep(495, .18, 'square', .04), 90); },
  infect() { beep(180, .25, 'sawtooth', .04, -90); },
  alarm() { beep(520, .12, 'triangle', .05); setTimeout(() => beep(390, .2, 'triangle', .05), 130); },
  cure() { beep(880, .2, 'sine', .06, -500); },
  click() { beep(420, .05, 'square', .025); }
};

/* ============================================================
   Countries
   ============================================================ */
const C = WORLD.c;
const WW = WORLD.w, WH = WORLD.h;
const RICH = { 1: 1, 2: 1, 3: .6, 4: .3, 5: 0 };
let totalPop = 0, airCount = 0;
for (const c of C) {
  c.path = new Path2D();
  for (const r of c.p) { c.path.moveTo(r[0], r[1]); for (let i = 2; i < r.length; i += 2) c.path.lineTo(r[i], r[i + 1]); c.path.closePath(); }
  c.rich = RICH[c.inc] ?? .5;
  const dens = c.pop / Math.max(c.area, 1);
  c.dens = clamp((Math.log10(Math.max(dens, .5)) - .5) / 2.3, 0, 1);
  c.rural = 1 - c.dens;
  const al = Math.abs(c.lat);
  c.hot = al < 21 ? 1 : 0;
  c.cold = al > 48 || c.n === 'Mongolia' ? 1 : 0;
  c.polar = al > 62 ? 1 : 0;
  c.traf = c.air ? Math.pow(c.pop, .55) * (.4 + c.rich) : 0;
  c.straf = c.sea ? Math.pow(c.pop, .5) * (.5 + c.rich * .5) : 0;
  totalPop += c.pop;
}
const airs = C.map((c, i) => c.air ? i : -1).filter(i => i >= 0);
const seas = C.map((c, i) => c.sea ? i : -1).filter(i => i >= 0);
const meanTraf = airs.reduce((s, i) => s + C[i].traf, 0) / airs.length;
const meanStraf = seas.reduce((s, i) => s + C[i].straf, 0) / seas.length;
// nearby-country lists for animal/insect spread
C.forEach((a, i) => { a.near = []; C.forEach((b, j) => { if (i !== j && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 85) a.near.push(j); }); });

/* ============================================================
   Pathogen types
   ============================================================ */
const TYPES = {
  bacteria: { n: 'Bacteria', color: '#4fd18b', grp: 'Standard', ic: 'bacteria', pros: ['Cheap, balanced evolution','No special restrictions'], cons: ['Weak to modern medicine until drug resistant'], base: .03, d: 'The common cold of catastrophe. Balanced, forgiving and cheap to evolve. Vulnerable to modern medicine until it learns drug resistance. A good first outbreak.', r: [3, 3, 3, 3], name: 'Black Rot' },
  virus: { n: 'Virus', color: '#ff6cc0', grp: 'Standard', ic: 'virus', pros: ['Gains free random mutations','Spreads quickly'], cons: ['Mutations can raise severity unexpectedly'], base: .03, d: 'Mutates on its own, picking up random symptoms for free. Fast and unpredictable. A bad mutation can paint a target on you long before you are ready.', r: [4, 3, 2, 2], name: 'Red Fever', mutates: true },
  fungus: { n: 'Fungus', color: '#b58cff', grp: 'Standard', ic: 'fungus', pros: ['Stealthy: 20% less visible','Cure builds 15% slower'], cons: ['Planes and ships rarely carry spores','Slow to spread'], base: .022, d: 'Hardy and stealthy but poor at travelling. Planes and ships rarely carry its spores until you evolve Spore Burst. Governments are slow to cure it.', r: [2, 3, 4, 4], name: 'Spore Hex', air: .25, sea: .25, vis: .8, cure: .85 },
  parasite: { n: 'Parasite', color: '#e9b44c', grp: 'Standard', ic: 'parasite', pros: ['Very stealthy: 50% less visible','Symbiosis hides it further'], cons: ['25% less DNA from every source','Lower lethality'], base: .03, d: 'A patient killer. Hard to detect and slow to be cured, but it feeds you less DNA. Evolve Symbiosis to vanish from the radar altogether.', r: [3, 2, 5, 3], name: 'Hollow Thread', dna: .75, vis: .5, let: .85 },
  prion: { n: 'Prion', color: '#9aa7b0', grp: 'Standard', ic: 'prion', pros: ['Almost undetectable','Cure builds 45% slower'], cons: ['Extremely slow to spread','Mutations cost 25% more DNA'], base: .012, d: 'Painfully slow, almost invisible and very costly to evolve. Scientists have little idea what they are looking at. Patience pays off.', r: [1, 3, 5, 5], name: 'Quiet Fold', vis: .35, cure: .55, cost: 1.25 },
  nano: { n: 'Nano-Virus', color: '#4aa8d8', grp: 'Standard', ic: 'nano', pros: ['Spreads 15% faster','Cure builds 20% slower'], cons: ['Cure research starts on day 1'], base: .04, d: 'A machine that escaped its lab. Humanity knows about it on day one and starts researching a cure immediately. Spread fast, finish faster.', r: [4, 3, 1, 1], name: 'Nano-Q', cureStart: 1, cure: .8, spread: 1.15 },
  bio: { n: 'Bio-Weapon', color: '#ff8a3d', grp: 'Standard', ic: 'biohaz', pros: ['Lethality grows by itself'], cons: ['20% more visible','Needs the Lethality Governor to stop runaway kills'], base: .03, d: 'Engineered to kill. Lethality climbs by itself every day unless you evolve the Lethality Governor. The world will notice sooner rather than later.', r: [3, 5, 1, 2], name: 'Project Mantis', ramp: true, vis: 1.2 },
  neurax: { n: 'Thrall Worm', color: '#f06bb0', grp: 'Special', ic: 'worm', pros: ['Nobody dies, so alarm stays low','Mind Hook boosts spread'], cons: ['Win only by infecting everyone','Lethal symptoms are locked'], base: .03, d: 'A mind-bending worm. Nobody dies. You win by infecting every living human, so the lethal symptoms are locked. Stay quiet, spread everywhere.', r: [3, 0, 4, 3], name: 'Pale Puppet', noKill: true, vis: .7 },
  necroa: { n: 'Revenant Strain', color: '#6fe3d0', grp: 'Special', ic: 'revenant', pros: ['The dead keep spreading it','Cure builds 20% slower'], cons: ['You still have to kill everyone'], base: .03, d: 'The dead do not stay dead. Corpses keep spreading the infection and shrug off cures, but you must still kill everyone to win.', r: [4, 4, 2, 4], name: 'Grave Tide', zombie: true, cure: .8 }
};
const DIFFS = {
  casual: { n: 'Casual', cure: .55, gov: .5, dna: 1.35, aware: .6 },
  normal: { n: 'Normal', cure: 1, gov: 1, dna: 1, aware: 1 },
  brutal: { n: 'Brutal', cure: 1.45, gov: 1.5, dna: .9, aware: 1.5 },
  mega: { n: 'Mega Brutal', cure: 2, gov: 2.2, dna: .8, aware: 2.2 }
};

/* ============================================================
   Traits
   ============================================================ */
const TR = [];
const T = (id, cat, n, cost, o) => TR.push(Object.assign({ id, cat, n, cost, inf: 0, let: 0, vis: 0, cureSlow: 0, req: [], d: '' }, o));
// Transmission
const transKinds = [
  ['air', 'Air', 'Spores and droplets travel on the wind and through ventilation. Thrives in crowded cities.', 12, 28],
  ['water', 'Water', 'Contaminates drinking water. Devastating in poor countries with weak sanitation.', 12, 28],
  ['blood', 'Blood', 'Spreads through transfusions and needles. Strongest in wealthy nations with advanced medicine.', 14, 30],
  ['insect', 'Insect', 'Mosquitoes and flies carry it. Loves hot, wet places.', 12, 28],
  ['rodent', 'Rodent', 'Rats carry it through poor, dense settlements and ports.', 12, 28],
  ['bird', 'Bird', 'Migrating birds spread it over borders, seas and closed ports.', 12, 28],
  ['livestock', 'Livestock', 'Infects farm animals. Strong in rural areas.', 12, 28]
];
for (const [k, n, d, c1, c2] of transKinds) {
  T(k + '1', 'trans', n + ' I', c1, { kind: k, lvl: 1, tinf: .05, d });
  T(k + '2', 'trans', n + ' II', c2, { kind: k, lvl: 2, tinf: .06, d: 'Stronger ' + n.toLowerCase() + ' transmission.', req: [k + '1'] });
  T(k + '3', 'trans', n + ' III', c2 + 20, { kind: k, lvl: 3, tinf: .07, d: 'Peak ' + n.toLowerCase() + ' adaptation. The strongest version of this route.', req: [k + '2'] });
}
// cross-path transmission traits (need two branches)
T('portrot', 'trans', 'Harbour Contagion', 40, { ic: 'ship', ship: 1.9, d: 'Infected rats and bilge water ride every cargo ship. Ships carry the pathogen about twice as often.', req: ['water2', 'rodent1'] });
T('skyborne', 'trans', 'Skyborne Carriers', 44, { ic: 'plane', plane: 1.7, d: 'Birds nest in aircraft holds and hangars. Planes carry the pathogen far more often.', req: ['air2', 'bird1'] });
T('zoonosis', 'trans', 'Zoonotic Leap', 48, { ic: 'livestock', nat: 1.4, d: 'Jumps freely between herds and flocks. Animal-borne spread over borders and seas rises sharply.', req: ['livestock2', 'bird2'] });
T('swarm', 'trans', 'Vector Swarm', 48, { ic: 'insect', nat: 1, inf: .03, d: 'Insects and rodents form a self-sustaining reservoir. More animal spread and a little extra infectivity.', req: ['insect2', 'rodent2'] });
// Symptoms
const S = (id, n, cost, inf, lt, vis, req, d, o) => T(id, 'sym', n, cost, Object.assign({ inf, let: lt, vis, req: req || [], d }, o));
S('cough', 'Coughing', 10, .018, 0, 1.0, [], 'A dry cough spreads droplets. Very mild.');
S('sneeze', 'Sneezing', 14, .03, 0, 1.4, ['cough'], 'Violent sneezes aerosolise the pathogen.');
S('pneu', 'Pneumonia', 20, .02, 3, 2, ['cough'], 'Infection of the lungs. Begins to kill the old and weak.');
S('lung', 'Lung Failure', 36, 0, 9, 3, ['pneu'], 'The lungs give out. A serious killer.');
S('rash', 'Rash', 8, .01, 0, 1.0, [], 'Skin lesions that others can catch by touch.');
S('cyst', 'Cysts', 12, 0, .5, 1, ['rash'], 'Tumorous cysts under the skin.');
S('absc', 'Abscesses', 20, .01, 2, 2, ['rash'], 'Painful pus-filled swellings.');
S('necro', 'Necrosis', 38, .01, 9, 4, ['absc'], 'Tissue death. Gruesome and highly visible.');
S('naus', 'Nausea', 8, .01, 0, .8, [], 'A queasy feeling. Barely noticed.');
S('vomit', 'Vomiting', 14, .035, 0, 1.2, ['naus'], 'Spreads the pathogen in an unpleasant way.');
S('diar', 'Diarrhoea', 20, .04, 1, 1.6, ['vomit'], 'Spreads through contaminated water supplies.');
S('hemo', 'Haemorrhagic Shock', 44, .02, 13, 5, ['diar'], 'Internal bleeding. Extremely lethal and alarming.');
S('insom', 'Insomnia', 8, 0, 0, .6, [], 'Sleepless hosts wander and spread more.');
S('para', 'Paranoia', 18, 0, 0, 1, ['insom'], 'Scientists second-guess each other. Slows cure research.', { cureSlow: .05 });
S('seiz', 'Seizures', 24, 0, 3, 3, ['insom'], 'Convulsions and loss of motor control.');
S('coma', 'Coma', 32, 0, 7, 3, ['seiz'], 'Hosts slip into a deep coma.');
S('insan', 'Insanity', 30, .01, 1, 2, ['para'], 'The mad do not follow quarantine. Slows cure research.', { cureSlow: .1 });
S('palsy', 'Paralysis', 38, 0, 7, 4, ['seiz'], 'Muscles fail across the body.');
S('fever', 'Fever', 12, .015, 1, 1.5, [], 'Raised temperature and sweating.');
S('sweat', 'Sweating', 10, .015, 0, 1, [], 'Sweat carries the pathogen.');
S('anae', 'Anaemia', 20, 0, 3, 1.5, ['fever'], 'Red blood cell shortage weakens the body.');
S('immu', 'Immune Suppression', 28, .03, 4, 2, ['fever'], 'The immune system collapses to other infections.');
S('organ', 'Total Organ Failure', 64, 0, 22, 6, ['immu', 'anae'], 'Every organ fails. The deadliest symptom.');
S('oedema', 'Pulmonary Oedema', 40, 0, 12, 4, ['lung'], 'Lungs fill with fluid. Fast and fatal.');
S('sepsis', 'Sepsis', 36, .02, 9, 4, ['immu', 'absc'], 'Infection floods the bloodstream. Needs weak defences and open wounds.');
S('cardiac', 'Cardiac Arrest', 54, 0, 16, 5, ['hemo', 'coma'], 'The heart stops. Needs both bleeding and a deep coma.');
S('hyper', 'Hypersensitivity', 24, .02, 2, 2, ['sweat'], 'Overreactive immune response damages tissue and spreads through contact.');
// Abilities
const A = (id, n, cost, d, req, o) => T(id, 'abil', n, cost, Object.assign({ d, req: req || [] }, o));
A('cold1', 'Cold Resistance I', 20, 'Survive in cold countries.', [], { cold: 1 });
A('cold2', 'Cold Resistance II', 40, 'Thrive in Arctic conditions.', ['cold1'], { cold: 2 });
A('heat1', 'Heat Resistance I', 20, 'Survive in hot countries.', [], { heat: 1 });
A('heat2', 'Heat Resistance II', 40, 'Thrive in the scorching tropics.', ['heat1'], { heat: 2 });
A('drug1', 'Drug Resistance I', 28, 'Rich countries lose much of their medical edge against you.', [], { drug: 1 });
A('drug2', 'Drug Resistance II', 52, 'Modern medicine barely slows you.', ['drug1'], { drug: 2 });
A('drug3', 'Drug Resistance III', 84, 'Near-total immunity to treatment. Wealthy nations lose almost all of their medical advantage.', ['drug2'], { drug: 3 });
A('env1', 'Environmental Hardening I', 30, 'Weather and climate hurt you less.', [], { env: 1 });
A('env2', 'Environmental Hardening II', 56, 'Almost immune to climate setbacks.', ['env1'], { env: 2 });
A('gen1', 'Genetic Hardening I', 34, 'Cure research is 15% slower.', [], { cureSlow: .15 });
A('gen2', 'Genetic Hardening II', 62, 'Cure research is another 15% slower.', ['gen1'], { cureSlow: .15 });
A('resh1', 'Genetic Reshuffle I', 36, 'Scramble your genome. Immediately sets cure research back by 18%.', [], { reshuffle: .18 });
A('resh2', 'Genetic Reshuffle II', 70, 'Scramble it again. Sets cure research back by another 28%.', ['resh1'], { reshuffle: .28 });
A('spore', 'Spore Burst', 40, 'Fungal spores can survive planes and ships.', [], { only: 'fungus', spore: 1 });
A('symb', 'Symbiosis', 30, 'Hide inside the host. Visibility is cut by 40%.', [], { only: 'parasite', hide: .4 });
A('neur', 'Neural Atrophy', 40, 'Scientists forget what they know. Cure research is 25% slower.', [], { only: 'prion', cureSlow: .25 });
A('gov', 'Lethality Governor', 30, 'Stops the bio-weapon growing deadlier by itself and lowers its visibility.', [], { only: 'bio', hide: .2, gov: 1 });
A('nanos', 'Nano Cloak', 34, 'Nano-machines mimic body chemistry. Visibility is cut by 30%.', [], { only: 'nano', hide: .3 });
A('ctrl', 'Mind Hook', 36, 'Hosts spread the worm on purpose. Infectivity rises.', [], { only: 'neurax', inf: .03 });
A('camo', 'Immune Camouflage', 44, 'Hosts mask the signs of infection. Severity is cut by 30%, so countries notice later.', ['drug1'], { hide: .3 });
A('extrem', 'Extremophile', 90, 'Survives anywhere on Earth. Removes the penalties of cold, heat and weather.', ['cold2', 'heat2'], { env: 3 });
A('gen3', 'Genetic Hardening III', 92, 'Cure research is another 15% slower.', ['gen2', 'resh1'], { cureSlow: .15 });
A('rise', 'Grave Rising', 36, 'The recently dead rise faster, spreading further.', [], { only: 'necroa', rise: 1 });
const SYMG = { cough: 'resp', sneeze: 'resp', pneu: 'resp', lung: 'resp', rash: 'skin', cyst: 'skin', absc: 'skin', necro: 'skin', naus: 'digest', vomit: 'digest', diar: 'digest', hemo: 'system', insom: 'neuro', para: 'neuro', seiz: 'neuro', coma: 'neuro', insan: 'neuro', palsy: 'neuro', fever: 'therm', sweat: 'drop', anae: 'system', immu: 'system', organ: 'skull', oedema: 'resp', sepsis: 'system', cardiac: 'system', hyper: 'skin' };
const SYMN = { resp: 'Respiratory', skin: 'Skin', digest: 'Digestive', neuro: 'Neurological', system: 'Systemic', therm: 'Systemic', drop: 'Systemic', skull: 'Systemic' };
const ABIC = { cold1: 'cold', cold2: 'cold', heat1: 'heat', heat2: 'heat', drug1: 'drug', drug2: 'drug', env1: 'env', env2: 'env', gen1: 'gene', gen2: 'gene', resh1: 'shuffle', resh2: 'shuffle', spore: 'spore', symb: 'symb', neur: 'neuro', gov: 'gauge', nanos: 'cloak', ctrl: 'hook', rise: 'tomb', drug3: 'drug', extrem: 'env', gen3: 'gene', camo: 'cloak' };
for (const o of TR) {
  o.ic = o.ic || (o.cat === 'trans' ? o.kind : o.cat === 'sym' ? SYMG[o.id] : ABIC[o.id]);
  o.grp = o.cat === 'trans' ? 'Transmission' : o.cat === 'sym' ? (SYMN[SYMG[o.id]] + ' symptom') : 'Ability';
}
const TRM = Object.fromEntries(TR.map(t => [t.id, t]));
const LETHAL = new Set(TR.filter(t => t.cat === 'sym' && t.let >= 3).map(t => t.id));

/* ============================================================
   News content
   ============================================================ */
const FLAVOR = [
  'Startup unveils a smart fridge that "detects germs, and also yoghurt"',
  'Rubber duck sales surge as hand washing becomes fashionable',
  'Celebrity chef promises soup "that kills germs with taste"',
  'Pigeon spotted wearing a tiny face mask in a major city',
  'Stock markets wobble. Investors buy canned beans',
  'Local man claims garlic cures everything. Garlic stocks sell out',
  'Scientists warn: "Please stop licking door handles"',
  'Weather forecasters predict mild skies and moderate panic',
  'Cruise ship industry insists "absolutely nothing to worry about"',
  'Football match played to an empty stadium for "unrelated reasons"',
  'Tabloid headline: "Is YOUR cat a carrier?"',
  'Hand sanitiser now cheaper than gold, more expensive than bread',
  'Sales of tinfoil hats triple overnight',
  'Self-help guru: "Positive thinking is the best vaccine"',
  'Airline offers free peanuts. Passengers prefer free masks',
  'Zoo reports animals "remarkably calm, unlike the visitors"'
];
const FLAVOR_SICK = [
  'Doctors report an unusual rise in unexplained illness',
  'Hospitals ask the public to avoid emergency rooms',
  'Health officials urge calm as cases rise',
  'Schools close early as absentee rates climb',
  'Researchers scramble to sequence the pathogen',
  'Pharmacies report empty shelves on cold remedies'
];
const FLAVOR_DEAD = [
  'Funeral directors struggle to keep up with demand',
  'Mass graves dug as morgues overflow',
  'Government declares a national day of mourning',
  'Emergency rations distributed in major cities',
  'Panic buying empties supermarkets nationwide'
];

/* ============================================================
   Game state
   ============================================================ */
const DAY_S = 1.7;        // real seconds per game day at 1x
const START_DATE = new Date(2026, 0, 1);
let G = null;            // current game
let view = { x: 0, y: 0, k: 1 };
let sel = -1;            // selected country in info panel
let mode = 'menu';       // menu | select | pick | play | end
let speed = 1, paused = false;
const SPD = [0, 1, 2.5];   // game-time multiplier for 0x..2x
let pendingZero = -1;
let hoverC = -1;
let setup = { type: 'bacteria', diff: 'normal', name: '' };

function newGame(typeId, diffId, name, zero) {
  const type = TYPES[typeId], diff = DIFFS[diffId];
  G = {
    typeId, type, diffId, diff, name,
    day: 0, dna: 6, dnaSpent: 0, dnaGot: 0,
    owned: new Set(), 
    c: C.map(c => ({ H: c.pop, I: 0, D: 0, aware: false, lvl: 0, susp: 0, airX: false, seaX: false, bordX: false, first: -1, infFrac: 0 })),
    planes: [], ships: [], bubbles: [], rings: [], ambient: [],
    cure: { on: false, p: 0, deployed: false, since: 0, announced: 0 },
    P: null, news: [], ev: null, nextEv: 45 + rnd() * 30, mutCd: 14, randCd: 40, bioRamp: 0,
    stats: { H: totalPop, I: 0, D: 0, ctr: 0 },
    over: false, totalInf: 1, stage: 0, ms: new Set(), maxCountries: 0, aligned: 0, tickAcc: 0
  };
  if (type.cureStart) { G.cure.on = true; }
  recalc();
  const z = G.c[zero]; z.H -= 1; z.I = 1; z.first = 0;
  G.aware = false; G.webSeen = new Set();
  if (type.cureStart) { z.aware = true; z.lvl = 1; G.firstAware = true; }
  pushNews(`Patient zero identified in ${C[zero].n}`, 'warn');
  addRing(zero, '#ff5cb8');
  view.k = view.k || 1;
}

function recalc() {
  const g = G, t = g.type;
  const P = { inf: t.base, let: 0, vis: 0, cureSlow: 0, cold: 0, heat: 0, drug: 0, env: 0, tr: {}, spore: 0, hide: 0, gov: 0, rise: 0, planeM: 1, shipM: 1, natB: 0, cureMult: t.cure || 1 };
  for (const k of transKinds) P.tr[k[0]] = 0;
  for (const id of g.owned) {
    const o = TRM[id];
    P.inf += o.inf || 0; P.let += o.let || 0; P.vis += o.vis || 0; P.cureSlow += o.cureSlow || 0;
    if (o.cold) P.cold = Math.max(P.cold, o.cold);
    if (o.heat) P.heat = Math.max(P.heat, o.heat);
    if (o.drug) P.drug = Math.max(P.drug, o.drug);
    if (o.env) P.env = Math.max(P.env, o.env);
    if (o.kind) P.tr[o.kind] += 1;
    if (o.plane) P.planeM *= o.plane; if (o.ship) P.shipM *= o.ship; if (o.nat) P.natB += o.nat;
    if (o.spore) P.spore = 1; if (o.hide) P.hide += o.hide; if (o.gov) P.gov = 1; if (o.rise) P.rise = 1;
  }
  P.vis *= (t.vis || 1) * (1 - Math.min(.8, P.hide));
  P.let *= (t.let || 1);
  P.cureSlow = Math.min(.8, P.cureSlow);
  P.air = (t.air ?? 1) * (t.sea ? (P.spore ? 1 : 1) : 1);
  P.travelMult = P.spore ? 1 : (t.air ?? 1);
  g.P = P;
}

/* ============================================================
   Simulation
   ============================================================ */
const KW = {  // how much a transmission kind matters in a country
  air: c => (.45 + 1.1 * c.dens + .25 * c.rich) * (c.air ? 1 : .75),
  water: c => .3 + 1.4 * (1 - c.rich),
  blood: c => .3 + 1.2 * c.rich,
  insect: c => (c.hot ? 1.5 : .35) + .35 * (1 - c.rich),
  rodent: c => (.25 + 1.1 * (1 - c.rich) * (.5 + c.dens)) * (c.sea ? 1.15 : .9),
  bird: c => .45 + .8 * c.rural,
  livestock: c => .25 + 1.2 * c.rural
};
function tempMult(c) {
  const P = G.P; let m = 1;
  const ev = G.ev, evHeat = ev && ev.heat;
  if (c.cold) { m *= [.42, .75, 1][P.cold]; if (c.polar) m *= [.7, .85, 1][P.cold]; }
  if (c.hot && !evHeat) m *= [.5, .8, 1][P.heat];
  if (P.env) m = lerp(m, 1, P.env * .35);
  return m;
}
const LVMULT = [1, .97, .9, .8, .74, .68, .62];
const LVLN = ['No response', 'Public alert', 'Hygiene and isolation', 'Martial law', 'Borders sealed', 'Airports closed', 'Seaports closed'];
function beta(i) {
  const c = C[i], s = G.c[i], P = G.P, t = G.type;
  let tr = 0;
  for (const k in P.tr) { const l = P.tr[k]; if (l) tr += [0, .05, .11, .18][l] * KW[k](c) * (G.ev && G.ev.kind === k ? 1.5 : 1); }
  let b = (P.inf + tr) * 1.45 * (t.spread || 1) * tempMult(c);
  if (s.aware) {
    b *= 1 - (1 - LVMULT[s.lvl | 0]) * (.4 + .6 * c.rich);                                  // hygiene, isolation, martial law
    b *= 1 - .3 * c.rich * (1 - .3 * P.drug) * clamp(s.infFrac * 30 + .3, 0, 1);           // hospitals and medicine
  }
  return b;
}
function infectCountry(j, via) {
  const s = G.c[j];
  if (s.I >= 1 || s.H < 1 || s.D >= C[j].pop * .999) return false;
  if (s.I === 0 && s.first < 0) {
    s.first = G.day; s.H -= 1; s.I = 1; G.maxCountries++;
    pushNews(`${via ? via + ' brings ' : ''}${G.name} ${via ? 'to' : 'reaches'} ${C[j].n}`, 'bad');
    addRing(j, '#ff5cb8');
    { const bonus = Math.max(1, Math.round(3 * G.diff.dna)); G.dna += bonus; G.dnaGot += bonus; floatText(C[j].cx, C[j].cy, '+' + bonus + ' DNA'); }
    sfx.infect();
    return true;
  }
  if (s.I < 1) { s.I = Math.min(1, s.H); s.H -= s.I; return true; }
  return false;
}
function step() {
  const g = G, P = g.P, t = g.type;
  g.day++;
  // events
  if (g.ev && g.day > g.ev.until) { pushNews(`${g.ev.endMsg}`, 'good'); g.ev = null; }
  if (!g.ev && g.day > g.nextEv && g.stats.I > 1000) {
    const e = pick([
      { n: 'Olympics', msg: 'The Olympic Games draw millions of travellers', air: 1.9, until: g.day + 22, endMsg: 'The Games end. Air traffic returns to normal' },
      { n: 'Bird migration', msg: 'Bird migration season begins', kind: 'bird', nat: 2.6, until: g.day + 26, endMsg: 'Migration season over' },
      { n: 'Heatwave', msg: 'A record heatwave sweeps the tropics', heat: 1, until: g.day + 24, endMsg: 'Temperatures ease' },
      { n: 'Floods', msg: 'Severe flooding contaminates water supplies', kind: 'water', until: g.day + 24, endMsg: 'Floodwaters recede' }
    ]);
    g.ev = e; g.nextEv = g.day + 70 + rnd() * 60; pushNews(e.msg, 'warn');
  }
  // virus mutation
  if (t.mutates && --g.mutCd <= 0) {
    g.mutCd = 14 + rnd() * 12;
    const opts = mutationPool(['sym']);
    if (opts.length && rnd() < .75) autoMutate(pick(opts));
  } else if (!t.mutates && g.day > 25 && --g.randCd <= 0) {
    g.randCd = 45 + rnd() * 45;
    const opts = mutationPool(['sym', 'trans']);
    if (opts.length && rnd() < .55) autoMutate(pick(opts));
  }
  if (t.ramp && !P.gov) g.bioRamp = Math.min(2.2, g.bioRamp + .012);
  // per-country simulation
  let H = 0, I = 0, D = 0, aware = 0, awareW = 0, infCtr = 0;
  const lethBase = P.let * .0011 * (1 + g.bioRamp) * (t.noKill ? 0 : 1);
  for (let i = 0; i < C.length; i++) {
    const c = C[i], s = g.c[i];
    if (s.I >= .001) {
      const pop = c.pop;
      const eff = s.I + (t.zombie ? s.D * (P.rise ? .7 : .4) : 0);
      s.infFrac = s.I / pop;
      const sus = Math.max(0, s.H - (s.imm || 0));
      let nI = beta(i) * eff * (sus / pop) * (.9 + rnd() * .2);
      nI = Math.min(nI, sus, Math.max(.05, eff * .14));   // logistic growth with a daily cap, so outbreaks build as an S-curve
      let dead = s.I * lethBase * (1 - .25 * c.rich * (s.aware ? 1 : 0));
      if (lethBase > 0 && s.I < .6) dead = s.I;
      dead = Math.min(dead, s.I);
      s.H -= nI; s.I += nI - dead; s.D += dead; g.totalInf += nI;
      if (s.H < Math.max(.6, pop * 1e-6) && s.H > 0) { s.I += s.H; s.H = 0; }
      if (s.I + s.H < .5) { s.D += s.I + s.H; s.I = 0; s.H = 0; }
      // detection: only what people can see or die from gives you away
      if (!s.aware) {
        const sig = P.vis * 1.1 + P.let * (1 + g.bioRamp) * .9;               // severity + lethality signal
        const watch = (.3 + .9 * c.rich) * g.diff.aware;                       // richer countries watch more closely
        s.susp += (s.infFrac * sig * .06 + (dead / pop) * sig * 900) * watch;
        let found = s.susp >= 1;
        if (!found && s.infFrac > .02) found = rnd() < .0003 * c.rich * clamp(s.infFrac * 4, 0, 1) * g.diff.aware;   // rare lab discovery even when silent
        if (found) {
          s.aware = true; s.lvl = 1;
          if (!g.firstAware) { g.firstAware = true; pushNews(`${c.n} reports an unidentified illness`, 'warn'); sfx.alarm(); }
          else if (c.pop > 2e7 || rnd() < .3) pushNews(`${c.n} issues a public health alert`, 'warn');
        }
      }
      // land + natural spread
      if (s.infFrac > 2e-6) {
        const press = clamp(Math.sqrt(s.infFrac) * 4, .02, 1);
        for (const j of c.adj) {
          const n = g.c[j];
          if (n.I < 1 && n.H >= 1) {
            let p = .06 * press * (t.spread || 1) * (.8 + .4 * c.rich);
            if (s.bordX || n.bordX) p *= .08 * (1 + P.tr.bird + P.tr.rodent);
            if (rnd() < p) infectCountry(j, '');
          }
        }
        const nat = (P.tr.bird * 1.0 + P.tr.insect * .6 + P.tr.livestock * .5 + P.tr.rodent * .4 + P.natB) * (g.ev && g.ev.nat ? g.ev.nat : 1);
        if (nat > 0 && c.near.length && rnd() < .032 * nat * press) { const j = pick(c.near); const n = g.c[j]; if (n.I < 1 && n.H >= 1) infectCountry(j, ''); }
      }
      // flights
      if (s.infFrac > 1e-7) flights(i, s);
      // government response ladder: alert > hygiene > martial law > borders > airports > seaports
      if (s.aware && s.lvl < 6) {
        const pressure = (s.infFrac * 7 + (s.D / pop) * 45) * (.65 + .7 * c.rich) * g.diff.gov * (1 + .12 * g.stage);
        let tgt = 0; for (let k = 0; k < RESP_TH.length; k++) if (pressure >= RESP_TH[k]) tgt = k + 1;
        if (tgt > s.lvl && rnd() < .12) escalate(i, s);
      }
    }
    H += s.H; I += s.I; D += s.D;
    if (s.aware) { aware++; awareW += c.pop * (.3 + .7 * c.rich) * (1 - clamp(s.D / c.pop * 1.7, 0, 1)); }   // collapsed countries stop researching
    if (s.I >= 1) infCtr++;
  }
  g.stats = { H, I, D, ctr: infCtr };
  // response stages (never step back down)
  let st = 0;
  if (aware > 0) st = 1; if (aware >= 6 || D > 2e5) st = 2; if (aware >= 22 || D > 1e7) st = 3; if (aware >= 60 || D > 3e8) st = 4;
  if (st > g.stage) { g.stage = st; pushNews(['', 'Health agencies begin surveillance', 'Containment measures announced worldwide', 'Emergency lockdowns declared', 'Global mobilisation: every lab is working on a cure'][st], st >= 3 ? 'bad' : 'warn'); sfx.alarm(); }
  milestones();
  // cure
  const cu = g.cure;
  if (!cu.on && aware > 0 && g.firstAware) { cu.on = true; pushNews('Scientists around the world have begun cure research', 'good'); sfx.alarm(); }
  if (cu.on && !cu.deployed) {
    const share = awareW / totalPop;
    // urgency: labs work harder when the disease is severe and deadly
    const urgency = .3 + clamp(P.vis / 22, 0, .6) + clamp(P.let * (1 + g.bioRamp) / 45, 0, .6) + clamp(g.stats.D / totalPop * 3, 0, .3);
    let rate = (.02 + .5 * Math.pow(share, .85)) * .95 * urgency * [1, 1, 1.08, 1.2, 1.4][g.stage] * g.diff.cure * P.cureMult * (1 - P.cureSlow);
    if (t.cureStart && !aware) rate = .11 * g.diff.cure * P.cureMult;
    if (g.firstAware || t.cureStart) cu.p = Math.min(100, cu.p + rate);
    const marks = [25, 50, 75, 90];
    for (const m of marks) if (cu.p >= m && cu.announced < m) { cu.announced = m; pushNews(`Cure research reaches ${m}%`, m >= 75 ? 'bad' : 'warn'); sfx.alarm(); }
    if (cu.p >= 100) { cu.deployed = true; cu.since = g.day; pushNews('A cure has been completed. Mass vaccination begins', 'bad'); sfx.cure(); }
    if (cu.p > 4 && g.bubbles.filter(b => b.kind === 'cure').length < 1 && rnd() < .02) spawnBubble(pickAware(), 'cure');
  }
  if (cu.deployed) {
    const age = g.day - cu.since;
    const eff = clamp(.01 + age * .0035, 0, .12) * (t.zombie ? .7 : 1);
    for (let i = 0; i < C.length; i++) {
      const s = g.c[i];
      if (s.I > 0) {
        const heal = s.I * eff * (.5 + .5 * C[i].rich) * (s.aware ? 1 : .5);
        s.I -= heal; s.H += heal; s.imm = (s.imm || 0) + heal;
        if (s.I < .5) { s.H += s.I; s.imm += s.I; s.I = 0; }
      }
    }
  }
  // DNA
  g.passive = (g.passive || 0) + .16 * g.diff.dna * (t.dna || 1);
  if (g.passive >= 1) { g.dna += 1; g.dnaGot += 1; g.passive -= 1; }
  for (let i = 0; i < C.length; i++) {
    const s = g.c[i];
    if (s.I >= 1 && g.bubbles.filter(b => b.kind === 'dna').length < 4 && rnd() < .0025 + clamp(s.infFrac, 0, 1) * .02) spawnBubble(i, 'dna');
  }
  // flavour news
  if (rnd() < .05) {
    const pool = g.stats.D > 1e5 ? FLAVOR_DEAD.concat(FLAVOR) : g.stats.I > 5e4 ? FLAVOR_SICK.concat(FLAVOR) : FLAVOR;
    pushNews(pick(pool), '');
  }
  // bubbles age
  for (const b of g.bubbles) b.age++;
  for (const b of g.bubbles) if (b.age >= b.life && b.kind === 'dna') { const v = Math.max(1, Math.round(b.val * g.diff.dna * (g.type.dna || 1) / 2)); g.dna += v; g.dnaGot += v; }   // ignored bubbles pay out half
  g.bubbles = g.bubbles.filter(b => b.age < b.life);
  checkEnd();
}
const MS = [
  ['d1', 'First death confirmed', 4, g => g.stats.D >= 1],
  ['i1', '1% of humanity infected', 5, g => g.stats.I / totalPop >= .01],
  ['i10', '10% of humanity infected', 8, g => g.stats.I / totalPop >= .10],
  ['i40', '40% of humanity infected', 12, g => g.stats.I / totalPop >= .40],
  ['c10', 'Ten countries infected', 5, g => g.stats.ctr >= 10],
  ['c40', 'Forty countries infected', 8, g => g.stats.ctr >= 40],
  ['c100', 'A hundred countries infected', 14, g => g.stats.ctr >= 100],
  ['x1', 'One million dead', 8, g => g.stats.D >= 1e6],
  ['x2', 'One billion dead', 16, g => g.stats.D >= 1e9]
];
function milestones() {
  for (const [id, msg, dna, test] of MS) {
    if (G.ms.has(id) || !test(G)) continue;
    if (G.type.noKill && (id === 'd1' || id === 'x1' || id === 'x2')) continue;
    G.ms.add(id); const v = Math.round(dna * G.diff.dna); G.dna += v; G.dnaGot += v;
    pushNews(`Milestone: ${msg}. +${v} DNA`, 'good'); sfx.pop();
  }
}
const RESP_TH = [.012, .04, .1, .2, .38, .62];
function escalate(i, s) {
  const c = C[i], g = G; s.lvl++;
  const msg = [null, null, `${c.n} orders hygiene measures and isolation of the sick`, `${c.n} declares martial law and mass quarantine`, `${c.n} seals its land borders`, `${c.n} closes its airports`, `${c.n} closes its seaports`][s.lvl];
  if (s.lvl >= 4) s.bordX = true;
  if (s.lvl >= 5 && c.air) s.airX = true;
  if (s.lvl >= 6 && c.sea) s.seaX = true;
  if (msg && (s.lvl >= 3 || c.pop > 2e7 || rnd() < .3)) { pushNews(msg, s.lvl >= 4 ? 'bad' : 'warn'); if (s.lvl >= 4) sfx.alarm(); }
}
/* ---- spontaneous mutations ---- */
function mutationPool(cats) {
  return TR.filter(o => cats.includes(o.cat) && !G.owned.has(o.id) && o.cost <= 40 && ['ok', 'poor'].includes(canBuy(o)));
}
let mutSeq = 0;
function autoMutate(o) {
  const g = G; g.owned.add(o.id); recalc();
  pushNews(`${g.name} mutates: ${o.n}`, 'warn'); sfx.alarm();
  const stack = $('mutstack');
  while (stack.children.length >= 2) stack.firstElementChild.remove();
  const el = document.createElement('div'); el.className = 'mut'; el.dataset.id = o.id;
  const how = o.cat === 'trans' ? 'Transmission' : 'Symptom';
  el.innerHTML = `<div class="mh">${ic('dna')}<span>Spontaneous mutation</span></div>
    <div class="mb">${ic(o.ic, 'mi')}<div><b>${o.n}</b><div class="fx">${effectsHtml(o)}</div></div></div>
    <div class="mr"><button class="btn sm" data-a="keep">Keep</button><button class="btn sm" data-a="dev">Devolve</button></div><i class="mt"></i>`;
  const done = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.querySelector('[data-a=keep]').onclick = () => { sfx.click(); done(); };
  el.querySelector('[data-a=dev]').onclick = () => {
    if (!G || !G.owned.has(o.id) || dependants(o).length) { toast('<span>That mutation can no longer be reverted, because other traits depend on it.</span>', 4000); done(); return; }
    G.owned.delete(o.id); recalc(); pushNews(`${G.name} reverts: ${o.n} lost`, 'good'); sfx.click(); done();
    if (!$('evo').classList.contains('hide')) renderTraits(); updateHud();
  };
  stack.appendChild(el);
  setTimeout(() => { if (el.isConnected) done(); }, 16000);   // ignoring it keeps the mutation
  if (!$('evo').classList.contains('hide')) renderTraits();
}
function pickAware() {
  const list = []; for (let i = 0; i < C.length; i++) if (G.c[i].aware) list.push(i);
  return list.length ? pick(list) : 0;
}
function flights(i, s) {
  const g = G, P = g.P, c = C[i];
  const sev = Math.sqrt(s.infFrac);
  const evAir = g.ev && g.ev.air ? g.ev.air : 1;
  if (c.air && !s.airX && g.planes.length < 70) {
    const p = (.035 + 2.5 * sev) * (c.traf / meanTraf) * .4 * P.travelMult * P.planeM * evAir;
    if (rnd() < Math.min(p, .8)) {
      const dest = weighted(airs, j => (G.c[j].airX || j === i) ? 0 : C[j].traf);
      if (dest >= 0) g.planes.push({ a: i, b: dest, t: 0, dur: 2.4 + Math.hypot(c.cx - C[dest].cx, c.cy - C[dest].cy) / 230 });
    }
  }
  if (c.sea && !s.seaX && g.ships.length < 40) {
    const p = (.025 + 1.6 * sev) * (c.straf / meanStraf) * .22 * P.travelMult * P.shipM;
    if (rnd() < Math.min(p, .6)) {
      const dest = weighted(seas, j => (G.c[j].seaX || j === i) ? 0 : C[j].straf);
      if (dest >= 0) g.ships.push({ a: i, b: dest, t: 0, dur: 6 + Math.hypot(c.cx - C[dest].cx, c.cy - C[dest].cy) / 120 });
    }
  }
}
function weighted(list, wf) {
  let tot = 0; const ws = list.map(j => { const w = wf(j); tot += w; return w; });
  if (tot <= 0) return -1;
  let r = rnd() * tot;
  for (let k = 0; k < list.length; k++) { r -= ws[k]; if (r <= 0) return list[k]; }
  return list[list.length - 1];
}
function arrive(v, ship) {
  const s = G.c[v.b], t = G.type;
  if (ship ? s.seaX : s.airX) return;
  if (s.I < 1 && s.H >= 1) infectCountry(v.b, ship ? 'A ship from ' + C[v.a].n + ' brings' : 'A flight from ' + C[v.a].n + ' brings');
}
function checkEnd() {
  const g = G, st = g.stats;
  if (g.over) return;
  const alive = st.H + st.I;
  if (g.type.noKill) { if (st.H < 5) return finish(true); }
  else if (alive < 5) return finish(true);
  if (st.I < 1 && g.day > 1) return finish(false, g.cure.deployed ? 'cure' : 'died');
}
function finish(win, why) {
  G.over = true; mode = 'end'; paused = true; clearSave();
  const g = G;
  if (win) {
    const sc = store.get('scores', []); sc.push({ t: g.typeId, d: g.diffId, day: g.day, name: g.name, dead: Math.round(g.stats.D) });
    store.set('scores', sc.slice(-40));
  }
  setTimeout(() => showEnd(win, why), 900);
}

/* ============================================================
   Bubbles, rings
   ============================================================ */
function spawnBubble(i, kind) {
  const c = C[i], g = G;
  if (g.bubbles.length > 44) return;
  const ang = rnd() * 6.28, r = 8 + rnd() * 14;
  let val = 1;
  if (kind === 'dna') val = 2 + Math.min(5, Math.floor(Math.log10(Math.max(1, g.c[i].I)) / 1.3));
  g.bubbles.push({ i, kind, val, x: c.cx + Math.cos(ang) * r, y: c.cy + Math.sin(ang) * r * .6 + 4, age: 0, life: kind === 'cure' ? 36 : 30, ph: rnd() * 6.28 });
}
function collectAll() {
  if (!G || !G.bubbles.length) return;
  for (const b of G.bubbles.slice()) popBubble(b, true);
  sfx.pop();
}
function popBubble(b, quiet) {
  const g = G;
  if (b.kind === 'cure') {
    g.cure.p = Math.max(0, g.cure.p - 1.2); pushNews('Cure research hit by a lab accident', 'good');
  } else { const v = Math.max(1, Math.round(b.val * g.diff.dna * (g.type.dna || 1))); g.dna += v; g.dnaGot += v; floatText(b.x, b.y, '+' + v + ' DNA'); }
  g.bubbles = g.bubbles.filter(x => x !== b);
  if (!quiet) sfx.pop();
  updateHud();
}
const floats = [];
function floatText(x, y, text) { floats.push({ x, y, text, a: 1 }); }
function addRing(i, col) { if (G) G.rings.push({ x: C[i].cx, y: C[i].cy, r: 2, col, a: 1 }); }

/* ============================================================
   News ticker
   ============================================================ */
let tickerQ = [], tickerBusy = false;
function pushNews(text, cls) {
  if (!G) return;
  G.news.push(text);
  tickerQ.push({ text, cls: cls || '' });
  if (tickerQ.length > 6) tickerQ.splice(0, tickerQ.length - 6);
  runTicker();
}
function runTicker() {
  if (tickerBusy || !tickerQ.length) return;
  const it = tickerQ.shift(), el = $('tmsg'), wrap = el.parentElement;
  el.className = 'msg ' + it.cls; el.textContent = it.text;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const w = wrap.clientWidth, tw = el.scrollWidth;
  tickerBusy = true;
  if (reduce) { el.style.transform = 'none'; setTimeout(() => { tickerBusy = false; runTicker(); }, 4000); return; }
  const dist = w + tw, dur = Math.max(5500, dist * 11);
  const an = el.animate([{ transform: `translateX(${w}px)` }, { transform: `translateX(${-tw}px)` }], { duration: dur, easing: 'linear', fill: 'forwards' });
  an.onfinish = () => { tickerBusy = false; runTicker(); };
}

/* ============================================================
   Rendering: map
   ============================================================ */
const map = $('map'), mctx = map.getContext('2d');
const bgc = $('bg'), bctx = bgc.getContext('2d');
let DPR = 1, SW = 0, SH = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  SW = innerWidth; SH = innerHeight;
  for (const c of [map, bgc]) { c.width = SW * DPR; c.height = SH * DPR; }
  fitView(true);
}
function fitView(reset) {
  const top = mode === 'play' || mode === 'pick' ? 96 : 0;
  const fitK = Math.min(SW / WW, (SH - top - 8) / WH);
  view.min = fitK * .98; view.max = fitK * 14;
  if (reset || !view.k || view.k < view.min) {
    view.k = SW < 700 ? Math.max(fitK, (SH - top) / WH * .9) : fitK;
    view.x = (SW - WW * view.k) / 2; view.y = top + (SH - top - WH * view.k) / 2;
    if (SW < 700) view.x = SW / 2 - (WW * .5) * view.k;
  }
  clampView();
}
function clampView() {
  const mw = WW * view.k, mh = WH * view.k;
  view.x = mw <= SW ? (SW - mw) / 2 : clamp(view.x, SW - mw - 40, 40);
  view.y = mh <= SH ? (SH - mh) / 2 : clamp(view.y, SH - mh - 40, 100);
}
function s2w(x, y) { return [(x - view.x) / view.k, (y - view.y) / view.k]; }
function w2s(x, y) { return [x * view.k + view.x, y * view.k + view.y]; }
function mlat(lat) { return (1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * lat * Math.PI / 180))); }
const Y_TOP = mlat(83), YK = WW / (2 * Math.PI);
const LAT_Y = lat => (Y_TOP - mlat(lat)) * YK;

const landCol = [38, 52, 56], redCol = [224, 54, 154], deadCol = [38, 14, 44];
function countryColor(i) {
  const s = G.c[i], c = C[i];
  const f = clamp(s.I / c.pop, 0, 1), d = clamp(s.D / c.pop, 0, 1);
  let r = landCol[0], g = landCol[1], b = landCol[2];
  if (s.I >= .5 || s.D > 0) {
    const t = s.I >= 1 ? .38 + .62 * Math.pow(f, .35) : .3;
    r = lerp(r, redCol[0], t); g = lerp(g, redCol[1], t); b = lerp(b, redCol[2], t);
    const dk = Math.pow(d, .6);
    r = lerp(r, deadCol[0], dk); g = lerp(g, deadCol[1], dk); b = lerp(b, deadCol[2], dk);
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
let T0 = performance.now(), lastFrame = T0;
function arcPoint(a, b, t, lift) {
  const x1 = C[a].cx, y1 = C[a].cy, x2 = C[b].cx, y2 = C[b].cy;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - Math.hypot(x2 - x1, y2 - y1) * lift;
  const u = 1 - t;
  return [u * u * x1 + 2 * u * t * mx + t * t * x2, u * u * y1 + 2 * u * t * my + t * t * y2, 2 * u * (mx - x1) + 2 * t * (x2 - mx), 2 * u * (my - y1) + 2 * t * (y2 - my)];
}
function drawMap(now, dt) {
  const ctx = mctx;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const grd = ctx.createLinearGradient(0, 0, 0, SH);
  grd.addColorStop(0, '#0b141b'); grd.addColorStop(1, '#070d12');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, SW, SH);
  ctx.save();
  ctx.translate(view.x, view.y); ctx.scale(view.k, view.k);
  // graticule
  ctx.strokeStyle = 'rgba(120,170,190,.07)'; ctx.lineWidth = 1 / view.k;
  ctx.beginPath();
  for (let lat = -50; lat <= 80; lat += 30) { const y = LAT_Y(lat); ctx.moveTo(0, y); ctx.lineTo(WW, y); }
  for (let lon = -150; lon <= 180; lon += 30) { const x = (lon + 180) / 360 * WW; ctx.moveTo(x, 0); ctx.lineTo(x, WH); }
  ctx.stroke();
  ctx.lineJoin = 'round';
  // countries
  const showState = G && (mode === 'play' || mode === 'end');
  for (let i = 0; i < C.length; i++) {
    ctx.fillStyle = showState ? countryColor(i) : '#26353a';
    ctx.fill(C[i].path);
  }
  ctx.lineWidth = .6 / view.k; ctx.strokeStyle = '#0a1115';
  for (let i = 0; i < C.length; i++) ctx.stroke(C[i].path);
  // hover / select
  const hi = (mode === 'pick' || mode === 'play') && !drag ? hoverC : -1;
  if (hi >= 0) { ctx.fillStyle = mode === 'play' ? 'rgba(73,198,229,.14)' : 'rgba(255,255,255,.18)'; ctx.fill(C[hi].path); ctx.strokeStyle = '#e8e2d6'; ctx.lineWidth = 1.4 / view.k; ctx.stroke(C[hi].path); }
  if (pendingZero >= 0) { ctx.fillStyle = 'rgba(255,92,184,.35)'; ctx.fill(C[pendingZero].path); ctx.strokeStyle = '#ff5cb8'; ctx.lineWidth = 1.8 / view.k; ctx.stroke(C[pendingZero].path); }
  if (sel >= 0 && mode === 'play') { ctx.strokeStyle = '#e8e2d6'; ctx.lineWidth = 1.6 / view.k; ctx.stroke(C[sel].path); }
  if (showState) drawTraffic(ctx, now, dt);
  ctx.restore();
  drawLabels(ctx);
  if (showState) drawOverlay(ctx, now, dt);
}
function drawLabels(ctx) {
  ctx.font = '500 10px "IBM Plex Mono",monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.lineJoin = 'round';
  for (const c of C) {
    const w = c.lw * view.k; if (w < 46) continue;
    const [x, y] = w2s(c.cx, c.cy - (mode === 'play' ? 6 : 0)); if (x < -60 || y < -20 || x > SW + 60 || y > SH + 20) continue;
    const t = c.n.length > 15 && w < 110 ? c.n.split(' ')[0] : c.n;
    ctx.strokeStyle = 'rgba(4,8,11,.85)'; ctx.strokeText(t, x, y); ctx.fillStyle = 'rgba(226,236,238,.6)'; ctx.fillText(t, x, y);
  }
}
function drawTraffic(ctx, now, dt) {
  const g = G, sp = paused ? 0 : SPD[speed];
  // ambient (white) planes for atmosphere
  if (!g.ambient) g.ambient = [];
  if (g.ambient.length < 14 && rnd() < .06) { const a = pick(airs), b = pick(airs); if (a !== b) g.ambient.push({ a, b, t: 0, dur: 5 + rnd() * 3 }); }
  for (const p of g.ambient) { p.t += dt * Math.max(sp, .4) / p.dur; }
  g.ambient = g.ambient.filter(p => p.t < 1);
  if (settings.routes) {
    ctx.lineWidth = 1 / view.k; ctx.strokeStyle = 'rgba(255,255,255,.1)';
    for (const p of g.ambient) { ctx.setLineDash([2 / view.k, 3 / view.k]); ctx.beginPath(); for (let t = 0; t <= 1.001; t += .1) { const q = arcPoint(p.a, p.b, t, .18); t ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
    ctx.setLineDash([]);
  }
  for (const p of g.ambient) { const q = arcPoint(p.a, p.b, p.t, .18); plane(ctx, q, 'rgba(255,255,255,.55)', .8); }
  // infectious planes
  const keep = [];
  for (const p of g.planes) {
    p.t += dt * sp / p.dur;
    if (p.t >= 1) { arrive(p, false); continue; }
    keep.push(p);
    if (settings.routes) {
      ctx.setLineDash([2 / view.k, 3 / view.k]); ctx.strokeStyle = 'rgba(255,92,184,.4)'; ctx.lineWidth = 1 / view.k;
      ctx.beginPath(); for (let t = 0; t <= 1.001; t += .08) { const q = arcPoint(p.a, p.b, t, .18); t ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); ctx.setLineDash([]);
    }
    plane(ctx, arcPoint(p.a, p.b, p.t, .18), '#ff5cb8', 1.15);
  }
  g.planes = keep;
  const ks = [];
  for (const p of g.ships) {
    p.t += dt * sp / p.dur;
    if (p.t >= 1) { arrive(p, true); continue; }
    ks.push(p);
    const q = arcPoint(p.a, p.b, p.t, -.08);
    ctx.fillStyle = '#ff7a3d'; ctx.beginPath(); ctx.arc(q[0], q[1], 1.5, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,61,.45)'; ctx.lineWidth = 1 / view.k; ctx.beginPath();
    for (let t = Math.max(0, p.t - .12); t <= p.t; t += .02) { const r = arcPoint(p.a, p.b, t, -.08); t === Math.max(0, p.t - .12) ? ctx.moveTo(r[0], r[1]) : ctx.lineTo(r[0], r[1]); }
    ctx.stroke();
  }
  g.ships = ks;
}
function plane(ctx, q, col, s) {
  ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(q[3], q[2]));
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(3.2 * s, 0); ctx.lineTo(-2.4 * s, 1.9 * s); ctx.lineTo(-1.2 * s, 0); ctx.lineTo(-2.4 * s, -1.9 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawOverlay(ctx, now, dt) {
  const g = G;
  // rings
  for (const r of g.rings) {
    const [x, y] = w2s(r.x, r.y);
    r.r += dt * 26 * view.k / 4; r.a -= dt * .8;
    if (r.a > 0) { ctx.strokeStyle = r.col; ctx.globalAlpha = r.a; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r.r, 0, 6.28); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  g.rings = g.rings.filter(r => r.a > 0);
  // closure marks
  ctx.font = '700 ' + clamp(10 * Math.sqrt(view.k) , 8, 14) + 'px "IBM Plex Mono",monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < C.length; i++) {
    const s = g.c[i];
    if (!(s.airX || s.seaX || s.bordX)) continue;
    const [x, y] = w2s(C[i].cx, C[i].cy);
    if (x < -20 || y < -20 || x > SW + 20 || y > SH + 20) continue;
    const focus = i === sel || i === hoverC;
    if (!focus) {
      // quiet marker: one small icon per country, no text
      ctx.fillStyle = 'rgba(5,9,13,.8)'; ctx.beginPath(); ctx.arc(x, y + 9, 6.5, 0, 6.28); ctx.fill();
      ctx.strokeStyle = '#ff86c8'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y + 9, 6.5, 0, 6.28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 2.6, y + 6.4); ctx.lineTo(x + 2.6, y + 11.6); ctx.moveTo(x + 2.6, y + 6.4); ctx.lineTo(x - 2.6, y + 11.6); ctx.stroke();
      continue;
    }
    let off = 0;
    const mark = (t, col, icn) => { const tw = ctx.measureText(t).width, w = tw + 22; ctx.fillStyle = 'rgba(5,9,13,.92)'; ctx.fillRect(x - w / 2, y + 8 + off - 7, w, 14); const im = icImg(icn, col); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - w / 2 + 3, y + 8 + off - 5.5, 11, 11); ctx.fillStyle = col; ctx.fillText(t, x + 7, y + 8 + off + 1); off += 15; };
    if (s.airX) mark('AIR \u2715', '#ff86c8', 'plane');
    if (s.seaX) mark('SEA \u2715', '#ff86c8', 'ship');
    if (s.bordX) mark('BORDER \u2715', '#ff86c8', 'border');
  }
  // bubbles
  for (const b of g.bubbles) {
    const [x0, y0] = w2s(b.x, b.y);
    const x = x0 + Math.sin(now / 1500 + b.ph) * 3.5, y = y0 + Math.sin(now / 520 + b.ph * 1.7) * 2.6;
    const fade = b.age > b.life - 5 ? (b.life - b.age) / 5 : 1;
    ctx.globalAlpha = clamp(fade, .2, 1) * .85;
    const R = b.kind === 'dna' ? 19 : 17;
    const col = b.kind === 'dna' ? '#e9b44c' : b.kind === 'cure' ? '#4aa8d8' : '#ff5cb8';
    ctx.fillStyle = col + '38'; ctx.beginPath(); ctx.arc(x, y, R + 5, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#071017'; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.28); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
    const im = icImg(b.kind === 'dna' ? 'dna' : b.kind === 'cure' ? 'flask' : 'alert', col);
    if (im.complete && im.naturalWidth) ctx.drawImage(im, x - R * .66, y - R * .66, R * 1.32, R * 1.32);
    ctx.globalAlpha = 1;
  }
  for (const f of floats) { const [x, y] = w2s(f.x, f.y); ctx.globalAlpha = f.a; ctx.fillStyle = '#e9b44c'; ctx.font = '700 15px "IBM Plex Mono",monospace'; ctx.fillText(f.text, x, y - 18 - (1 - f.a) * 26); ctx.globalAlpha = 1; f.a -= dt * 1.1; }
  while (floats.length && floats[0].a <= 0) floats.shift();
}

/* ============================================================
   Menu background: swirl of cells + DNA strip + biohazard
   ============================================================ */
const cells = Array.from({ length: 70 }, () => ({ a: rnd() * 6.28, r: .05 + rnd() * .75, s: (rnd() - .5) * .05, z: 2 + rnd() * 9, o: .08 + rnd() * .3 }));
function biohazard(ctx, cx, cy, R, rot, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = R * .11; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    ctx.save(); ctx.rotate(k * 2.0944);
    ctx.beginPath(); ctx.arc(0, -R * .52, R * .42, Math.PI * .85, Math.PI * 2.15 + Math.PI * .0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -R * .52, R * .2, 0, 6.28); ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, R * .14, 0, 6.28); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R * .3, 0, 6.28); ctx.stroke();
  ctx.restore();
}
function drawBg(now) {
  const ctx = bctx; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = ctx.createRadialGradient(SW * .68, SH * .5, 0, SW * .68, SH * .5, Math.max(SW, SH) * .8);
  g.addColorStop(0, '#25092a'); g.addColorStop(.55, '#0d0610'); g.addColorStop(1, '#050607');
  ctx.fillStyle = g; ctx.fillRect(0, 0, SW, SH);
  const cx = SW * (SW < 800 ? .5 : .68), cy = SH * .5, S = Math.min(SW, SH);
  const t = now / 1000;
  biohazard(ctx, cx, cy, S * .5, t * .05, 'rgba(224,54,154,.22)');
  for (const c of cells) {
    c.a += c.s * .02;
    const R = c.r * S * 1.05, x = cx + Math.cos(c.a + R * .004) * R * 1.35, y = cy + Math.sin(c.a + R * .004) * R * .9 + Math.sin(t * .6 + c.z) * 6;
    ctx.fillStyle = `rgba(230,70,170,${c.o})`; ctx.beginPath(); ctx.arc(x, y, c.z, 0, 6.28); ctx.fill();
    ctx.strokeStyle = `rgba(255,150,210,${c.o * .8})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, c.z + 3, 0, 6.28); ctx.stroke();
  }
  // DNA strip along the bottom
  const N = Math.ceil(SW / 14), by = SH - 46;
  for (let i = 0; i < N; i++) {
    const x = i * 14, ph = i * .35 + t * 1.6;
    const y1 = by + Math.sin(ph) * 22, y2 = by - Math.sin(ph) * 22;
    ctx.strokeStyle = 'rgba(232,226,214,.1)'; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y2); ctx.stroke();
    ctx.fillStyle = Math.cos(ph) > 0 ? 'rgba(255,92,184,.7)' : 'rgba(232,226,214,.35)'; ctx.beginPath(); ctx.arc(x, y1, 3, 0, 6.28); ctx.fill();
    ctx.fillStyle = Math.cos(ph) > 0 ? 'rgba(232,226,214,.35)' : 'rgba(255,92,184,.7)'; ctx.beginPath(); ctx.arc(x, y2, 3, 0, 6.28); ctx.fill();
  }
}

/* ============================================================
   Main loop
   ============================================================ */
function frame(now) {
  const dt = Math.min(.1, (now - lastFrame) / 1000); lastFrame = now;
  if (mode === 'menu' || mode === 'select') drawBg(now);
  else {
    if (mode === 'play' && !paused && G && !G.over) {
      G.tickAcc += dt * SPD[speed];
      let n = 0;
      while (G.tickAcc >= DAY_S && n < 14) { G.tickAcc -= DAY_S; step(); n++; updateHud(); }
      if (n && G.day % 3 === 0) saveGame();
    }
    drawMap(now, dt);
  }
  requestAnimationFrame(frame);
}

/* ============================================================
   HUD
   ============================================================ */
function updateHud() {
  const g = G; if (!g) return;
  $('hName').textContent = g.name;
  const dt0 = new Date(START_DATE.getTime() + g.day * 864e5);
  $('hDay').textContent = 'DAY ' + g.day + ' \u00b7 ' + dt0.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() + (g.ev ? ' \u00b7 ' + g.ev.n.toUpperCase() : '');
  const SN = ['Unaware', 'Surveillance', 'Containment', 'Emergency', 'Global mobilisation'];
  $('stage').innerHTML = 'Response <b>' + SN[g.stage] + '</b><i>' + [1, 2, 3, 4].map(n => '<s class="' + (g.stage >= n ? 'on' : '') + '"></s>').join('') + '</i>';
  $('sndBtn').innerHTML = ic(settings.sound ? 'sound' : 'mute');
  const nb = g.bubbles.length; $('collectBtn').classList.toggle('hide', !nb); if (nb) $('collectBtn').innerHTML = ic('dna') + ' Collect ' + nb;
  $('sH').textContent = fmt(g.stats.H); $('sI').textContent = fmt(g.stats.I); $('sD').textContent = fmt(g.stats.D);
  const cu = g.cure;
  $('cureFill').style.width = cu.p + '%';
  $('cureL').textContent = cu.deployed ? 'Cure deployed' : cu.on ? 'Cure research ' + Math.floor(cu.p) + '%' : 'Cure research not started';
  $('dnaN').textContent = Math.floor(g.dna);
  const can = TR.some(o => canBuy(o) === 'ok');
  $('evoBtn').classList.toggle('can', can);
  if (!$('evo').classList.contains('hide')) { $('evoDna').textContent = Math.floor(g.dna) + ' DNA'; renderTraits(true); }
  if (sel >= 0 && !$('cinfo').classList.contains('hide')) renderCinfo();
  document.querySelectorAll('#speed button').forEach(b => b.setAttribute('aria-pressed', String(paused ? b.dataset.s === '0' : b.dataset.s === String(speed))));
  $('topbar').offsetHeight; document.documentElement.style.setProperty('--toph', $('topbar').offsetHeight + 'px');
}
function setSpeed(s) {
  if (s === 0) paused = true; else { paused = false; speed = s; }
  updateHud();
}
function renderCinfo() {
  const el = $('cinfo'), c = C[sel], s = G.c[sel];
  const h = s.H / c.pop * 100, i = s.I / c.pop * 100, d = s.D / c.pop * 100;
  const wealth = c.inc <= 2 ? 'High income' : c.inc === 3 ? 'Upper middle' : c.inc === 4 ? 'Lower middle' : 'Low income';
  el.innerHTML = `<button class="x close" id="ciX" aria-label="Close">&#x2715;</button>
  <h4>${c.n}</h4><div class="sm">${c.cont} \u00b7 ${wealth}</div>
  <div class="stack"><i style="width:${h}%;background:#5e8f73"></i><i style="width:${i}%;background:#e0369a"></i><i style="width:${d}%;background:#6b6b6b"></i></div>
  <dl><dt>Population</dt><dd>${fmt(c.pop)}</dd><dt>Healthy</dt><dd>${fmt(s.H)}</dd><dt>Infected</dt><dd style="color:#ff86c8">${fmt(s.I)}</dd><dt>Dead</dt><dd>${fmt(s.D)}</dd></dl>
  <div class="tags"><span class="tag ${c.air ? (s.airX ? 'bad' : 'on') : ''}">${c.air ? (s.airX ? 'AIRPORTS CLOSED' : 'AIRPORTS') : 'NO AIRPORT'}</span><span class="tag ${c.sea ? (s.seaX ? 'bad' : 'on') : ''}">${c.sea ? (s.seaX ? 'PORTS CLOSED' : 'SEAPORTS') : 'NO SEAPORT'}</span>${s.bordX ? '<span class="tag bad">BORDERS SEALED</span>' : ''}<span class="tag ${s.lvl >= 3 ? 'bad' : s.lvl ? 'on' : ''}">${s.aware ? LVLN[s.lvl | 0].toUpperCase() : 'UNAWARE'}</span><span class="tag">${c.hot ? 'HOT' : c.cold ? 'COLD' : 'TEMPERATE'}</span></div>${c.mem ? `<div class="inc">Region of ${c.mem.length} territories: ${c.mem.join(', ')}</div>` : ''}`;
  $('ciX').onclick = () => { sel = -1; el.classList.add('hide'); };
}

/* ============================================================
   Evolve lab
   ============================================================ */
let evoTab = 'trans', evoSel = null;
function canBuy(o) {
  const g = G;
  if (g.owned.has(o.id)) return 'owned';
  if (o.only && o.only !== g.typeId) return 'na';
  if (g.type.noKill && LETHAL.has(o.id)) return 'na';
  if (!o.req.every(r => g.owned.has(r))) return 'locked';
  if (g.dna < cost(o)) return 'poor';
  return 'ok';
}
function cost(o) { return Math.round(o.cost * (G.type.cost || 1)); }
function tierOf(o) { return o.lvl ? 'T' + o.lvl : /\sII$/.test(o.n) ? 'T2' : /\sI$/.test(o.n) ? 'T1' : ''; }
const WEB = { all: false, center: true };
const NW = 148, NH = 66, GX = 168, GY = 104, PADX = 28, HUBH = 44;
function layoutTab(list) {
  const ids = new Set(list.map(o => o.id)), by = Object.fromEntries(list.map(o => [o.id, o]));
  const depth = {};
  const dep = o => depth[o.id] !== undefined ? depth[o.id] : (depth[o.id] = 1 + Math.max(-1, ...o.req.filter(r => ids.has(r)).map(r => dep(by[r]))));
  list.forEach(dep);
  const kids = {}, prim = {};
  for (const o of list) { const pr = o.req.find(r => ids.has(r)); prim[o.id] = pr; if (pr) (kids[pr] = kids[pr] || []).push(o.id); }
  const x = {}; let slot = 0;
  const place = id => { const ks = kids[id] || []; if (!ks.length) { x[id] = slot++; return; } ks.forEach(place); x[id] = (x[ks[0]] + x[ks[ks.length - 1]]) / 2; };
  list.filter(o => !prim[o.id]).forEach(o => place(o.id));
  return { x, depth, width: Math.max(slot, 3), rows: Math.max(...Object.values(depth)) + 1 };
}
function nodeState(o) {
  const g = G;
  if (g.owned.has(o.id)) return 'owned';
  if (o.req.every(r => g.owned.has(r))) return g.dna >= cost(o) ? 'avail' : 'poor';
  return o.req.some(r => g.owned.has(r)) ? 'soon' : 'locked';
}
function renderTraits() {
  const tr = $('traits'), keepL = tr.scrollLeft, keepT = tr.scrollTop;
  document.querySelectorAll('#tabs .tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === evoTab)));
  $('webAll').setAttribute('aria-pressed', String(WEB.all)); $('webAll').textContent = WEB.all ? 'Hide locked' : 'Reveal all';
  const list = TR.filter(o => o.cat === evoTab && !(o.only && o.only !== G.typeId) && !(G.type.noKill && LETHAL.has(o.id)));
  const L = layoutTab(list), st = {};
  list.forEach(o => st[o.id] = nodeState(o));
  const live = k => k === 'owned' || k === 'avail' || k === 'poor' || k === 'soon';
  const vis = new Set(list.filter(o => WEB.all || !o.req.length || o.req.some(r => st[r] && live(st[r]))).map(o => o.id));
  // compact the layout to what is visible, so the web grows as you unlock branches
  const xs = [...new Set(list.filter(o => vis.has(o.id)).map(o => L.x[o.id]))].sort((a, b) => a - b);
  const cxm = new Map(); let acc = 0;
  xs.forEach((v, i) => { if (i) acc += Math.min(1, v - xs[i - 1]); cxm.set(v, acc); });
  const W = Math.max(PADX * 2 + acc * GX + NW, 620), Hh = PADX + HUBH + 40 + (L.rows - 1) * GY + NH + 60;
  const pos = o => [PADX + (cxm.get(L.x[o.id]) || 0) * GX + (W - (PADX * 2 + acc * GX + NW)) / 2, PADX + HUBH + 40 + L.depth[o.id] * GY];
  const roots = list.filter(o => !o.req.some(r => L.x[r] !== undefined));
  const hubX = W / 2 - 80;
  let svg = '', html = '';
  const seen = G.webSeen || (G.webSeen = new Set());
  const hubC = [W / 2, PADX + HUBH];
  const curve = (x1, y1, x2, y2, cls) => `<path class="ln ${cls}" d="M${x1} ${y1} C${x1} ${y1 + 44} ${x2} ${y2 - 44} ${x2} ${y2}"/>`;
  for (const o of roots) { if (!vis.has(o.id)) continue; const [ox, oy] = pos(o); svg += curve(hubC[0], hubC[1], ox + NW / 2, oy, st[o.id] === 'owned' ? 'own' : 'live'); }
  for (const o of list) {
    if (!vis.has(o.id)) continue;
    const [ox, oy] = pos(o);
    for (const r of o.req) {
      if (L.x[r] === undefined || !vis.has(r)) continue;
      const [rx, ry] = pos(TRM[r]);
      const cls = st[r] === 'owned' && st[o.id] === 'owned' ? 'own' : st[r] === 'owned' && (st[o.id] === 'avail' || st[o.id] === 'poor') ? 'live' : st[r] === 'owned' ? 'half' : 'dim';
      svg += curve(rx + NW / 2, ry + NH, ox + NW / 2, oy, cls);
    }
  }
  const tabName = { trans: 'Transmission', sym: 'Symptoms', abil: 'Abilities' }[evoTab];
  html += `<div class="hub" style="left:${hubC[0] - 80}px;top:${PADX}px;width:160px;height:${HUBH}px">${ic(evoTab)}${tabName}</div>`;
  for (const o of list) {
    if (!vis.has(o.id)) continue;
    const [ox, oy] = pos(o), k = st[o.id];
    const isNew = !seen.has(o.id); seen.add(o.id);
    const need = o.req.filter(r => !G.owned.has(r)).map(r => TRM[r].n).join(' + ');
    const foot = k === 'owned' ? 'EVOLVED' : (k === 'avail' || k === 'poor') ? cost(o) + ' DNA' : k === 'soon' ? `<span class="lk">${ic('lock')}needs ${need}</span>` : `<span class="lk">${ic('lock')}locked</span>`;
    html += `<button class="trait ${k} ${evoSel === o.id ? 'sel' : ''} ${isNew && G.day > 0 ? 'new' : ''}" style="left:${ox}px;top:${oy}px" data-id="${o.id}" aria-label="${o.n}, ${k}"><span class="th">${ic(o.ic, 'ti')}<b>${o.n}</b>${tierOf(o) ? `<span class="tier">${tierOf(o)}</span>` : ''}</span><span class="c">${foot}</span></button>`;
  }
  const hidden = list.length - vis.size;
  if (hidden > 0) html += `<div class="webnote" style="left:0;width:${W}px;top:${Hh - 36}px">${hidden} more trait${hidden > 1 ? 's' : ''} unlock as you evolve this branch</div>`;
  tr.innerHTML = `<div class="web" style="width:${W}px;height:${Hh}px"><svg class="lines" width="${W}" height="${Hh}">${svg}</svg>${html}</div>`;
  if (WEB.center) { tr.scrollLeft = Math.max(0, (W - tr.clientWidth) / 2); tr.scrollTop = 0; WEB.center = false; }
  else { tr.scrollLeft = keepL; tr.scrollTop = keepT; }
  renderSide();
}
function effectsHtml(o) {
  const f = [];
  if (o.tinf) f.push(`<span class="p">+ Infectivity (${o.n.split(' ')[0].toLowerCase()} spread)</span>`);
  if (o.inf && o.cat !== 'trans') f.push(`<span class="p">+ Infectivity ${Math.round(o.inf * 100)}</span>`);
  if (o.let) f.push(`<span class="p">+ Lethality ${o.let}</span>`);
  if (o.vis) f.push(`<span class="p">+ Severity ${o.vis}</span>`);
  if (o.cureSlow) f.push(`<span class="n">\u2212 Cure speed ${Math.round(o.cureSlow * 100)}%</span>`);
  if (o.cold) f.push(`<span class="n">+ Survives cold</span>`);
  if (o.heat) f.push(`<span class="n">+ Survives heat</span>`);
  if (o.drug) f.push(`<span class="n">+ Weakens medicine</span>`);
  if (o.hide) f.push(`<span class="n">\u2212 Severity ${Math.round(o.hide * 100)}%</span>`);
  if (o.reshuffle) f.push(`<span class="n">\u2212 Cure progress ${Math.round(o.reshuffle * 100)}% now</span>`);
  return f.join('') || '<span style="color:var(--mute)">No direct stat effect</span>';
}
function renderSide() {
  const g = G, P = g.P, o = evoSel ? TRM[evoSel] : null;
  const gauge = (cls, l, v, max, icn) => `<div class="gauge ${cls}"><span>${ic(icn)}${l}</span><div class="bar"><i style="width:${clamp(v / max * 100, 0, 100)}%"></i></div><span>${Math.round(v * (max > 5 ? 1 : 1))}</span></div>`;
  let h = '';
  if (o) {
    const st = canBuy(o);
    const unl = TR.filter(x => x.req.includes(o.id)).map(x => x.n), need = o.req.map(r => TRM[r].n);
    h += `<div class="sh">${ic(o.ic)}<div><div class="cat">${o.grp}</div><h3>${o.n}</h3></div></div><p>${o.d}</p><div class="fx">${effectsHtml(o)}</div>`;
    h += `<div class="links">${need.length ? 'Requires <b>' + need.join(', ') + '</b><br>' : ''}${unl.length ? 'Unlocks <b>' + unl.join(', ') + '</b>' : ''}</div>`;
    if (st === 'owned') h += `<button class="btn sm" id="devBtn" ${dependants(o).length ? 'disabled' : ''}>${dependants(o).length ? 'Devolve ' + dependants(o).map(x => x.n).join(', ') + ' first' : 'Devolve \u00b7 refund ' + Math.floor(cost(o) / 2) + ' DNA'}</button>`;
    else if (st === 'na') h += `<button class="btn sm" disabled>Unavailable</button>`;
    else h += `<button class="btn red sm" id="buyBtn" ${st === 'ok' ? '' : 'disabled'}>${st === 'locked' ? 'Locked' : st === 'poor' ? 'Need ' + (cost(o) - Math.floor(g.dna)) + ' more DNA' : 'Evolve \u00b7 ' + cost(o) + ' DNA'}</button>`;
  } else h += `<h3>${{ trans: 'Transmission', sym: 'Symptoms', abil: 'Abilities' }[evoTab]}</h3><p>${{ trans: 'How your pathogen moves between people, animals and countries. Strong in some places, weak in others.', sym: 'Symptoms make you spread and kill faster, but each one raises visibility and speeds the cure.', abil: 'Resist climate and medicine, and slow the cure itself.' }[evoTab]}</p><p style="color:var(--mute)">Select a trait to see its effects.</p>`;
  const infTot = (P.inf - g.type.base) * 100 + Object.values(P.tr).reduce((a, l) => a + [0, 5, 11, 18][l], 0);
  h += `<div class="gauges">${gauge('i', 'Infectivity', infTot, 60, 'virus')}${gauge('v', 'Severity', P.vis, 40, 'eye')}${gauge('l', 'Lethality', P.let, 60, 'skull')}${gauge('c', 'Cure resist', P.cureSlow * 100, 60, 'flask')}</div>`;
  $('side').innerHTML = h;
  if ($('buyBtn')) $('buyBtn').onclick = () => buy(o);
  if ($('devBtn')) $('devBtn').onclick = () => { const rf = Math.floor(cost(o) / 2); g.owned.delete(o.id); g.dna += rf; g.dnaSpent -= rf; recalc(); sfx.click(); renderTraits(); updateHud(); };
}
function dependants(o) { return TR.filter(x => G.owned.has(x.id) && x.req.includes(o.id)); }
function buy(o) {
  if (canBuy(o) !== 'ok') return;
  const g = G; g.dna -= cost(o); g.dnaSpent += cost(o); g.owned.add(o.id);
  if (o.reshuffle) { g.cure.p = Math.max(0, g.cure.p * (1 - o.reshuffle * 1.0) - o.reshuffle * 4); g.cure.announced = Math.min(g.cure.announced, Math.floor(g.cure.p / 25) * 25); }
  recalc(); sfx.evolve(); renderTraits(); updateHud();
}
function openEvo() { if (mode !== 'play') return; WEB.center = true; $('evo').classList.remove('hide'); paused = true; $('evoDna').textContent = Math.floor(G.dna) + ' DNA'; renderTraits(); updateHud(); }
function closeEvo() { $('evo').classList.add('hide'); paused = false; updateHud(); }

/* ============================================================
   Screens
   ============================================================ */
function show(id, on) { $(id).classList.toggle('hide', !on); }
function toMenu() {
  mode = 'menu'; G = null; paused = false; sel = -1;
  ['select', 'hud', 'map', 'pick', 'pickconf', 'evo', 'end', 'info', 'zoom', 'tip', 'toast'].forEach(x => show(x, false));
  show('menu', true); show('bg', true); refreshContinue();
}
function openSelect() {
  mode = 'select'; show('menu', false); show('select', true); renderSelect();
}
function renderSelect() {
  const groups = {};
  for (const [id, t] of Object.entries(TYPES)) (groups[t.grp] = groups[t.grp] || []).push(id);
  $('typeList').innerHTML = Object.entries(groups).map(([grp, ids]) => `<div class="grp">${grp}</div>` + ids.map(id => `<button class="tcard" data-id="${id}" aria-pressed="${setup.type === id}"><span style="color:${TYPES[id].color};display:flex">${ic(TYPES[id].ic)}</span><b>${TYPES[id].n}</b></button>`).join('')).join('');
  const t = TYPES[setup.type];
  const rl = ['Infectivity', 'Lethality', 'Stealth', 'Cure resist'];
  const rate = t.noKill ? [t.r[0], 0, t.r[2], t.r[3]] : t.r;
  $('typeDetail').innerHTML = `<span style="color:${t.color}">${ic(t.ic, 'big')}</span><h3 style="color:${t.color}">${t.n}</h3><p>${t.d}</p>
   <div class="pc"><ul>${t.pros.map(x => `<li>${x}</li>`).join('')}</ul><ul class="c">${t.cons.map(x => `<li>${x}</li>`).join('')}</ul></div>
   <div class="rate">${rl.map((l, i) => `<span>${l}</span><div class="bar"><i style="width:${rate[i] / 5 * 100}%;background:${t.color}"></i></div>`).join('')}</div>
   <div class="chips" id="diffs">${Object.entries(DIFFS).map(([id, d]) => `<button class="chip ${id === 'mega' ? 'mb' : ''}" data-d="${id}" aria-pressed="${setup.diff === id}">${d.n}</button>`).join('')}</div>
   <div class="namerow"><label for="pname">Name your pathogen</label><input id="pname" maxlength="22" value="${(setup.name || t.name).replace(/"/g, '&quot;')}" autocomplete="off"></div>
   <button class="btn red go" id="selGo">Choose patient zero</button>`;
  $('pname').oninput = e => { setup.name = e.target.value; };
}
function startPick(forced) {
  const nm = forced || ($('pname').value || TYPES[setup.type].name).trim().slice(0, 22) || TYPES[setup.type].name;
  setup.name = nm;
  mode = 'pick'; pendingZero = -1;
  show('select', false); show('bg', false); show('map', true); show('zoom', true); show('hud', false); show('evo', false); map.classList.add('pick'); show('pick', true); show('pickconf', false);
  G = null; fitView(true);
}
function beginGame(zero) {
  newGame(setup.type, setup.diff, setup.name, zero);
  mode = 'play'; paused = false; speed = 1; sel = -1; pendingZero = -1;
  map.classList.remove('pick'); show('pick', false); show('pickconf', false); show('hud', true); $('cinfo').classList.add('hide');
  $('mutstack').innerHTML = ''; tickerQ = []; tickerBusy = false; $('tmsg').getAnimations().forEach(a => a.cancel()); $('tmsg').textContent = '';
  pushNews(`Patient zero identified in ${C[zero].n}`, 'warn');
  fitView(true); updateHud(); sfx.infect();
  if (!settings.seenTip) { settings.seenTip = true; store.set('settings', settings); toast(ic('dna') + '<span>Small <b>DNA</b> bubbles drift over infected countries. Click one, press <b>C</b> to collect all, or ignore them and get half. Open <b>Mutate</b> to evolve. Use 0x to pause and plan.</span>', 12000); }
}
/* ---- Saving: one autosave slot per device, kept in this browser's localStorage ---- */
const SAVE_SKIP = new Set(['type', 'diff', 'P', 'planes', 'ships', 'rings', 'ambient', 'bubbles', '_wasPaused']);
function hasStorage() { try { localStorage.setItem('pir.t', '1'); localStorage.removeItem('pir.t'); return true; } catch (e) { return false; } }
function saveGame() {
  if (mode !== 'play' || !G || G.over) return;
  const o = {};
  for (const k of Object.keys(G)) if (!SAVE_SKIP.has(k)) o[k] = G[k];
  o.news = (G.news || []).slice(-30);
  const json = JSON.stringify({ v: 1, saved: Date.now(), typeId: G.typeId, diffId: G.diffId, view: { k: view.k, x: view.x, y: view.y }, g: o }, (k, v) => v instanceof Set ? { __set: [...v] } : v);
  try { localStorage.setItem('pir.save', json); } catch (e) {}
}
function readSave() {
  try {
    const raw = localStorage.getItem('pir.save'); if (!raw) return null;
    const d = JSON.parse(raw, (k, v) => v && v.__set ? new Set(v.__set) : v);
    if (d.v !== 1 || !TYPES[d.typeId] || !DIFFS[d.diffId] || !d.g || !d.g.c || d.g.c.length !== C.length) return null;
    return d;
  } catch (e) { return null; }
}
function clearSave() { try { localStorage.removeItem('pir.save'); } catch (e) {} }
function refreshContinue() {
  const d = readSave(), b = $('mCont');
  b.classList.toggle('hide', !d);
  if (d) b.textContent = 'Continue: ' + d.g.name + ', day ' + d.g.day;
}
function continueGame() {
  const d = readSave(); if (!d) { refreshContinue(); return; }
  G = Object.assign({ planes: [], ships: [], bubbles: [], rings: [], ambient: [] }, d.g, { type: TYPES[d.typeId], diff: DIFFS[d.diffId] });
  G.owned = G.owned instanceof Set ? G.owned : new Set(G.owned || []);
  G.ms = G.ms instanceof Set ? G.ms : new Set(G.ms || []);
  G.webSeen = G.webSeen instanceof Set ? G.webSeen : new Set(G.webSeen || []);
  G.tickAcc = 0; recalc();
  mode = 'play'; paused = true; speed = 1; sel = -1; pendingZero = -1;
  ['menu', 'bg', 'select', 'pick', 'pickconf', 'end', 'info'].forEach(x => show(x, false));
  map.classList.remove('pick'); show('map', true); show('zoom', true); show('hud', true); $('cinfo').classList.add('hide');
  $('mutstack').innerHTML = ''; tickerQ = []; tickerBusy = false; $('tmsg').getAnimations().forEach(a => a.cancel()); $('tmsg').textContent = '';
  fitView(true); updateHud(); sfx.click();
  toast(ic('dna') + '<span>Welcome back. Your outbreak is paused on day ' + G.day + '. Press <b>1x</b> to continue.</span>', 6000);
}
function showEnd(win, why) {
  const g = G; if (!g) return;
  const t = g.type;
  let big, sub;
  if (win) { big = t.noKill ? 'Humanity enslaved' : 'Humanity extinct'; sub = t.noKill ? `Every last human now serves ${g.name}.` : `${g.name} has wiped out the human race in ${g.day} days.`; }
  else if (why === 'cure') { big = 'Cure deployed'; sub = `Mass vaccination purged ${g.name} from the last host on day ${g.day}.`; }
  else { big = 'Plague extinct'; sub = `${g.name} burned out before it could finish the job.`; }
  $('endBody').innerHTML = `<h2 class="big ${win ? 'win' : ''}">${big}</h2><p class="sub">${sub}</p>
  <dl><dt>Days survived</dt><dd>${g.day}</dd><dt>Total infected</dt><dd>${fmt(g.totalInf)}</dd><dt>Total dead</dt><dd>${fmt(g.stats.D)}</dd><dt>Countries infected</dt><dd>${g.maxCountries + 1} / ${C.length}</dd><dt>Cure progress</dt><dd>${Math.floor(g.cure.p)}%</dd><dt>DNA earned</dt><dd>${g.dnaGot}</dd><dt>Traits evolved</dt><dd>${g.owned.size}</dd></dl>
  <div class="row"><button class="btn red" id="eRetry">Retry pathogen</button><button class="btn" id="eAgain">Switch pathogen</button><button class="btn" id="eMenu">Main menu</button><button class="btn" id="eHome">Homepage</button></div>`;
  $('eHome').onclick = goHome;
  show('end', true);
  $('eRetry').onclick = () => { show('end', false); startPick(setup.name); };
  $('eAgain').onclick = () => { show('end', false); show('hud', false); G = null; show('zoom', false); openSelect(); show('map', false); show('bg', true); };
  $('eMenu').onclick = () => { show('end', false); toMenu(); };
}
function openInfo(title, html) { $('infoT').textContent = title; $('infoB').innerHTML = html; show('info', true); }
function howTo() {
  openInfo('How to play', `<div class="prose">
  <h3>Goal</h3><p>Infect and kill every human before the world finishes a cure. The Thrall Worm wins by infecting everyone instead.</p>
  <h3>Get started</h3><p>Pick a pathogen and a difficulty, then tap a country to release patient zero. Small countries with ports and airports are good seeds.</p>
  <h3>Evolve</h3><p>Open <b>Disease</b> to spend DNA. <b>Transmission</b> decides how you spread. <b>Symptoms</b> add infectivity and lethality but make you visible. <b>Abilities</b> help you survive hot and cold climates, resist medicine and slow the cure.</p>
  <h3>Collect bubbles</h3><p>Orange <b>DNA</b> bubbles drift over infected countries. Click them, press <b>C</b> to collect all, or ignore them for half value. Rare blue <b>cure</b> bubbles set research back.</p>
  <h3>Watch the world</h3><p>Planes and ships carry the plague between countries. When people notice, governments close airports, ports and borders and fund the cure. Staying quiet delays that: with mild symptoms and few deaths, countries may never notice you, and cure research stays at 0%. Severe and lethal symptoms get you noticed. Each country escalates on its own: alert, hygiene and isolation, martial law, then sealed borders, airports and seaports.</p>
  <h3>Controls</h3><p>Drag to pan, scroll or pinch to zoom, click a country for details. <span class="kb">Space</span> pause, <span class="kb">1</span>/<span class="kb">2</span> speed, <span class="kb">E</span> mutation lab.</p></div>`);
}
function scores() {
  const sc = store.get('scores', []).slice().reverse();
  openInfo('Progress', sc.length ? `<table class="sc"><tr><th>Pathogen</th><th>Name</th><th>Difficulty</th><th>Days</th></tr>${sc.map(s => `<tr><td>${TYPES[s.t]?.n || s.t}</td><td>${(s.name || '').replace(/</g, '&lt;')}</td><td>${DIFFS[s.d]?.n}</td><td>${s.day}</td></tr>`).join('')}</table>` : '<p class="prose">No victories yet. Finish a run to record it here.</p>');
}
function settingsUI() {
  openInfo('Settings', `<div class="opt"><span>Sound effects</span><button class="btn sm" id="optSnd">${settings.sound ? 'On' : 'Off'}</button></div><div class="opt"><span>Show flight paths</span><button class="btn sm" id="optRt">${settings.routes ? 'On' : 'Off'}</button></div>`);
  $('optSnd').onclick = e => { settings.sound = !settings.sound; store.set('settings', settings); e.target.textContent = settings.sound ? 'On' : 'Off'; sfx.click(); };
  $('optRt').onclick = e => { settings.routes = !settings.routes; store.set('settings', settings); e.target.textContent = settings.routes ? 'On' : 'Off'; };
}
function pauseMenu() {
  if (mode !== 'play') return;
  const was = paused; paused = true; updateHud();
  openInfo('Paused', `<div class="pausemenu"><button class="btn red" id="pmRes">Resume</button><button class="btn" id="pmSet">Settings</button><button class="btn" id="pmQuit">Abandon outbreak</button><button class="btn" id="pmHome">Return to homepage</button></div>`);
  $('pmHome').onclick = goHome;
  $('pmRes').onclick = () => { show('info', false); paused = was; G._wasPaused = undefined; updateHud(); };
  $('pmSet').onclick = settingsUI;
  $('pmQuit').onclick = () => { show('info', false); G._wasPaused = undefined; clearSave(); toMenu(); };
  G._wasPaused = was;
}

/* ============================================================
   Input
   ============================================================ */
const ptrs = new Map(); let drag = null, moved = 0, pinch0 = 0;
map.addEventListener('pointerdown', e => {
  map.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0;
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; }
});
map.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) { hover(e.clientX, e.clientY); return; }
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch0); pinch0 = d; moved = 99; return;
  }
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.hypot(dx, dy));
    if (moved > 5) { view.x = drag.vx + dx; view.y = drag.vy + dy; clampView(); }
  }
});
map.addEventListener('pointerup', e => {
  const was = ptrs.has(e.pointerId); ptrs.delete(e.pointerId);
  if (was && ptrs.size === 0 && moved <= 5) click(e.clientX, e.clientY);
  if (ptrs.size < 2) pinch0 = 0; drag = null;
});
map.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; });
map.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .0015)); }, { passive: false });
function zoomAt(px, py, f) {
  const nk = clamp(view.k * f, view.min, view.max), r = nk / view.k;
  view.x = px - (px - view.x) * r; view.y = py - (py - view.y) * r; view.k = nk; clampView();
}
const hitCtx = document.createElement('canvas').getContext('2d');
function countryAt(sx, sy) {
  const [wx, wy] = s2w(sx, sy);
  let best = -1;
  for (let i = 0; i < C.length; i++) if (hitCtx.isPointInPath(C[i].path, wx, wy)) { best = i; break; }
  if (best < 0) { // generous pick for tiny countries
    let bd = 3.5 / Math.max(1, view.k * .6);
    for (let i = 0; i < C.length; i++) { const d = Math.hypot(C[i].cx - wx, C[i].cy - wy); if (d < bd) { bd = d; best = i; } }
  }
  return best;
}
function hover(x, y) {
  const tip = $('tip');
  if (mode !== 'pick' && mode !== 'play') { tip.classList.add('hide'); return; }
  hoverC = countryAt(x, y);
  if (hoverC < 0) { tip.classList.add('hide'); return; }
  const c = C[hoverC];
  const extra = mode === 'play' ? `${fmt(G.c[hoverC].I)} infected \u00b7 ${fmt(G.c[hoverC].D)} dead` : `${fmt(c.pop)} people`;
  tip.innerHTML = `<b>${c.n}</b>${extra}`;
  tip.style.left = Math.min(x, SW - 220) + 'px'; tip.style.top = Math.min(y, SH - 70) + 'px'; tip.classList.remove('hide');
}
function click(x, y) {
  if (mode === 'pick') {
    const i = countryAt(x, y);
    if (i >= 0 && C[i].pop > 0) { pendingZero = i; $('pickName').textContent = C[i].n; show('pickconf', true); sfx.click(); }
    return;
  }
  if (mode !== 'play') return;
  // bubbles first
  for (let k = G.bubbles.length - 1; k >= 0; k--) {
    const b = G.bubbles[k], [bx, by] = w2s(b.x, b.y);
    if (Math.hypot(bx - x, by - y) < 32) { popBubble(b); return; }
  }
  const i = countryAt(x, y);
  if (i >= 0) { sel = i; $('cinfo').classList.remove('hide'); renderCinfo(); sfx.click(); }
  else { sel = -1; $('cinfo').classList.add('hide'); }
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (mode === 'play') {
    if (e.key === ' ') { e.preventDefault(); if (!$('evo').classList.contains('hide')) return; setSpeed(paused ? 1 : 0); }
    else if (e.key === '1') setSpeed(1); else if (e.key === '2') setSpeed(2);
    else if (e.key.toLowerCase() === 'm') toggleSound();
    else if (e.key.toLowerCase() === 'c') collectAll();
    else if (e.key.toLowerCase() === 'e') { $('evo').classList.contains('hide') ? openEvo() : closeEvo(); }
    else if (e.key === 'Escape') { if (!$('evo').classList.contains('hide')) closeEvo(); else if ($('info').classList.contains('hide')) pauseMenu(); }
  } else if (e.key === 'Escape') {
    if (!$('info').classList.contains('hide')) show('info', false);
    else if (mode === 'select') { show('select', false); show('menu', true); mode = 'menu'; }
    else if (mode === 'pick') { show('map', false); show('pick', false); show('pickconf', false); show('bg', true); mode = 'select'; show('select', true); }
  }
});

/* wiring */
$('mPlay').onclick = () => { sfx.click(); openSelect(); };
$('mCont').onclick = continueGame;
addEventListener('pagehide', saveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
refreshContinue();
if (!hasStorage()) { const f = document.querySelector('#menu .foot'); if (f) f.textContent += ' Saving is unavailable in this browser, so progress will not be kept.'; }
const HOME_URL = 'https://sites.google.com/view/idkw23232/home';
function goHome() {
  // Sandboxed embeds (Google Sites) may block top navigation silently, so try the top window first,
  // then fall back to a new tab if this page is still here a moment later.
  let left = false;
  addEventListener('pagehide', () => { left = true; }, { once: true });
  try {
    const a = document.createElement('a'); a.href = HOME_URL; a.target = '_top'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) {}
  setTimeout(() => {
    if (left) return;
    const w = window.open(HOME_URL, '_blank', 'noopener');
    if (!w) { try { window.top.location.href = HOME_URL; } catch (e) { window.location.href = HOME_URL; } }
  }, 350);
}
$('mHome').onclick = goHome;
$('mHow').onclick = howTo; $('mScores').onclick = scores; $('mSet').onclick = settingsUI;
$('infoX').onclick = () => { show('info', false); if (mode === 'play' && G && G._wasPaused !== undefined) { paused = G._wasPaused; G._wasPaused = undefined; updateHud(); } };
$('selClose').onclick = () => { show('select', false); show('menu', true); mode = 'menu'; };
$('typeList').onclick = e => { const b = e.target.closest('.tcard'); if (!b) return; setup.type = b.dataset.id; setup.name = ''; sfx.click(); renderSelect(); };
$('typeDetail').onclick = e => {
  const d = e.target.closest('.chip'); if (d) { setup.diff = d.dataset.d; setup.name = $('pname').value; sfx.click(); renderSelect(); return; }
  if (e.target.id === 'selGo') startPick();
};
$('pickGo').onclick = () => { if (pendingZero >= 0) beginGame(pendingZero); };
$('pickNo').onclick = () => { pendingZero = -1; show('pickconf', false); };
$('evoBtn').onclick = () => { sfx.click(); openEvo(); };
$('evoClose').onclick = closeEvo;
$('webAll').onclick = () => { WEB.all = !WEB.all; sfx.click(); renderTraits(); };
$('menuBtn').onclick = pauseMenu;
function toggleSound() { settings.sound = !settings.sound; store.set('settings', settings); $('sndBtn').innerHTML = ic(settings.sound ? 'sound' : 'mute'); if (settings.sound) sfx.click(); }
$('sndBtn').onclick = toggleSound;
$('collectBtn').onclick = collectAll;
$('zIn').onclick = () => zoomAt(SW / 2, SH / 2, 1.5);
$('zOut').onclick = () => zoomAt(SW / 2, SH / 2, 1 / 1.5);
$('zFit').onclick = () => fitView(true);
map.addEventListener('pointerleave', () => { $('tip').classList.add('hide'); hoverC = -1; });
map.addEventListener('pointerdown', () => $('tip').classList.add('hide'));
function toast(html, ms) { const t = $('toast'); t.innerHTML = html; t.classList.remove('hide'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.add('hide'), ms || 7000); }
$('tabs').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; evoTab = b.dataset.t; evoSel = null; WEB.center = true; sfx.click(); renderTraits(); };
$('traits').onclick = e => { const b = e.target.closest('.trait'); if (!b) return; evoSel = b.dataset.id; sfx.click(); renderTraits(); };
$('speed').onclick = e => { const b = e.target.closest('button'); if (b) setSpeed(+b.dataset.s); };
addEventListener('resize', resize);

(document.getElementById('boot') || { remove() {} }).remove();
hydrateIcons(); $('sndBtn').innerHTML = ic(settings.sound ? 'sound' : 'mute');
resize(); toMenu();
requestAnimationFrame(frame);
window.__dbg = { get G() { return G; }, step, newGame, TR, C, beginGame, setup, recalc, get mode() { return mode; } };
}
})();
