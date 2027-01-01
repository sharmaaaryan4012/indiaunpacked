// The ground the buildings stand on: Raisina Hill, streets, lawns, canals, trees, lamps and the surrounding city.
import * as THREE from 'three';
import { Builder, circle, inside, offset, pairs, ringArea, type Mats, type Pt } from './kit';

export interface Site {
  tilt: number; bounds: number[]; landmarks: Record<string, { c: Pt; size: Pt; ll: Pt; o: number[][]; i: number[][] }>;
  roads: [number, number, number[]][]; walks: [number, number[]][]; lawn: number[][]; park: number[][]; water: number[][]; paved: number[][]; wood: number[][]; gravel: number[][];
  context: [number, number[], ...number[][]][]; trees: number[];
}
// Everything around the detailed plan, out to the horizon (data/generated/vista-city.json).
export interface City { context: Site['context']; roads: Site['roads']; park: number[][]; wood: number[][]; water: number[][]; trees: number[] }
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Raisina Hill, about 13 m above Vijay Chowk. The ramp keeps Lutyens' published gradient of roughly 1 in 22.
export const HILL = 13;
export const groundY = (x: number, z: number) => HILL * smooth(-548, -832, x) * (1 - smooth(-1600, -1990, x)) * (1 - smooth(196, 420, Math.abs(z)));
const hilly = (x: number, z: number) => x < -530 && Math.abs(z) < 440;

type Buf = { p: number[]; u: number[]; i: number };
class Layer {
  b: Buf = { p: [], u: [], i: 0 };
  tri(a: Pt, b: Pt, c: Pt, depth = 0) {
    // Split long edges on the hill so every layer follows the slope.
    if (depth < 9 && (hilly(a[0], a[1]) || hilly(b[0], b[1]) || hilly(c[0], c[1]))) {
      const l = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1])], m = Math.max(...l);
      if (m > 16) {
        if (m === l[1]) [a, b, c] = [b, c, a]; else if (m === l[2]) [a, b, c] = [c, a, b];
        const h: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; this.tri(a, h, c, depth + 1); this.tri(h, b, c, depth + 1); return;
      }
    }
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(cross) < 1e-6) return;
    for (const q of cross < 0 ? [a, b, c] : [a, c, b]) { this.b.p.push(q[0], groundY(q[0], q[1]), q[1]); this.b.u.push(q[0], q[1]); }
  }
  poly(ring: Pt[]) { const v = ring.map((p) => new THREE.Vector2(p[0], p[1])); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) this.tri(ring[a], ring[b], ring[c]); }
  line(p: Pt[], w: number, caps = true) {
    const n = p.length, L: Pt[] = [], R: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(n - 1, i + 1)], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const n1 = l1 ? [-(b[1] - a[1]) / l1, (b[0] - a[0]) / l1] : null, n2 = l2 ? [-(c[1] - b[1]) / l2, (c[0] - b[0]) / l2] : null, s = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : (n1 ?? n2)!, q = n1 && n2 ? Math.min(1.6, 2 / Math.max(0.5, s[0] ** 2 + s[1] ** 2)) : 1;
      L.push([b[0] + s[0] * q * w / 2, b[1] + s[1] * q * w / 2]); R.push([b[0] - s[0] * q * w / 2, b[1] - s[1] * q * w / 2]);
    }
    for (let i = 1; i < n; i++) { this.tri(L[i - 1], R[i - 1], R[i]); this.tri(L[i - 1], R[i], L[i]); }
    if (caps && w > 3) for (const e of [p[0], p[n - 1]]) { const c = circle(e[0], e[1], w / 2, 10); for (let i = 0; i < 10; i++) this.tri(e, c[i], c[(i + 1) % 10]); }
  }
  mesh(mat: THREE.Material, order: number) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.b.p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.b.u), 2)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, mat); lay(o, order); return o;
  }
}
// Ground layers are painted in order without writing depth, so none of them flicker against each other.
function lay(o: THREE.Mesh, order: number) { const m = o.material as THREE.Material; m.polygonOffset = true; m.polygonOffsetFactor = -order; m.polygonOffsetUnits = -order * 24; m.depthWrite = order === 0; o.renderOrder = order - 40; o.receiveShadow = true; }

