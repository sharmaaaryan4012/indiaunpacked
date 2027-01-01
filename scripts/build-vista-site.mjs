// Turns OpenStreetMap geometry and a few traced plots into data/generated/vista-site.json: the ground plan of the 3D scene.
// Local frame, in metres: the x axis runs along Kartavya Path from Rashtrapati Bhavan (west) to India Gate (east),
// z points south, and the origin sits on the Path's centre line between Rafi Marg and Janpath.
// Usage: node scripts/build-vista-site.mjs            (uses .cache/vista-osm.json, fetching it once if missing)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const CACHE = '.cache/vista-osm.json';
const BBOX = '28.600,77.190,28.628,77.244';
const QUERY = `[out:json][timeout:120];(
way["building"](${BBOX});relation["building"](${BBOX});way["building:part"](${BBOX});way["highway"](${BBOX});
way["natural"](${BBOX});way["water"](${BBOX});way["leisure"](${BBOX});way["landuse"](${BBOX});way["historic"](${BBOX});
way["man_made"](${BBOX});way["barrier"~"wall|fence"](${BBOX});node["natural"="tree"](${BBOX});way["amenity"="fountain"](${BBOX}););out tags geom;`;
if (!existsSync(CACHE)) {
  mkdirSync('.cache', { recursive: true });
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(QUERY), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'vista-site-build' } });
  if (!r.ok) throw new Error(`Overpass ${r.status}`);
  writeFileSync(CACHE, await r.text());
}
const osm = JSON.parse(readFileSync(CACHE, 'utf8')).elements;
const plots = JSON.parse(readFileSync(new URL('../data/curated/vista-plots.json', import.meta.url), 'utf8'));
const byId = new Map(osm.map((e) => [e.type[0] + e.id, e]));

// ---------- Projection ----------
const LAT0 = 28.61365, LON0 = 77.2145, KX = 111320 * Math.cos((28.614 * Math.PI) / 180), KY = 110850;
const flat = (p) => [(p.lon - LON0) * KX, -(p.lat - LAT0) * KY];
const mid = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
const rb = mid(byId.get('w44187405').geometry.map(flat)), ig = mid(byId.get('w361709652').geometry.map(flat));
const tilt = Math.atan2(ig[1] - rb[1], ig[0] - rb[0]);
const co = Math.cos(-tilt), si = Math.sin(-tilt);
const turn = ([x, z]) => [x * co - z * si, x * si + z * co];
const Z0 = turn(ig)[1];
const pt = (p) => { const [x, z] = turn(flat(p)); return [x, z - Z0]; };
const r1 = (n) => Math.round(n * 10) / 10;

// ---------- Geometry helpers ----------
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const segDist = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; const t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l)) : 0; return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); };
function simplify(p, tol) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const go = (a, b) => { let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = segDist(p[i][0], p[i][1], p[a], p[b]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; go(a, k); go(k, b); } };
  go(0, p.length - 1);
  return p.filter((_, i) => keep[i]);
}
const open = (p) => (p.length > 1 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.05 ? p.slice(0, -1) : p);
// A closed ring, simplified, counter-clockwise when seen from above with z pointing south.
function ring(pts, tol) {
  let p = open(pts);
  const far = p.reduce((m, q, i) => (Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[m][0] - p[0][0], p[m][1] - p[0][1]) ? i : m), 0);
  p = [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify([...p.slice(far), p[0]], tol).slice(0, -1)];
  return area(p) < 0 ? p.reverse() : p;
}
function stitch(ways) {
  const rings = [], left = ways.map((w) => w.slice());
  while (left.length) {
    let r = left.pop();
    for (let moved = true; moved && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) > 0.05;) {
      moved = false;
      for (let i = 0; i < left.length; i++) {
        const w = left[i], e = r.at(-1);
        const near = (q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 0.05;
        if (near(w[0])) r = [...r, ...w.slice(1)]; else if (near(w.at(-1))) r = [...r, ...w.reverse().slice(1)]; else continue;
        left.splice(i, 1); moved = true; break;
      }
    }
    rings.push(r);
  }
  return rings;
}
function footprint(e, tol) {
  if (e.type === 'way') return { o: [ring(e.geometry.map(pt), tol)], i: [] };
  const part = (role) => stitch((e.members ?? []).filter((m) => m.geometry && m.role === role).map((m) => m.geometry.map(pt))).map((r) => ring(r, tol)).filter((r) => r.length > 2);
  return { o: part('outer'), i: part('inner') };
}
const out = (p) => p.flatMap(([x, z]) => [r1(x), r1(z)]);

