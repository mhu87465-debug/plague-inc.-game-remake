// Converts Natural Earth 110m countries into compact projected world data for the game.
const fs = require('fs');
const gj = JSON.parse(fs.readFileSync(__dirname + '/ne.geojson', 'utf8'));
const W = 1000, LAT_TOP = 83, LAT_BOT = -56;
const rad = d => d * Math.PI / 180;
const miller = lat => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * rad(lat)));
const k = W / (2 * Math.PI);
const yTop = miller(LAT_TOP);
const proj = (lon, lat) => [(lon + 180) / 360 * W, (yTop - miller(lat)) * k];
const H = (yTop - miller(LAT_BOT)) * k;

function dp(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const ringArea = r => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; };
// spherical-ish area in km2
function sphArea(ring) {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [l1, p1] = ring[i], [l2, p2] = ring[i + 1];
    s += rad(l2 - l1) * (Math.sin(rad(p1)) + Math.sin(rad(p2)));
  }
  return Math.abs(s / 2) * 6371 * 6371;
}
const LANDLOCKED = new Set('AFG ARM AUT AZE BLR BTN BOL BWA BFA BDI CAF TCD CZE SWZ ETH HUN KAZ KOS LAO LSO MKD MWI MLI MDA MNG NPL NER PRY RWA SRB SVK SDS CHE TJK TKM UGA UZB ZMB ZWE'.split(' '));
const AIR_EXTRA = new Set(['ISL', 'FJI', 'GRL', 'PNG', 'SLB', 'VUT']);

const out = []; let dbg=0;
for (const f of gj.features) {
  const p = f.properties;
  const iso = (p.ISO_A3 && p.ISO_A3 !== '-99') ? p.ISO_A3 : p.ADM0_A3;
  if (iso === 'ATA' || iso === 'ATF') continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let area = 0, rings = [], raw = [];
  let best = null;
  for (const poly of polys) {
    const outer = poly[0];
    let a = sphArea(outer);
    for (let h = 1; h < poly.length; h++) a -= sphArea(poly[h]);
    area += a;
    const pr = outer.map(([lo, la]) => proj(lo, Math.max(la, LAT_BOT - 5)));
    raw.push(outer);
    const pa = Math.abs(ringArea(pr));
    if (!best || pa > best.pa) best = { pa, pr, outer };
    rings.push({ pr, pa });
  }
  const keepRings = rings.filter(r => r.pa > 0.2 || r === rings.find(x => x.pr === best.pr));
  if (!keepRings.length) continue;
  // centroid of largest ring
  let cx = 0, cy = 0, A = 0; const R = best.pr;
  for (let i = 0; i < R.length - 1; i++) { const c = R[i][0] * R[i + 1][1] - R[i + 1][0] * R[i][1]; cx += (R[i][0] + R[i + 1][0]) * c; cy += (R[i][1] + R[i + 1][1]) * c; A += c; }
  cx /= 3 * A; cy /= 3 * A;
  if (!isFinite(cx)) { cx = R[0][0]; cy = R[0][1]; }
  // latitude of centroid
  const lat = best.outer.reduce((s, q) => s + q[1], 0) / best.outer.length;
  const polysOut = keepRings.map(r => {
    const m = r.pr.length >> 1; const s = dp(r.pr.slice(0, m + 1), 0.22).concat(dp(r.pr.slice(m), 0.22).slice(1));
    const flat = []; for (const [x, y] of s) flat.push(+x.toFixed(1), +y.toFixed(1));
    return flat;
  }).filter(a => a.length >= 6);
  const pop = p.POP_EST;
  out.push({
    n: p.NAME, i: iso, pop, cont: p.CONTINENT, inc: parseInt(p.INCOME_GRP) || 3,
    lat: +lat.toFixed(1), cx: +cx.toFixed(1), cy: +cy.toFixed(1), area: Math.round(area),
    land: LANDLOCKED.has(iso) ? 1 : 0, air: (pop >= 2.5e6 || AIR_EXTRA.has(iso)) ? 1 : 0,
    p: polysOut, _raw: raw
  });
}