export function buildGround(site: Site, around: City, mats: Mats, phone: boolean) {
  const root = new THREE.Group(), G = mats.ground;
  // Base plane: a grid that is fine on the hill and coarse elsewhere, running far past the mapped area into the haze.
  {
    const xs = [-38000, -9000, -5000, -3200, -2400], zs = [-38000, -9000, -5000, -3000, -1800, -1000, -600]; for (let x = -2040; x <= -520; x += 16) xs.push(x); xs.push(0, 800, 1600, 2400, 3400, 5000, 9000, 38000); for (let z = -448; z <= 448; z += 16) zs.push(z); zs.push(600, 1000, 1800, 3000, 5000, 9000, 38000);
    const p: number[] = [], u: number[] = [], idx: number[] = []; for (const z of zs) for (const x of xs) { p.push(x, groundY(x, z), z); u.push(x, z); }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals(); const o = new THREE.Mesh(g, G.earth); lay(o, 0); root.add(o);
  }
  const fill = (rings: number[][], mat: THREE.Material, order: number) => { const l = new Layer(); for (const r of rings) l.poly(pairs(r)); root.add(l.mesh(mat, order)); };
  const gardens: number[][] = [[-1222, 207, -902, 207, -902, 340, -1222, 340], [-1222, -346, -896, -346, -896, -208, -1222, -208], [2240, -1210, 2780, -1210, 2780, -930, 2240, -930]]; for (const s of [-1, 1]) for (const [x0, x1] of [[-560, -250], [-205, 372], [412, 978], [1018, 1262]]) { const a = s > 0 ? 62 : -345, b = s > 0 ? 345 : -62; gardens.push([x0, a, x1, a, x1, b, x0, b]); }
  fill([...around.park, ...gardens, ...site.park], G.park, 1); fill([...around.wood, ...site.wood], G.wood, 2); fill(site.lawn, G.lawn, 3); fill(site.paved, G.paved, 4); fill(site.gravel, G.gravel, 5);
  // Streets: kerb, then surface, then lane marks.
  const kerb = new Layer(), minor = new Layer(), road = new Layer(), bajri = new Layer(), axis = new Layer(), marks = new Layer(), walk = new Layer();
  for (const [w, , a] of around.roads) { const p = pairs(a); kerb.line(p, w + 3, false); road.line(p, w, false); }
  for (const [w, k, a] of site.roads) {
    const p = pairs(a);
    if (k === 0) { bajri.line(p, 27); axis.line(p, 14.5); continue; }
    if (k === 1) {
      kerb.line(p, w + 1.3); road.line(p, w);
      if (w > 9) for (let i = 1; i < p.length; i++) { const [x0, z0] = p[i - 1], [x1, z1] = p[i], l = Math.hypot(x1 - x0, z1 - z0); if (Math.abs(z0) > 560 || l < 14) continue; for (let d = 4; d < l - 4; d += 9) { const q = (t: number): Pt => [x0 + ((x1 - x0) * t) / l, z0 + ((z1 - z0) * t) / l]; marks.line([q(d), q(d + 3)], 0.28, false); } }
    } else minor.line(p, w);
  }
  for (const [w, a] of site.walks) walk.line(pairs(a), w * 1.5, false);
  root.add(kerb.mesh(G.kerb, 6), minor.mesh(G.minor, 7), road.mesh(G.road, 8), bajri.mesh(G.gravel.clone(), 9), axis.mesh(G.road.clone(), 10), marks.mesh(G.line, 11));
  // Canals, each with a stone kerb.
  const rim = new Layer(), water = new Layer(); for (const r of site.water) { const p = pairs(r); rim.poly(offset(ringArea(p) < 0 ? [...p].reverse() : p, 1.1)); water.poly(p); }
  for (const a of around.water) water.poly(pairs(a));
  root.add(rim.mesh(G.kerb.clone(), 12)); const wm = water.mesh(mats.water, 13); root.add(wm); root.add(walk.mesh(G.walk, 14));

  // Soft contact shade around every large building, so nothing floats.
  {
    const p: number[] = [], c: number[] = [], add = (ring: Pt[], r: number, a: number) => { const o = offset(ring, r), n = ring.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = [[ring[i], a], [o[i], 0], [o[j], 0], [ring[i], a], [o[j], 0], [ring[j], a]] as [Pt, number][]; for (const [v, k] of q) { p.push(v[0], groundY(v[0], v[1]) + 0.05, v[1]); c.push(0.06, 0.05, 0.04, k); } } };
    for (const [id, l] of Object.entries(site.landmarks)) if (id !== 'national-stadium') for (const r of l.o) add(pairs(r), 7, 0.5); for (const b of site.context) add(pairs(b[1]), 3.5, 0.42);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, fog: true })); lay(o, 15); root.add(o);
  }
  root.add(city(site.context, phone, true), city(phone ? around.context.filter(([, o]) => Math.abs(ringArea(pairs(o))) > 350) : around.context, true, false)); const trees = plantTrees(site, around, phone); root.add(trees.group, furniture(site, mats));
  return { root, trees };
}

