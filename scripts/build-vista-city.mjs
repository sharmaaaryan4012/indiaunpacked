// The rest of New Delhi around the Central Vista, out to the horizon: real footprints, main roads, parks, forest and water
// from OpenStreetMap, in the same frame as vista-site.json but simpler. Writes data/generated/vista-city.json.
// Usage: node scripts/build-vista-city.mjs   (run build-vista-site.mjs first; fetches .cache/vista-city-osm.json once)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const CACHE = '.cache/vista-city-osm.json', B = '28.572,77.145,28.668,77.275';
const QUERY = `[out:json][timeout:175][maxsize:900000000];(way["building"](${B});relation["building"](${B});
way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${B});way["natural"~"wood|water|scrub"](${B});relation["natural"~"wood|water"](${B});
way["leisure"~"park|garden|golf_course|nature_reserve"](${B});relation["leisure"~"park|garden|nature_reserve"](${B});
way["landuse"~"forest|grass|recreation_ground"](${B});relation["landuse"="forest"](${B}););out tags geom;`;
if (!existsSync(CACHE)) {
  mkdirSync('.cache', { recursive: true });
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(QUERY), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'vista-site-build' } });
  if (!r.ok) throw new Error(`Overpass ${r.status}`);
  writeFileSync(CACHE, await r.text());
}
const osm = JSON.parse(readFileSync(CACHE, 'utf8')).elements, site = JSON.parse(readFileSync('data/generated/vista-site.json', 'utf8'));

// The same projection as the site plan: fitted so that two known landmarks land where the plan has them.
const [LAT0, LON0] = site.origin, KX = 111320 * Math.cos((28.614 * Math.PI) / 180), KY = 110850, a0 = (-site.tilt * Math.PI) / 180, co = Math.cos(a0), si = Math.sin(a0);
const turn = (lat, lon) => { const x = (lon - LON0) * KX, z = -(lat - LAT0) * KY; return [x * co - z * si, x * si + z * co]; };
const rb = site.landmarks['rashtrapati-bhavan'], t0 = turn(...rb.ll), DX = rb.c[0] - t0[0], DZ = rb.c[1] - t0[1];
const pt = (p) => { const [x, z] = turn(p.lat, p.lon); return [x + DX, z + DZ]; };
{ const g = site.landmarks['india-gate'], q = turn(...g.ll), e = Math.hypot(q[0] + DX - g.c[0], q[1] + DZ - g.c[1]); if (e > 4) throw new Error(`projection is off by ${e.toFixed(1)} m at India Gate`); }

const [X0, ZN, X1, ZS] = site.bounds, near = ([x, z]) => x > X0 && x < X1 && z > ZN && z < ZS, gap = ([x, z]) => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(ZN - z, 0, z - ZS));
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
const seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
const simplify = (p, tol) => { const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]]; while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = seg(p[i], p[a], p[b]); if (d > m) { m = d; k = i; } } if (m > tol) { keep[k] = 1; st.push([a, k], [k, b]); } } return p.filter((_, i) => keep[i]); };
const ring = (pts, tol) => { const p = pts.slice(0, -1); if (p.length < 3) return []; let far = 0; p.forEach((q, i) => { if (Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[far][0] - p[0][0], p[far][1] - p[0][1])) far = i; }); const r = [...simplify(p.slice(0, far + 1), tol).slice(0, -1), ...simplify([...p.slice(far), p[0]], tol).slice(0, -1)]; return area(r) < 0 ? r.reverse() : r; };
const closed = (l) => l.length > 3 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 1;
function stitch(ways) { const out = [], left = ways.map((w) => w.slice()); while (left.length) { let r = left.pop(); for (let ok = true; ok && !closed(r);) { ok = false; for (let i = 0; i < left.length; i++) { const w = left[i], e = r.at(-1), hit = (q) => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1; if (hit(w[0])) r = [...r, ...w.slice(1)]; else if (hit(w.at(-1))) r = [...r, ...w.reverse().slice(1)]; else continue; left.splice(i, 1); ok = true; break; } } if (closed(r)) out.push(r); } return out; }
const rings = (e) => (e.type === 'way' ? [e.geometry.map(pt)].filter(closed) : stitch((e.members ?? []).filter((m) => m.geometry && m.role !== 'inner').map((m) => m.geometry.map(pt))));
const ints = (p) => p.flatMap(([x, z]) => [Math.round(x), Math.round(z)]), mid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