// ---- merge tiny territories into readable regions ----
const GROUPS = [
  ['Caribbean Islands', ['Haiti','Dominican Rep.','Bahamas','Puerto Rico','Jamaica','Trinidad and Tobago']],
  ['Central America', ['Guatemala','Honduras','Nicaragua','Panama','Costa Rica','El Salvador','Belize']],
  ['Guianas', ['Suriname','Guyana']],
  ['Balkans', ['Serbia','Croatia','Bosnia and Herz.','Albania','North Macedonia','Montenegro','Kosovo','Slovenia']],
  ['Baltic States', ['Lithuania','Latvia','Estonia']],
  ['Benelux', ['Netherlands','Belgium','Luxembourg']],
  ['Czechia & Slovakia', ['Czechia','Slovakia']],
  ['Alpine States', ['Austria','Switzerland']],
  ['Caucasus', ['Azerbaijan','Georgia','Armenia']],
  ['Central Asian Republics', ['Turkmenistan','Kyrgyzstan','Tajikistan']],
  ['Himalayan States', ['Nepal','Bhutan']],
  ['Gulf States', ['United Arab Emirates','Oman','Kuwait','Qatar']],
  ['Levant', ['Israel','Jordan','Lebanon','Palestine','Cyprus','N. Cyprus']],
  ['Upper Guinea', ['Guinea','Sierra Leone','Liberia','Guinea-Bissau']],
  ['Gulf of Guinea', ['Benin','Togo']],
  ['Gabon & Congo', ['Congo','Gabon','Eq. Guinea']],
  ['Great Lakes', ['Rwanda','Burundi']],
  ['Red Sea Coast', ['Eritrea','Djibouti']],
  ['Pacific Islands', ['Fiji','Vanuatu','Solomon Is.','New Caledonia']],
  ['Senegal', ['Senegal','Gambia']],
  ['South Africa', ['South Africa','Lesotho','eSwatini']],
  ['Morocco', ['Morocco','W. Sahara']],
  ['Somalia', ['Somalia','Somaliland']],
  ['Romania', ['Romania','Moldova']],
  ['Malaysia', ['Malaysia','Brunei']],
  ['Indonesia', ['Indonesia','Timor-Leste']],
  ['Argentina', ['Argentina','Falkland Is.']]
];
{
  const byName = new Map(out.map((c, i) => [c.n, i]));
  const drop = new Set(); const adds = [];
  for (const [name, mem] of GROUPS) {
    const idx = mem.map(m => { if (!byName.has(m)) throw new Error('missing ' + m); return byName.get(m); });
    const ms = idx.map(i => out[i]);
    const lead = ms.reduce((a, b) => b.pop > a.pop ? b : a);
    const pop = ms.reduce((s, c) => s + c.pop, 0);
    const inc = Math.round(ms.reduce((s, c) => s + c.inc * c.pop, 0) / pop);
    const merged = {
      n: name, i: lead.i, pop, cont: lead.cont, inc,
      lat: lead.lat, cx: lead.cx, cy: lead.cy, area: ms.reduce((s, c) => s + c.area, 0),
      land: ms.every(c => c.land) ? 1 : 0, air: ms.some(c => c.air) ? 1 : 0,
      p: [].concat(...ms.map(c => c.p)), _raw: [].concat(...ms.map(c => c._raw)),
      inc2: 0, inc_: 0, mem: ms.filter(c => c !== lead).map(c => c.n).concat([]).sort()
    };
    merged.mem = ms.map(c => c.n).sort();
    delete merged.inc2; delete merged.inc_;
    idx.forEach(i => drop.add(i)); adds.push(merged);
  }
  const keep = out.filter((_, i) => !drop.has(i));
  out.length = 0; out.push(...keep, ...adds);
}
out.forEach(c => { let w = 0; for (const r of c.p) { let a = 1e9, b = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); } w = Math.max(w, b - a); } c.lw = +w.toFixed(1); });
// adjacency
const bb = out.map(c => { let a = 1e9, b = 1e9, c2 = -1e9, d = -1e9; for (const r of c._raw) for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c2 = Math.max(c2, x); d = Math.max(d, y); } return [a, b, c2, d]; });
out.forEach(c => c.adj = []);
for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
  const A = bb[i], B = bb[j];
  if (A[0] > B[2] + 0.3 || B[0] > A[2] + 0.3 || A[1] > B[3] + 0.3 || B[1] > A[3] + 0.3) continue;
  let hit = false;
  outer: for (const r1 of out[i]._raw) for (const [x1, y1] of r1) { for (const r2 of out[j]._raw) for (const [x2, y2] of r2) { if (Math.abs(x1 - x2) < 0.12 && Math.abs(y1 - y2) < 0.12) { hit = true; break outer; } } }
  if (hit) { out[i].adj.push(j); out[j].adj.push(i); }
}
out.forEach(c => delete c._raw);
// seaport: not landlocked and (pop>=1M or small island)
out.forEach(c => { c.sea = (!c.land && (c.pop >= 1e6 || c.area < 120000)) ? 1 : 0; if (c.pop < 20000) c.sea = 0; });
const world = { w: W, h: +H.toFixed(1), c: out };
const js = JSON.stringify(world);
fs.writeFileSync(__dirname + '/world.json', js);
console.log('countries', out.length, 'bytes', js.length, 'H', H.toFixed(1));
console.log('isolated:', out.filter(c => !c.adj.length).length);
console.log(out.filter(c => ['Spain', 'Morocco', 'Panama', 'Colombia', 'Russia', 'Japan', 'Greenland', 'Iceland'].includes(c.n)).map(c => c.n + ':' + c.adj.map(a => out[a].n).join('/')).join('\n'));
console.log(out.filter(c=>c.pop<4e6||c.lw<6).map(c=>c.n+':'+c.lw).join(', '));
console.log('totalPop', out.reduce((s, c) => s + c.pop, 0));