// ---------- Landmarks ----------
const taken = new Set(plots.skip), landmarks = {};
for (const [id, src] of Object.entries(plots.landmarks)) {
  const f = { o: [], i: [] };
  for (const k of src.osm ?? []) {
    const e = byId.get(k); if (!e) throw new Error(`${id}: ${k} not in the extract`);
    taken.add(k); for (const m of e.members ?? []) taken.add('w' + m.ref);
    const g = footprint(e, src.tol ?? 0.4); f.o.push(...g.o); f.i.push(...g.i);
  }
  // Traced or announced plots are rectangles in the local frame: [x, z, width, depth].
  for (const [x, z, w, d] of src.rects ?? []) f.o.push(ring([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], 0.1));
  const all = f.o.flat(), c = mid(all), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const [ux, uz] = [c[0], c[1] + Z0], [fx, fz] = [ux * co + uz * si, -ux * si + uz * co];
  landmarks[id] = { c: c.map(r1), size: [r1(Math.max(...xs) - Math.min(...xs)), r1(Math.max(...zs) - Math.min(...zs))], ll: [+(LAT0 - fz / KY).toFixed(5), +(LON0 + fx / KX).toFixed(5)], o: f.o.map(out), i: f.i.map(out) };
}

// ---------- Streets ----------
const WIDTH = { primary: 12, secondary: 10.5, tertiary: 9, secondary_link: 6, tertiary_link: 5.5, residential: 6, unclassified: 6, living_street: 5, service: 4.5 };
const X0 = -2000, X1 = 2800, ZN = -1230, ZS = 950;
const near = ([x, z]) => x > X0 && x < X1 && z > ZN && z < ZS;
const roads = [], walks = [];
for (const e of osm) {
  const t = e.tags ?? {}, h = t.highway;
  if (e.type !== 'way' || !h || t.tunnel === 'yes' || Number(t.layer) < 0 || t.area === 'yes') continue;
  const line = e.geometry.map(pt);
  if (!line.some(near)) continue;
  const name = t.name ?? '';
  if (name === 'Kartavya Path') { roads.push({ w: 26, k: 0, p: line, name }); continue; }
  if (WIDTH[h]) roads.push({ w: WIDTH[h] + (Number(t.lanes) >= 3 ? 4 : 0), k: h === 'service' || h === 'residential' ? 2 : 1, p: line, name });
  else if (h === 'footway' || h === 'path' || h === 'pedestrian' || h === 'steps') walks.push({ w: h === 'pedestrian' ? 6 : 2.4, p: line });
}

// ---------- Ground ----------
const polys = { lawn: [], park: [], water: [], paved: [], wood: [], gravel: [] };
for (const e of osm) {
  if (e.type !== 'way' || !e.geometry || e.geometry.length < 4) continue;
  const t = e.tags ?? {}, line = e.geometry.map(pt);
  if (Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) > 0.1 || !line.some(near)) continue;
  const kind = t.natural === 'water' || t.water || t.leisure === 'swimming_pool' ? 'water' : t.natural === 'wood' ? 'wood'
    : t.landuse === 'grass' || t.leisure === 'pitch' ? 'lawn' : t.leisure === 'garden' || t.leisure === 'park' || t.leisure === 'golf_course' ? 'park'
    : t.amenity === 'parking' || (t.highway && t.area === 'yes') ? 'paved' : null;
  if (!kind || Math.abs(area(line)) < 40) continue;
  const p = ring(line, kind === 'water' ? 0.5 : 1);
  if (p.length > 2) polys[kind].push(p);
}
for (const k of ['lawn', 'paved', 'gravel']) for (const src of plots[k] ?? []) polys[k].push(ring(src.map(([x, z]) => [x, z]), 0.1));