// ---------- The surrounding city: real footprints, windows on every wall, parapets and roof rooms ----------
function city(context: Site['context'], phone: boolean, close: boolean) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d')!; g.fillStyle = '#f0ebe0'; g.fillRect(0, 0, 512, 512); let sd = 5; const rnd = () => ((sd = (sd * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128, y = j * 128; g.fillStyle = 'rgba(120,100,80,0.35)'; g.fillRect(x, y + 120, 128, 3); g.fillStyle = '#d9d1c0'; g.fillRect(x + 26, y + 26, 76, 8); g.fillStyle = rnd() < 0.14 ? '#e7bd78' : rnd() < 0.5 ? '#4c5358' : '#5d6265'; g.fillRect(x + 32, y + 34, 64, 56); g.fillStyle = '#cfc7b7'; g.fillRect(x + 62, y + 34, 4, 56); g.fillRect(x + 28, y + 90, 72, 5); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const wallMat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), roofMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const tints = [[0.9, 0.84, 0.74], [0.86, 0.8, 0.72], [0.93, 0.9, 0.84], [0.84, 0.74, 0.63], [0.8, 0.66, 0.56], [0.82, 0.8, 0.77]], out = new THREE.Group(), cells = new Map<string, Site['context']>();
  const S = close ? 800 : 2400; for (const b of context) { const k = `${Math.floor(b[1][0] / S)},${Math.floor(b[1][1] / S)}`; cells.set(k, [...(cells.get(k) ?? []), b]); }
  for (const list of cells.values()) {
    const W = { p: [] as number[], u: [] as number[], c: [] as number[] }, R = { p: [] as number[], c: [] as number[] };
    const quad = (a: number[], b: number[], c: number[], d: number[], col: number[], u0: number, u1: number, v1: number) => { W.p.push(...a, ...b, ...c, ...a, ...c, ...d); W.u.push(u0, 0, u1, 0, u1, v1, u0, 0, u1, v1, u0, v1); for (let i = 0; i < 6; i++) W.c.push(...col); };
    const roof = (a: Pt, b: Pt, c: Pt, y: number, col: number[]) => { const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (const q of cr < 0 ? [a, b, c] : [a, c, b]) { R.p.push(q[0], y, q[1]); R.c.push(...col); } };
    for (const [h, o, ...holes] of list) {
      const ring = pairs(o), gy = groundY(ring[0][0], ring[0][1]), col = tints[Math.floor(rnd() * tints.length)].map((v) => v * 0.74), area = Math.abs(ringArea(ring)), top = gy + h, par = h > 5 ? 0.9 : 0.4, floors = Math.max(1, Math.round(h / 3.4));
      for (const r of [ring, ...holes.map(pairs)]) { let run = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4)) / 4; quad([a[0], gy - 1, a[1]], [b[0], gy - 1, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], col, 0, n, floors / 4); quad([a[0], top, a[1]], [b[0], top, b[1]], [b[0], top + par, b[1]], [a[0], top + par, a[1]], col.map((v) => v * 1.04), 0.01, 0.02, 0.01); run += L; } void run; }
      const v = ring.map((p) => new THREE.Vector2(p[0], p[1])), hv = holes.map((q) => pairs(q).map((p) => new THREE.Vector2(p[0], p[1]))), all = [...ring, ...holes.flatMap(pairs)], rc = [0.45, 0.42, 0.37].map((k) => k * (0.9 + rnd() * 0.3));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, hv)) roof(all[a], all[b], all[c], top, rc);
      if (area > 180 && !phone) for (let k = 0, n = Math.min(4, 1 + Math.floor(area / 700)); k < n; k++) { const q = ring[Math.floor(rnd() * ring.length)], cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length, x = q[0] + (cx - q[0]) * 0.45, z = q[1] + (cz - q[1]) * 0.45, w = 2 + rnd() * 1.6; if (!inside(x, z, ring)) continue; const e: Pt[] = [[x - w, z - w], [x + w, z - w], [x + w, z + w], [x - w, z + w]]; for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; quad([a[0], top, a[1]], [b[0], top, b[1]], [b[0], top + 2.6, b[1]], [a[0], top + 2.6, a[1]], col, 0.01, 0.02, 0.01); } roof(e[0], e[1], e[2], top + 2.6, rc); roof(e[0], e[2], e[3], top + 2.6, rc); }
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(W.p, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(W.u, 2)); wg.setAttribute('color', new THREE.Float32BufferAttribute(W.c, 3)); wg.computeVertexNormals();
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(R.p, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(R.c, 3)); rg.computeVertexNormals();
    for (const m of [new THREE.Mesh(wg, wallMat), new THREE.Mesh(rg, roofMat)]) { m.castShadow = m.receiveShadow = close; out.add(m); }
  }
  return out;
}

