// Materials and a small geometry kit for the Central Vista. Units are metres; every texture is drawn in code.
import * as THREE from 'three';

export type MatKey = 'buff' | 'red' | 'cream' | 'marble' | 'jali' | 'glass' | 'paneGlass' | 'atrium' | 'copper' | 'metal' | 'bronze' | 'roof' | 'granite' | 'dark' | 'lawn' | 'water' | 'lamp' | 'solar' | 'turf' | 'hedge';
export type Pt = [number, number];

// ---------- Textures ----------
let seed = 11;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const shade = (v: number) => `rgb(${v},${v},${v})`;
function speckle(g: CanvasRenderingContext2D, s: number, n: number, lo: number, hi: number, r = 1.6, a = 0.25) {
  for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = shade(lo + rnd() * (hi - lo)); g.beginPath(); g.arc(rnd() * s, rnd() * s, r * (0.4 + rnd()), 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
// Ashlar: courses of cut stone with slightly different blocks and thin joints. Drawn in greys, tinted by the material.
const ashlar = (rows: number, cols: number, vary: number) => canvasTex(512, (g, s) => {
  const h = s / rows;
  for (let r = 0; r < rows; r++) {
    const w = s / cols, off = r % 2 ? w / 2 : 0;
    for (let c = -1; c <= cols; c++) {
      g.fillStyle = shade(232 - rnd() * vary); g.fillRect(c * w + off, r * h, w, h);
    }
    g.fillStyle = 'rgba(70,55,40,0.42)'; g.fillRect(0, r * h, s, 1.6);
    for (let c = 0; c <= cols; c++) g.fillRect(c * w + off, r * h, 1.4, h);
  }
  speckle(g, s, 900, 150, 255, 2.4, 0.16);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.05; g.fillStyle = '#5a4632'; g.fillRect(rnd() * s, 0, 3 + rnd() * 16, s); }
  g.globalAlpha = 1;
});
const glassTex = (lit: number) => canvasTex(512, (g, s) => {
  // 8 x 8 panes, each 1.5 m wide and one window tall, with a few rooms lit.
  const n = 8, w = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = rnd(); g.fillStyle = v < lit ? `rgb(${205 + rnd() * 40},${160 + rnd() * 30},${95 + rnd() * 25})` : shade(74 + rnd() * 60);
    g.fillRect(i * w, j * w, w, w);
    if (v >= lit && rnd() < 0.4) { g.fillStyle = 'rgba(235,225,205,0.35)'; g.fillRect(i * w, j * w, w, w * (0.2 + rnd() * 0.5)); }
  }
  g.fillStyle = 'rgba(28,24,20,0.95)';
  for (let i = 0; i <= n; i++) { g.fillRect(i * w - 2, 0, 4, s); g.fillRect(0, i * w - 2, s, 4); }
});
const noiseTex = (base: number, spread: number, n: number, r: number) => canvasTex(512, (g, s) => { g.fillStyle = shade(base); g.fillRect(0, 0, s, s); speckle(g, s, n, base - spread, base + spread, r, 0.5); });
const slabs = (n: number, vary: number) => canvasTex(512, (g, s) => {
  const w = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shade(228 - rnd() * vary); g.fillRect(i * w, j * w, w, w); }
  g.fillStyle = 'rgba(60,50,45,0.35)'; for (let i = 0; i < n; i++) { g.fillRect(i * w, 0, 1.6, s); g.fillRect(0, i * w, s, 1.6); }
  speckle(g, s, 700, 130, 255, 2, 0.14);
});
const jaliTex = () => canvasTex(512, (g, s) => {
  g.fillStyle = '#f1ead9'; g.fillRect(0, 0, s, s);
  const n = 8, w = s / n; g.fillStyle = '#4a3c2e';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + 0.5) * w, y = (j + 0.5) * w; g.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; g.lineTo(x + Math.cos(a) * w * 0.34, y + Math.sin(a) * w * 0.34); }
    g.fill(); g.beginPath(); g.arc(i * w, j * w, w * 0.14, 0, 7); g.fill();
  }
});
const frameTex = () => canvasTex(256, (g, s) => {
  g.fillStyle = '#6f858c'; g.fillRect(0, 0, s, s);
  const n = 4, w = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = `rgba(${150 + rnd() * 60},${175 + rnd() * 45},${180 + rnd() * 45},0.7)`; g.fillRect(i * w, j * w, w, w); }
  g.fillStyle = '#e8e2d4'; for (let i = 0; i < n; i++) { g.fillRect(i * w - 5, 0, 10, s); g.fillRect(0, i * w - 5, s, 10); }
});
const solarTex = () => canvasTex(256, (g, s) => {
  g.fillStyle = '#1e2a3d'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(190,205,220,0.35)';
  for (let i = 0; i < 8; i++) { g.fillRect((i * s) / 8, 0, 2, s); g.fillRect(0, (i * s) / 8, s, 2); }
});