// ---------- Other buildings ----------
const context = [];
const lmRings = Object.entries(landmarks).flatMap(([id, l]) => (plots.landmarks[id].noClear ? [] : l.o.map((o) => { const p = []; for (let i = 0; i < o.length; i += 2) p.push([o[i], o[i + 1]]); return p; })));
for (const e of osm) {
  const t = e.tags ?? {};
  if (!t.building || taken.has(e.type[0] + e.id) || t.location === 'underground') continue;
  const f = footprint(e, 1.1);
  for (const o of f.o) {
    const c = mid(o), a = Math.abs(area(o));
    if (!near(c) || a < 60 || o.length < 3) continue;
    if (plots.skipArea.some(([x0, z0, x1, z1]) => c[0] > x0 && c[0] < x1 && c[1] > z0 && c[1] < z1)) continue;
    if (lmRings.some((r) => inside(c[0], c[1], r) || o.some((q) => inside(q[0], q[1], r)))) continue;
    if (context.some((b) => Math.hypot(b.c[0] - c[0], b.c[1] - c[1]) < 4 && Math.abs(b.a - a) < a * 0.3)) continue;
    const lv = Number(t['building:levels']), ht = parseFloat(t.height);
    const h = ht || (lv ? lv * 3.4 : a > 2400 ? 15 : a > 900 ? 11 : 6.5);
    context.push({ c, a, h, o, i: f.i.filter((q) => inside(...mid(q), o) && Math.abs(area(q)) > 60) });
  }
}

