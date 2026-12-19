// Splits template.html into a CDN-friendly repo layout under ../repo
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..');
fs.mkdirSync(path.join(out, 'embed'), { recursive: true });
const t = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const css = t.match(/<style>([\s\S]*?)<\/style>/)[1].trim() + '\n';
const bodyStart = t.indexOf('<body>') + 6;
const scriptStart = t.indexOf('<script>', bodyStart);
let ui = t.slice(bodyStart, scriptStart);
ui = ui.replace(/<div id="boot"[\s\S]*?<\/div>\n?/, '').trim() + '\n';
let js = t.slice(scriptStart + 8, t.indexOf('</script>', scriptStart));
const head = "fetch('world.json').then(r => { if (!r.ok) throw new Error('world.json ' + r.status); return r.json(); }).then(WORLD => {\n\"use strict\";";
if (!js.includes(head)) throw new Error('head marker missing');
js = js.replace(head, "function start(WORLD) {\n\"use strict\";");
const tailRe = /\}\)\.catch\(err => \{[\s\S]*?\}\);\s*$/;
if (!tailRe.test(js)) throw new Error('tail marker missing');
js = js.replace(tailRe, "}\n");
const loader = `/*!
 * Blight Theory: an original pandemic strategy game.
 * Loader: fetches its own CSS, markup (ui.html) and map data (world.json) from the same
 * folder as this script, so it works from a local server, GitHub Pages or jsDelivr
 * (https://cdn.jsdelivr.net/gh/USER/REPO@TAG/blight-theory.js) and inside a Google Sites embed.
 * Set window.BLIGHT_BASE = 'https://your.host/path/' before loading to override the folder.
 */
(function () {
  'use strict';
  var el = document.currentScript;
  var BASE = window.BLIGHT_BASE || (el && el.src ? el.src.replace(/[?#].*$/, '').replace(/[^\\/]*$/, '') : './');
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
        boot.textContent = 'Could not load game files from ' + BASE + '\\n' + err.message + '\\nCheck the folder layout in README.md';
      });
  });

`;
const game = loader + js.trim() + "\n})();\n";
fs.writeFileSync(path.join(out, 'blight-theory.js'), game);
fs.writeFileSync(path.join(out, 'blight-theory.css'), css);
fs.writeFileSync(path.join(out, 'ui.html'), ui);
fs.copyFileSync(path.join(__dirname, 'world.json'), path.join(out, 'world.json'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const search = t.match(/<meta name="claude:search" content="([^"]*)">/)[1];
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<title>Blight Theory</title>
<meta name="claude:search" content="${search}">
</head>
<body>
<noscript>Blight Theory needs JavaScript.</noscript>
<script src="blight-theory.js"></script>
</body>
</html>
`);
console.log('repo written', fs.readdirSync(out));