export const SIZES: Partial<Record<MatKey, number>> = { buff: 7.2, red: 6, cream: 9, marble: 5, jali: 4.8, glass: 12, paneGlass: 12, atrium: 12, copper: 12, metal: 8, bronze: 4, roof: 16, granite: 6, lawn: 40, water: 30, solar: 8, turf: 24, hedge: 4 };
export interface Mats { get(k: MatKey): THREE.MeshStandardMaterial; ground: Record<string, THREE.MeshStandardMaterial>; water: THREE.MeshStandardMaterial }

export function makeMaterials(): Mats {
  const stone = ashlar(12, 6, 30), stone2 = ashlar(10, 5, 44), plain = noiseTex(226, 24, 1500, 3), noise = noiseTex(200, 55, 5200, 2.2), paving = slabs(6, 34);
  const leaf = noiseTex(170, 80, 7000, 2.6);
  const m = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ metalness: 0, ...o });
  const all: Record<MatKey, THREE.MeshStandardMaterial> = {
    buff: m({ color: 0xdcb98a, map: stone, bumpMap: stone, bumpScale: 1.1, roughness: 0.86 }),
    red: m({ color: 0xa95f45, map: stone2, bumpMap: stone2, bumpScale: 1.3, roughness: 0.84 }),
    cream: m({ color: 0xe3d2b2, map: plain, roughness: 0.92 }),
    marble: m({ color: 0xefe6d4, map: plain, roughness: 0.45 }),
    jali: m({ color: 0xfff6e6, map: jaliTex(), roughness: 0.75 }),
    glass: m({ color: 0xa9b8c0, map: glassTex(0.12), roughness: 0.14, metalness: 0.3, envMapIntensity: 1.7 }),
    paneGlass: m({ color: 0xaec3c8, map: glassTex(0.06), roughness: 0.08, metalness: 0.45, envMapIntensity: 2.2 }),
    atrium: m({ color: 0xb9ced0, map: frameTex(), roughness: 0.2, metalness: 0.35, envMapIntensity: 1.3 }),
    copper: m({ color: 0x80766a, map: plain, roughness: 0.55, metalness: 0.25 }),
    metal: m({ color: 0xb8b4aa, map: plain, roughness: 0.38, metalness: 0.7 }),
    bronze: m({ color: 0x8a6a3a, roughness: 0.42, metalness: 0.75 }),
    roof: m({ color: 0xbfb29a, map: paving, roughness: 0.95 }),
    granite: m({ color: 0xb98d78, map: paving, roughness: 0.62 }),
    dark: m({ color: 0x2c2a28, roughness: 0.6, metalness: 0.2 }),
    lawn: m({ color: 0x6f8a47, map: noise, roughness: 1 }),
    turf: m({ color: 0x2f5f9a, map: plain, roughness: 0.9 }),
    water: m({ color: 0x35565a, roughness: 0.12, metalness: 0.3, envMapIntensity: 1.5 }),
    lamp: m({ color: 0xffe2ad, emissive: 0xffc877, emissiveIntensity: 2.2, roughness: 0.6 }),
    solar: m({ color: 0xffffff, map: solarTex(), roughness: 0.25, metalness: 0.4 }),
    hedge: m({ color: 0x4f6b38, map: leaf, bumpMap: leaf, bumpScale: 4, roughness: 1 }),
  };
  for (const [k, v] of Object.entries(all)) v.name = k;
  const g = (color: number, map: THREE.Texture, rough = 1, tile = 1) => { const t = map.clone(); t.repeat.set(tile, tile); t.needsUpdate = true; return m({ color, map: t, roughness: rough }); };
  // Ground layers share one surface, so each is drawn in order with a small depth bias instead of being stacked in height.
  const ground: Record<string, THREE.MeshStandardMaterial> = {
    earth: g(0x6c7a44, noise, 1, 1 / 46), park: g(0x728c49, noise, 1, 1 / 38), wood: g(0x4b6431, noise, 1, 1 / 30), lawn: g(0x84a352, noise, 1, 1 / 34),
    paved: g(0xb5a58e, paving, 0.9, 1 / 12), walk: g(0xbd8f78, paving, 0.8, 1 / 7), gravel: g(0xb98a62, noise, 1, 1 / 18),
    minor: g(0x6e6a65, noise, 1, 1 / 14), road: g(0x55534f, noise, 0.95, 1 / 16), line: m({ color: 0xe9e2d2, roughness: 0.9 }), kerb: g(0xd3c3a6, plain, 0.9, 1 / 8),
  };
  const ripple = canvasTex(256, (c, s) => { c.fillStyle = '#808080'; c.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { c.globalAlpha = 0.12; c.fillStyle = shade(rnd() * 255); c.beginPath(); c.ellipse(rnd() * s, rnd() * s, 6 + rnd() * 22, 1 + rnd() * 3, 0, 0, 7); c.fill(); } c.globalAlpha = 1; }, false);
  ripple.repeat.set(1 / 9, 1 / 9);
  const water = m({ color: 0x2f4f4c, bumpMap: ripple, bumpScale: 1.2, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.7 });
  return { get: (k) => all[k], ground, water };
}