// ---------- Trees ----------
// A 2 m raster of everything a trunk may not stand on. Individually mapped trees come first, then avenues, then grounds.
const CELL = 2, GW = Math.ceil((X1 - X0) / CELL), GH = Math.ceil((ZS - ZN) / CELL);
const block = new Uint8Array(GW * GH), green = new Uint8Array(GW * GH);
const idx = (x, z) => { const i = Math.floor((x - X0) / CELL), j = Math.floor((z - ZN) / CELL); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
const fillPoly = (p, pad, grid, val, grow = 0) => {
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
  for (let x = Math.min(...xs) - pad; x <= Math.max(...xs) + pad; x += CELL) for (let z = Math.min(...zs) - pad; z <= Math.max(...zs) + pad; z += CELL) {
    const k = idx(x, z); if (k < 0) continue;
    if (inside(x, z, p) || (pad && p.some((q, n) => segDist(x, z, q, p[(n + 1) % p.length]) < pad))) grid[k] = val + grow;
  }
};
const fillLine = (p, r, grid, val) => { for (let n = 1; n < p.length; n++) { const a = p[n - 1], b = p[n]; for (let x = Math.min(a[0], b[0]) - r; x <= Math.max(a[0], b[0]) + r; x += CELL) for (let z = Math.min(a[1], b[1]) - r; z <= Math.max(a[1], b[1]) + r; z += CELL) { const k = idx(x, z); if (k >= 0 && segDist(x, z, a, b) < r) grid[k] = val; } } };
for (const p of [...polys.park, ...polys.wood]) fillPoly(p, 0, green, 1);
for (const p of polys.lawn) fillPoly(p, 0, green, 2);
for (const p of polys.water) fillPoly(p, 3, block, 1);
for (const p of polys.paved) fillPoly(p, 1, block, 1);
for (const r of roads) fillLine(r.p, r.w / 2 + 2, block, 1);
for (const r of lmRings) fillPoly(r, 7, block, 1);
for (const c of context) fillPoly(c.o, 4, block, 1);
for (const [x0, z0, x1, z1] of plots.noTrees) fillPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, block, 1);
let seed = 20270101; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const trees = [], grid = new Map();
const put = (x, z, s, kind, gap) => {
  const k = idx(x, z); if (k < 0 || block[k]) return false;
  const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(`${gx + i},${gz + j}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < gap) return false;
  const key = `${gx},${gz}`; grid.set(key, [...(grid.get(key) ?? []), [x, z]]);
  trees.push([Math.round(x), Math.round(z), Math.round(s * 10), kind]); return true;
};
// kind 0: broad avenue tree (jamun, neem), 1: tall, 2: small or clipped.
for (const e of osm) if (e.type === 'node' && e.tags?.natural === 'tree') { const [x, z] = pt(e); put(x, z, 0.9 + rnd() * 0.35, 0, 3); }
for (const r of roads) {
  if (r.k === 0) continue;
  const step = r.k === 1 ? 14 : 24, off = r.w / 2 + 4;
  for (let n = 1; n < r.p.length; n++) {
    const a = r.p[n - 1], b = r.p[n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (let d = step / 2; d < l; d += step) for (const s of [-1, 1]) put(a[0] + ux * d - uz * s * off + (rnd() - 0.5), a[1] + uz * d + ux * s * off + (rnd() - 0.5), (r.k === 1 ? 0.95 : 0.75) + rnd() * 0.4, rnd() < 0.2 ? 1 : 0, 8);
  }
}
// Grounds: parks and woods are thick, lawns are open, the bungalow plots are leafy.
for (let x = X0 + 20; x < X1 - 20; x += 19) for (let z = ZN + 20; z < ZS - 20; z += 19) {
  const jx = x + (rnd() - 0.5) * 16, jz = z + (rnd() - 0.5) * 16, k = idx(jx, jz); if (k < 0) continue;
  const g = green[k], core = Math.abs(jz) < 150 && jx > -900;
  const p = core ? 0 : g === 2 ? 0.14 : g === 1 ? 0.42 : 0.5;
  if (rnd() < p) put(jx, jz, 0.7 + rnd() * 0.5, rnd() < 0.25 ? 1 : 0, 8);
}

const inView = (p) => p.some(near);
const site = {
  note: 'Generated by scripts/build-vista-site.mjs. Metres; x along Kartavya Path, z south. Map data © OpenStreetMap contributors, ODbL.',
  origin: [LAT0, LON0], tilt: +((tilt * 180) / Math.PI).toFixed(3), bounds: [X0, ZN, X1, ZS], landmarks,
  roads: roads.map((r) => [r.w, r.k, out(simplify(r.p, 0.5))]),
  walks: walks.map((r) => [r.w, out(simplify(r.p, 0.6))]),
  ...Object.fromEntries(Object.entries(polys).map(([k, v]) => [k, v.filter(inView).map(out)])),
  context: context.map((b) => [r1(b.h), out(b.o).map(Math.round), ...b.i.map((q) => out(q).map(Math.round))]),
  trees: trees.flat(),
};
mkdirSync('data/generated', { recursive: true });
writeFileSync('data/generated/vista-site.json', JSON.stringify(site));
console.log(`tilt ${site.tilt} deg, ${Object.keys(landmarks).length} landmarks, ${roads.length} roads, ${context.length} other buildings, ${trees.length} trees, ${(JSON.stringify(site).length / 1024).toFixed(0)} KB`);
for (const [id, l] of Object.entries(landmarks)) console.log(id.padEnd(26), 'x', String(l.c[0]).padStart(8), 'z', String(l.c[1]).padStart(7), 'size', l.size.join(' x '), 'pts', l.o.map((o) => o.length / 2).join('+'), 'holes', l.i.length, l.ll.join(','));