const context = [], roads = [], park = [], wood = [], water = [], W = { motorway: 20, trunk: 18, primary: 14, secondary: 11, tertiary: 9 };
for (const e of osm) {
  const t = e.tags ?? {};
  if (t.building) {
    if (t.location === 'underground') continue;
    for (const o of rings(e)) {
      const c = mid(o), d = gap(c), a = Math.abs(area(o)); if (near(c) || a < (d < 900 ? 80 : d < 2200 ? 150 : 300)) continue;
      const lv = Number(t['building:levels']), h = Math.min(160, parseFloat(t.height) || (lv ? lv * 3.4 : a > 2400 ? 15 : a > 900 ? 12 : 8)), r = ring(o, d < 900 ? 2 : 4); if (r.length > 2) context.push([Math.round(h), ints(r)]);
    }
  } else if (t.highway) { if (t.tunnel === 'yes') continue; const l = e.geometry.map(pt); if (!l.some(near)) roads.push([W[t.highway], 1, ints(simplify(l, 3))]); }
  else for (const o of rings(e)) {
    if ((e.type === 'way' && o.some(near)) || Math.abs(area(o)) < 900) continue; const r = ring(o, 5); if (r.length < 3) continue;
    (t.natural === 'water' ? water : t.natural === 'wood' || t.natural === 'scrub' || t.landuse === 'forest' || t.leisure === 'nature_reserve' ? wood : park).push(ints(r));
  }
}

// Trees: thick in forest, open in parks, in rows along the roads, and scattered between the houses. None on a building, road or water.
const C = 10, E = [-6900, -6100, 6000, 4700], GW = Math.ceil((E[2] - E[0]) / C), GH = Math.ceil((E[3] - E[1]) / C), block = new Uint8Array(GW * GH), green = new Uint8Array(GW * GH);
const at = (x, z) => { const i = Math.floor((x - E[0]) / C), j = Math.floor((z - E[1]) / C); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
const fill = (r, grid, v) => { const n = r.length / 2; let z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { z0 = Math.min(z0, r[2 * i + 1]); z1 = Math.max(z1, r[2 * i + 1]); } for (let z = Math.floor(z0 / C) * C + C / 2; z <= z1; z += C) { const xs = []; for (let i = 0, j = n - 1; i < n; j = i++) { const za = r[2 * i + 1], zb = r[2 * j + 1]; if (za > z !== zb > z) xs.push(r[2 * i] + ((z - za) * (r[2 * j] - r[2 * i])) / (zb - za)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = xs[k]; x <= xs[k + 1]; x += C) { const q = at(x, z); if (q >= 0) grid[q] = v; } } };
for (const r of park) fill(r, green, 1); for (const r of [...wood, ...site.wood]) fill(r, green, 2); for (const r of water) fill(r, block, 1); for (const [, r] of context) { fill(r, block, 1); for (let i = 0; i < r.length; i += 2) { const k = at(r[i], r[i + 1]); if (k >= 0) block[k] = 1; } }
for (const [, , r] of [...roads, ...site.roads]) for (let i = 2; i < r.length; i += 2) { const l = Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]); for (let d = 0; d <= l; d += 6) { const k = at(r[i - 2] + ((r[i] - r[i - 2]) * d) / l, r[i - 1] + ((r[i + 1] - r[i - 1]) * d) / l); if (k >= 0) block[k] = 1; } }
let seed = 20270102; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), trees = [];
const put = (x, z) => { const k = at(x, z); if (k >= 0 && !block[k] && !near([x, z])) trees.push(Math.round(x), Math.round(z)); };
for (const [, , r] of roads) for (let i = 2; i < r.length; i += 2) { const l = Math.hypot(r[i] - r[i - 2], r[i + 1] - r[i - 1]), ux = (r[i] - r[i - 2]) / l, uz = (r[i + 1] - r[i - 1]) / l, step = 30 + gap([r[i], r[i + 1]]) / 40; for (let d = rnd() * step; d < l; d += step) for (const s of [-1, 1]) put(r[i - 2] + ux * d - uz * s * 16, r[i - 1] + uz * d + ux * s * 16); }
for (let x = E[0]; x < E[2];) { for (let z = E[1]; z < E[3];) { const d = gap([x, z]), s = 24 + d / 55, k = at(x, z), g = k < 0 ? 0 : green[k]; if (rnd() < (g === 2 ? 0.85 : g === 1 ? 0.28 : 0.3)) put(x + (rnd() - 0.5) * s, z + (rnd() - 0.5) * s); z += s; } x += 24 + Math.max(0, X0 - x, x - X1) / 55; }

const out = { note: 'Generated by scripts/build-vista-city.mjs. Same frame as vista-site.json. Map data © OpenStreetMap contributors, ODbL.', context, roads, park, wood, water, trees };
writeFileSync('data/generated/vista-city.json', JSON.stringify(out));
console.log(`${context.length} buildings, ${roads.length} roads, ${park.length} parks, ${wood.length} woods, ${water.length} waters, ${trees.length / 2} trees, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