// ---------- Polygons ----------
// Rings run with a positive shoelace area in (x, z), so the outward normal of an edge (dx, dz) is (dz, -dx).
export const pairs = (a: number[]): Pt[] => { const r: Pt[] = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
export const ringArea = (p: Pt[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
export const rect = (x: number, z: number, w: number, d: number): Pt[] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
export const circle = (x: number, z: number, r: number, n = 32, a0 = 0): Pt[] => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r] as Pt; });
export function roundRect(x: number, z: number, w: number, d: number, r: number, n = 5): Pt[] {
  const out: Pt[] = [];
  for (const [sx, sz, a0] of [[1, -1, -Math.PI / 2], [1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI]] as const)
    for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (Math.PI / 2); out.push([x + sx * (w / 2 - r) + Math.cos(a) * r, z + sz * (d / 2 - r) + Math.sin(a) * r]); }
  return out;
}
// Push a ring outward (positive) or inward by a distance, with mitred corners.
export function offset(p: Pt[], by: number): Pt[] {
  const n = p.length;
  return p.map((b, i) => {
    const a = p[(i - 1 + n) % n], c = p[(i + 1) % n];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1], n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2];
    const mx = n1[0] + n2[0], mz = n1[1] + n2[1], k = Math.min(2.2, 2 / Math.max(0.4, mx * mx + mz * mz));
    return [b[0] + mx * k * by, b[1] + mz * k * by] as Pt;
  });
}