// ---------- Trees: one trunk and an irregular crown, in three levels of detail that share the same positions ----------
function treeGeometry(level: 0 | 1 | 2) {
  const p: number[] = [], n: number[] = [], c: number[] = [], uv: number[] = []; let sd = 17; const rnd = () => ((sd = (sd * 48271) % 2147483647) / 2147483647);
  const blobs = level === 0 ? [[0, 7.4, 0, 3.7], [2.3, 6.4, 1, 2.7], [-2.1, 6.3, 1.4, 2.8], [0.5, 6.1, -2.4, 2.7], [-0.6, 9.2, -0.5, 2.3]] : level === 1 ? [[0, 7.2, 0, 3.9], [1.7, 6.5, 1.5, 2.8]] : [[0, 7.1, 0, 4.2]];
  if (level === 0) {
    // Close up, the crown is a cloud of leaf clusters lit as one rounded volume.
    for (let i = 0; i < 74; i++) {
      const [bx, by, bz, r] = blobs[i % blobs.length], u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, k = Math.sqrt(1 - u * u), d = r * (0.62 + rnd() * 0.36), c0 = new THREE.Vector3(bx + Math.cos(a) * k * d, by + u * d * 0.8, bz + Math.sin(a) * k * d);
      const e = new THREE.Euler(rnd() * 1.5 - 0.75, rnd() * 6.28, rnd() * 1.2 - 0.6), R = new THREE.Vector3(1, 0, 0).applyEuler(e), U = new THREE.Vector3(0, 1, 0).applyEuler(e), h = 1.55 + rnd() * 0.75, s = 0.5 + 0.5 * Math.max(0, Math.min(1, (c0.y - 3.4) / 6));
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const q = c0.clone().addScaledVector(R, x * h).addScaledVector(U, y * h); p.push(q.x, q.y, q.z); const m = new THREE.Vector3(q.x, (q.y - 5.4) * 1.1, q.z).normalize(); n.push(m.x, m.y, m.z); c.push(s, s, s); uv.push((x + 1) / 2, (y + 1) / 2); }
    }
  } else for (const [x, y, z, r] of blobs) {
    const g = new THREE.IcosahedronGeometry(1, level === 2 ? 0 : 1), a = g.attributes.position, seen = new Map<string, number>();
    for (let i = 0; i < a.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(a, i), key = v.toArray().map((q) => q.toFixed(2)).join(); if (!seen.has(key)) seen.set(key, 0.8 + rnd() * 0.42); const k = seen.get(key)! * r;
      p.push(x + v.x * k, y + v.y * k * 0.78, z + v.z * k); const m = new THREE.Vector3(x + v.x * r, (y - 6) * 0.8 + v.y * r, z + v.z * r).normalize().lerp(v, 0.55).normalize(); n.push(m.x, m.y, m.z);
      const s = 0.52 + 0.48 * Math.max(0, Math.min(1, (y + v.y * k - 3.4) / 6)); c.push(0.92 * s, s, 0.86 * s);
    }
  }
  if (level < 2) { const seg = level === 0 ? 6 : 4; for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2, P = (t: number, r: number, y: number) => [Math.cos(t) * r, y, Math.sin(t) * r]; for (const q of [P(a, 0.42, 0), P(b, 0.28, 5), P(b, 0.42, 0), P(a, 0.42, 0), P(a, 0.28, 5), P(b, 0.28, 5)]) { p.push(...q); const l = Math.hypot(q[0], q[2]); n.push(q[0] / l, 0, q[2] / l); c.push(0.95, 0.62, 0.5); uv.push(0.5, 0.5); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (level === 0) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
function leafTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!; let sd = 9; const rnd = () => ((sd = (sd * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 50, v = 150 + rnd() * 105; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 9 + rnd() * 4, 4 + rnd() * 2, rnd() * 3.14, 0, 7); g.fill(); }
  g.fillStyle = '#ddd'; g.fillRect(60, 60, 8, 8); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export interface Trees { group: THREE.Group; lod: (eye: THREE.Vector3) => boolean; hide: (test: (x: number, z: number) => boolean) => void; count: number }
function plantTrees(site: Site, around: City, phone: boolean): Trees {
  const geos = [treeGeometry(0), treeGeometry(1), treeGeometry(2)], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0xcfd2bd }), leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, color: new THREE.Color(1.25, 1.22, 1.1) }), group = new THREE.Group(), S = 400, cells = new Map<string, number[]>(), t = site.trees;
  for (let i = 0; i < t.length; i += 4) { const avenue = Math.abs(t[i + 1]) < 110; if (phone && !avenue && (i / 4) % 5 > 2) continue; const k = `${Math.floor(t[i] / S)},${Math.floor(t[i + 1] / S)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(i); }
  const chunks: { x: number; z: number; at: number; meshes: THREE.InstancedMesh[]; idx: number[] }[] = []; let sd = 3; const rnd = () => ((sd = (sd * 48271) % 2147483647) / 2147483647);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  for (const idx of cells.values()) {
    const base = new THREE.InstancedMesh(geos[2], mat, idx.length); let sx = 0, sz = 0;
    idx.forEach((i, k) => {
      const x = t[i], z = t[i + 1], s = t[i + 2] / 10, tall = t[i + 3] === 1; sx += x; sz += z; q.setFromAxisAngle(Y, rnd() * 6.28);
      m.compose(pos.set(x, groundY(x, z) - 0.1, z), q, scl.set(s * (tall ? 0.82 : 1.05), s * (tall ? 1.32 : 1) * (0.9 + rnd() * 0.25), s * (tall ? 0.82 : 1.05))); base.setMatrixAt(k, m);
      col.setHSL(0.215 + rnd() * 0.08, 0.3 + rnd() * 0.18, 0.15 + rnd() * 0.1); base.setColorAt(k, col);
    });
    const meshes = geos.map((g, l) => { const o = l === 2 ? base : new THREE.InstancedMesh(g, l ? mat : leaf, 1); if (l < 2) { o.instanceMatrix = base.instanceMatrix; o.instanceColor = base.instanceColor; o.count = idx.length; } o.castShadow = true; o.receiveShadow = l > 0; o.visible = l === 2; group.add(o); return o; });
    base.computeBoundingSphere(); for (const o of meshes) o.boundingSphere = base.boundingSphere!.clone();
    chunks.push({ x: sx / idx.length, z: sz / idx.length, at: 2, meshes, idx });
  }
  // The wider city: one light crown per tree, a little larger with distance so the cover reads the same from the axis.
  {
    const a = around.trees, step = phone ? 6 : 2, [X0, Z0, X1, Z1] = site.bounds, far = new THREE.InstancedMesh(geos[2], mat, Math.ceil(a.length / step)); let k = 0;
    for (let i = 0; i < a.length; i += step) { const x = a[i], z = a[i + 1], out = Math.max(X0 - x, x - X1, Z0 - z, z - Z1, 0), s = (0.95 + rnd() * 0.5 + out / 3200) * (phone ? 1.35 : 1); m.compose(pos.set(x, groundY(x, z) - 0.5, z), q.setFromAxisAngle(Y, rnd() * 6), scl.set(s * 1.25, s, s * 1.25)); far.setMatrixAt(k, m); col.setHSL(0.215 + rnd() * 0.08, 0.3 + rnd() * 0.1, 0.15 + rnd() * 0.09); far.setColorAt(k++, col); }
    far.count = k; far.computeBoundingSphere(); group.add(far);
  }
  const near = phone ? 330 : 620, mid = phone ? 900 : 1900;
  return {
    group, count: [...cells.values()].reduce((a, b) => a + b.length, 0),
    lod(eye) { let changed = false; for (const c of chunks) { const d = Math.hypot(eye.x - c.x, eye.y, eye.z - c.z), l = d < near ? 0 : d < mid ? 1 : 2; if (l !== c.at) { c.meshes[c.at].visible = false; c.meshes[l].visible = true; c.at = l; changed = true; } } return changed; },
    hide(test) { const keep = new THREE.Matrix4(); for (const c of chunks) { let touched = false; c.idx.forEach((i, k) => { const x = t[i], z = t[i + 1]; if (!test(x, z)) return; c.meshes[2].getMatrixAt(k, keep); keep.scale(scl.set(0, 0, 0)); c.meshes[2].setMatrixAt(k, keep); touched = true; }); if (touched) c.meshes[2].instanceMatrix.needsUpdate = true; } },
  };
}

// ---------- Kartavya Path furniture: lamps, fountains, bridge parapets, red granite bollards ----------
function furniture(site: Site, mats: Mats) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), b = new Builder();
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number][], shadow = true) => { const o = new THREE.InstancedMesh(geo, mat, at.length); at.forEach(([x, y, z], i) => o.setMatrixAt(i, m.makeTranslation(x, y + groundY(x, z), z))); o.castShadow = shadow; o.computeBoundingSphere(); g.add(o); };
  const lamps: [number, number, number][] = [], low: [number, number, number][] = [], crossing = [-232, 392, 1000, 1282];
  const clear = (x: number) => crossing.every((c) => Math.abs(x - c) > 12);
  for (let x = -1040; x < 1400; x += 34) if (clear(x)) for (const z of [-15.5, 15.5]) lamps.push([x, 0, z]);
  for (let x = -350; x < 1280; x += 26) if (clear(x)) for (const z of [-71, 71]) lamps.push([x, 0, z]);
  for (let x = -340; x < 1275; x += 4.5) if (clear(x)) for (const z of [-19.2, 19.2]) low.push([x, 0, z]);
  put(new THREE.CylinderGeometry(0.1, 0.19, 6.4, 7).translate(0, 3.2, 0), mats.get('dark'), lamps); put(new THREE.CylinderGeometry(0.42, 0.26, 0.95, 8).translate(0, 6.9, 0), mats.get('lamp'), lamps, false); put(new THREE.ConeGeometry(0.5, 0.5, 8).translate(0, 7.6, 0), mats.get('dark'), lamps, false);
  put(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8).translate(0, 0.45, 0), mats.get('red'), low, false);
  // Fountains down the middle of each canal.
  const jets: [number, number, number][] = [];
  for (const r of site.water) { const p = pairs(r), xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z = (Math.min(...zs) + Math.max(...zs)) / 2; if (x1 - x0 < 60 || Math.abs(z) > 140) continue; for (let x = x0 + 24; x < x1 - 15; x += 58) if (inside(x, z, p)) jets.push([x, 0, z]); }
  put(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 14).translate(0, 0.25, 0), mats.get('granite'), jets); put(new THREE.ConeGeometry(0.8, 5, 9, 1, true).translate(0, 2.9, 0), new THREE.MeshStandardMaterial({ color: 0xe9f2f2, transparent: true, opacity: 0.55, roughness: 0.3 }), jets, false);
  // Footbridges where the granite walks cross the canals.
  const canals = site.water.map(pairs).filter((p) => Math.abs(p[0][1]) < 140 && Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])) > 100), done: Pt[] = [];
  for (const [, a] of site.walks) { const p = pairs(a); for (let i = 1; i < p.length; i++) { const [x0, z0] = p[i - 1], [x1, z1] = p[i]; if (Math.abs(x1 - x0) > 6) continue; for (const c of canals) { const zs = c.map((q) => q[1]), zc = (Math.min(...zs) + Math.max(...zs)) / 2, x = (x0 + x1) / 2; if ((z0 - zc) * (z1 - zc) >= 0 || !inside(x, zc, c) || done.some((d) => Math.hypot(d[0] - x, d[1] - zc) < 12)) continue; done.push([x, zc]); const w = Math.max(...zs) - Math.min(...zs) + 5; b.box('granite', x, -0.2, zc, 5.6, 1, w); for (const s of [-1, 1]) { b.box('red', x + s * 2.7, 0.8, zc, 0.45, 1, w); for (const e of [-1, 1]) b.box('red', x + s * 2.7, 0, zc + (e * w) / 2, 1, 2.5, 1); } } } }
  // Vijay Chowk fountains.
  for (const s of [-1, 1]) for (const k of [60, 150]) { b.lathe('red', -540, 0, s * k, [[9, 0], [9, 0.9], [8.2, 0.9], [8.2, 0.5]], 32); b.cap('water', circle(-540, s * k, 8.2, 24), 0.55); b.cyl('red', -540, 0.4, s * k, 1.4, 1, 1.4, 12, true); b.cyl('marble', -540, 1.8, s * k, 0.5, 0.05, 5, 8); }
  g.add(b.group(mats)); return g;
}
