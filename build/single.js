// Builds one self-contained file: ../blight-theory-single.html (CSS, markup, game code and map data all inline)
const fs = require('fs'), path = require('path');
let t = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
const world = fs.readFileSync(path.join(__dirname, 'world.json'), 'utf8').trim();
if (world.includes('</')) throw new Error('world.json contains </');
const head = "fetch('world.json').then(r => { if (!r.ok) throw new Error('world.json ' + r.status); return r.json(); }).then(WORLD => {\n\"use strict\";";
if (!t.includes(head)) throw new Error('head marker missing');
t = t.replace(head, "(function () {\nconst WORLD = JSON.parse(document.getElementById('worlddata').textContent);\n\"use strict\";");
const tailRe = /\}\)\.catch\(err => \{[\s\S]*?\}\);(\s*<\/script>)/;
if (!tailRe.test(t)) throw new Error('tail marker missing');
t = t.replace(tailRe, '})();$1');
// "use strict" must be first statement to take effect; move the directive ahead of WORLD
t = t.replace("(function () {\nconst WORLD = JSON.parse(document.getElementById('worlddata').textContent);\n\"use strict\";", "(function () {\n\"use strict\";\nconst WORLD = JSON.parse(document.getElementById('worlddata').textContent);");
const i = t.lastIndexOf('<script>');
t = t.slice(0, i) + '<script type="application/json" id="worlddata">' + world + '</script>\n' + t.slice(i);
fs.writeFileSync(path.join(__dirname, '..', 'blight-theory-single.html'), t);
console.log('written', t.length);