// ---------- Builder: collects triangles per material in world space, with box-mapped texture coordinates in metres ----------
type Buf = { p: number[]; n: number[]; u: number[] };
export interface Facade {
  y: number; floors: number; floor: number; bay: number; win: number; winH: number; sill?: number; depth?: number;
  wall: MatKey; glass?: MatKey; end?: number; pier?: MatKey; minEdge?: number;
}
export class Builder {
  bufs = new Map<MatKey, Buf>();
  ox = 0; oy = 0; oz = 0; c = 1; s = 0;
  at(x: number, y: number, z: number, ry = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(ry); this.s = Math.sin(ry); return this; }
  private w(x: number, y: number, z: number): [number, number, number] { return [this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c]; }
  // One triangle, wound to face the given local direction.
  tri(m: MatKey, a: number[], b: number[], c: number[], face: number[], na?: number[], nb?: number[], nc?: number[]) {
    let buf = this.bufs.get(m); if (!buf) this.bufs.set(m, (buf = { p: [], n: [], u: [] }));
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    if (nx * face[0] + ny * face[1] + nz * face[2] < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; nx = -nx; ny = -ny; nz = -nz; }
    nx /= l; ny /= l; nz /= l;
    const size = SIZES[m] ?? 8;
    for (const [v, vn] of [[a, na], [b, nb], [c, nc]] as const) {
      const q = this.w(v[0], v[1], v[2]), k = vn ?? [nx, ny, nz];
      buf.p.push(q[0], q[1], q[2]); buf.n.push(k[0] * this.c + k[2] * this.s, k[1], -k[0] * this.s + k[2] * this.c);
      if (Math.abs(ny) > 0.7) buf.u.push(v[0] / size, -v[2] / size);
      else { const h = Math.hypot(nx, nz) || 1; buf.u.push((v[0] * nz - v[2] * nx) / h / size, v[1] / size); }
    }
  }
  quad(m: MatKey, a: number[], b: number[], c: number[], d: number[], face: number[]) { this.tri(m, a, b, c, face); this.tri(m, a, c, d, face); }
  // A box standing on y, centred on x and z. ry turns it about its own centre.
  box(m: MatKey, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0) {
    const c = Math.cos(ry), s = Math.sin(ry), f = (u: number, v: number, t: number) => [x + u * c + t * s, y + v, z - u * s + t * c];
    const a = w / 2, b = d / 2, n = (u: number, t: number) => [u * c + t * s, 0, -u * s + t * c];
    this.quad(m, f(-a, 0, b), f(a, 0, b), f(a, h, b), f(-a, h, b), n(0, 1)); this.quad(m, f(-a, 0, -b), f(a, 0, -b), f(a, h, -b), f(-a, h, -b), n(0, -1));
    this.quad(m, f(a, 0, -b), f(a, 0, b), f(a, h, b), f(a, h, -b), n(1, 0)); this.quad(m, f(-a, 0, -b), f(-a, 0, b), f(-a, h, b), f(-a, h, -b), n(-1, 0));
    this.quad(m, f(-a, h, -b), f(a, h, -b), f(a, h, b), f(-a, h, b), [0, 1, 0]);
    if (y > 2.5) this.quad(m, f(-a, 0, -b), f(a, 0, -b), f(a, 0, b), f(-a, 0, b), [0, -1, 0]);
  }
  walls(m: MatKey, ring: Pt[], y0: number, y1: number, inward = false) {
    const k = inward ? -1 : 1;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; this.quad(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [(b[1] - a[1]) * k, 0, -(b[0] - a[0]) * k]); }
  }
  cap(m: MatKey, ring: Pt[], y: number, holes: Pt[][] = [], down = false) {
    const v = (p: Pt) => new THREE.Vector2(p[0], p[1]);
    const tris = THREE.ShapeUtils.triangulateShape(ring.map(v), holes.map((h) => h.map(v))), all = [...ring, ...holes.flat()];
    for (const [a, b, c] of tris) this.tri(m, [all[a][0], y, all[a][1]], [all[b][0], y, all[b][1]], [all[c][0], y, all[c][1]], [0, down ? -1 : 1, 0]);
  }
  prism(m: MatKey, ring: Pt[], y0: number, y1: number, holes: Pt[][] = [], top: MatKey | null = m, under = false) {
    this.walls(m, ring, y0, y1); for (const h of holes) this.walls(m, h, y0, y1, true);
    if (top) this.cap(top, ring, y1, holes); if (under) this.cap(m, ring, y0, holes, true);
  }
  // A band that follows a ring: cornice, chhajja or parapet.
  band(m: MatKey, ring: Pt[], y0: number, y1: number, out: number, back = 0.6) {
    const o = offset(ring, out), i = offset(ring, -back);
    this.walls(m, o, y0, y1); this.walls(m, i, y0, y1, true);
    for (let k = 0; k < ring.length; k++) { const n = (k + 1) % ring.length; this.quad(m, [o[k][0], y1, o[k][1]], [o[n][0], y1, o[n][1]], [i[n][0], y1, i[n][1]], [i[k][0], y1, i[k][1]], [0, 1, 0]); if (out > 0.5) this.quad(m, [o[k][0], y0, o[k][1]], [o[n][0], y0, o[n][1]], [i[n][0], y0, i[n][1]], [i[k][0], y0, i[k][1]], [0, -1, 0]); }
  }
  // Surface of revolution from a profile of [radius, height] points.
  lathe(m: MatKey, x: number, y: number, z: number, prof: Pt[], seg = 24, arc = Math.PI * 2, a0 = 0) {
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], dl = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / dl, ny = -(r1 - r0) / dl;
      for (let i = 0; i < seg; i++) {
        const a = a0 + (i / seg) * arc, b = a0 + ((i + 1) / seg) * arc, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const A = [x + r0 * ca, y + h0, z + r0 * sa], B = [x + r0 * cb, y + h0, z + r0 * sb], C = [x + r1 * cb, y + h1, z + r1 * sb], D = [x + r1 * ca, y + h1, z + r1 * sa];
        const na = [nr * ca, ny, nr * sa], nb = [nr * cb, ny, nr * sb], f = [nr * (ca + cb), ny * 2, nr * (sa + sb)];
        if (r0 > 0.001) this.tri(m, A, B, C, f, na, nb, nb); if (r1 > 0.001) this.tri(m, A, C, D, f, na, nb, na);
      }
    }
  }
  cyl(m: MatKey, x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 10, top = false) { this.lathe(m, x, y, z, top ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [r1, h]], seg); }
  dome(m: MatKey, x: number, y: number, z: number, r: number, h = r, seg = 28, rows = 8) { this.lathe(m, x, y, z, Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows) * (Math.PI / 2); return [r * Math.cos(a), h * Math.sin(a)] as Pt; }), seg); }

  // A wall of recessed windows along every edge of a ring: glass set back behind stone piers and spandrels.
  facade(ring: Pt[], f: Facade) {
    const depth = f.depth ?? 0.55, sill = f.sill ?? 0.9, top = f.y + f.floors * f.floor, wall = f.wall, pier = f.pier ?? wall, n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz, nz = -ux;
      const P = (t: number, y: number, back: number) => [a[0] + ux * t - nx * back, y, a[1] + uz * t - nz * back];
      const face = [nx, 0, nz];
      let end = Math.min(f.end ?? 1.4, L / 3), bays = Math.floor((L - end * 2) / f.bay + 0.3);
      // Short faces on a curve still take one window each.
      if (bays < 1 && L > 2.4) { bays = 1; end = Math.max(0, Math.min(end, (L - f.win - 0.8) / 2)); }
      if (bays < 1 || L < (f.minEdge ?? 2.4)) { this.quad(wall, P(0, f.y, 0), P(L, f.y, 0), P(L, top, 0), P(0, top, 0), face); continue; }
      const bw = (L - end * 2) / bays, ww = Math.min(f.win, bw - 0.4), pw = (bw - ww) / 2;
      // Glass behind.
      this.quad(f.glass ?? 'glass', P(end, f.y, depth), P(L - end, f.y, depth), P(L - end, top, depth), P(end, top, depth), face);
      // Solid ends and piers, each with its two returns into the recess.
      const upright = (t0: number, t1: number, m: MatKey) => {
        this.quad(m, P(t0, f.y, 0), P(t1, f.y, 0), P(t1, top, 0), P(t0, top, 0), face);
        if (t0 > 0.01) this.quad(m, P(t0, f.y, 0), P(t0, f.y, depth), P(t0, top, depth), P(t0, top, 0), [-ux, 0, -uz]);
        if (t1 < L - 0.01) this.quad(m, P(t1, f.y, 0), P(t1, f.y, depth), P(t1, top, depth), P(t1, top, 0), [ux, 0, uz]);
      };
      upright(0, end + pw, wall); upright(L - end - pw, L, wall);
      for (let k = 1; k < bays; k++) upright(end + k * bw - pw, end + k * bw + pw, pier);
      // Spandrels: a sill ledge below and a soffit above each row, set a touch behind the piers.
      const t0 = end + pw, t1 = L - end - pw, d = 0.08;
      for (let k = 0; k <= f.floors; k++) {
        const y0 = k === 0 ? f.y : f.y + (k - 1) * f.floor + sill + f.winH, y1 = k === f.floors ? top : f.y + k * f.floor + sill;
        if (y1 - y0 < 0.05) continue;
        this.quad(wall, P(t0, y0, d), P(t1, y0, d), P(t1, y1, d), P(t0, y1, d), face);
        if (k < f.floors) this.quad(wall, P(t0, y1, d), P(t1, y1, d), P(t1, y1, depth), P(t0, y1, depth), [0, 1, 0]);
        if (k > 0) this.quad(wall, P(t0, y0, d), P(t1, y0, d), P(t1, y0, depth), P(t0, y0, depth), [0, -1, 0]);
      }
    }
  }
  // Free-standing columns along a line.
  columns(m: MatKey, a: Pt, b: Pt, n: number, y: number, h: number, r: number, seg = 8) {
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; this.cyl(m, x, y + 0.4, z, r, r * 0.9, h - 1, seg); this.box(m, x, y, z, r * 2.5, 0.4, r * 2.5); this.box(m, x, y + h - 0.6, z, r * 2.6, 0.6, r * 2.6); }
  }
  // Lutyens' chhatri: four or eight small columns, a chhajja and a dome.
  chhatri(m: MatKey, x: number, y: number, z: number, w: number, domeMat: MatKey = m, n = 4) {
    const h = w * 0.85; this.box(m, x, y, z, w * 1.05, 0.5, w * 1.05);
    if (n === 4) for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.box(m, x + i * w * 0.4, y + 0.5, z + k * w * 0.4, w * 0.13, h, w * 0.13);
    else for (const [i, k] of circle(0, 0, w * 0.44, n, Math.PI / n)) this.cyl(m, x + i, y + 0.5, z + k, w * 0.07, w * 0.06, h, 6);
    this.box(m, x, y + 0.5 + h, z, w * 1.45, 0.35, w * 1.45); this.box(m, x, y + 0.85 + h, z, w * 0.98, w * 0.14, w * 0.98);
    this.dome(domeMat, x, y + 0.85 + h + w * 0.14, z, w * 0.44, w * 0.42, 14, 5); this.cyl('bronze', x, y + 0.85 + h + w * 0.55, z, w * 0.03, 0.02, w * 0.3, 5);
  }
  // Plant, lift heads and solar rows scattered on a flat roof, kept inside the ring.
  plant(ring: Pt[], y: number, holes: Pt[][], n: number, solar = true) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const ok = (x: number, z: number, r: number) => [[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].every(([i, k]) => inside(x + i, z + k, ring) && !holes.some((h) => inside(x + i, z + k, h)));
    for (let i = 0, t = 0; i < n && t < n * 8; t++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), w = 2.5 + rnd() * 5; if (!ok(x, z, w / 2 + 2)) continue;
      const k = rnd(); i++;
      if (solar && k < 0.35) for (let r = 0; r < 3; r++) this.box('solar', x, y + 0.5, z + r * 2 - 2, w, 0.12, 1.3);
      else if (k < 0.7) this.box('metal', x, y, z, w * 0.7, 1.3 + rnd(), 1.8 + rnd()); else this.box('cream', x, y, z, w * 0.8, 2.6, w * 0.6);
    }
  }
  tris() { let t = 0; for (const b of this.bufs.values()) t += b.p.length / 9; return t; }
  group(mats: Mats) {
    const g = new THREE.Group();
    for (const [k, b] of this.bufs) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(b.n, (v) => Math.round(v * 127)), 3, true));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2));
      const mesh = new THREE.Mesh(geo, mats.get(k)); mesh.castShadow = k !== 'lamp'; mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
}
export const inside = (x: number, z: number, p: Pt[]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
