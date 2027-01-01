// One builder per landmark. Plans come from data/generated/vista-site.json; heights and detailing follow the records in
// data/curated/vista-buildings.json. Coordinates are the site's own metres: x east along Kartavya Path, z south.
import { Builder, circle, offset, pairs, rect, roundRect, type MatKey, type Pt } from './kit';

export interface Footprint { c: Pt; size: Pt; o: number[][]; i: number[][] }
type Ground = (x: number, z: number) => number;
type Model = (b: Builder, f: { o: Pt[][]; i: Pt[][]; c: Pt }, g: Ground) => void;

const rev = (p: Pt[]) => [...p].reverse();
const inHoles = (ring: Pt[], holes: Pt[][]) => holes.filter((h) => { const [x, z] = h[0]; let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; });

// ---------- Two families of wall ----------
interface Classic { base?: number; floors: number; floor?: number; bay?: number; win?: number; winH?: number; wall?: MatKey; baseMat?: MatKey; chhajja?: number; parapet?: number; holes?: Pt[][]; skirt?: number; plant?: number; courts?: boolean }
// Lutyens and Baker: red plinth, buff walls with punched windows, a thin deep chhajja and a parapet above it.
function classic(b: Builder, ring: Pt[], o: Classic) {
  const base = o.base ?? 4, fl = o.floor ?? 4.6, top = base + o.floors * fl, wall = o.wall ?? 'buff', red = o.baseMat ?? 'red', holes = o.holes ?? [], ch = o.chhajja ?? 1.9, par = o.parapet ?? 1.7;
  b.walls(red, offset(ring, 0.5), -(o.skirt ?? 4), 0.9);
  b.facade(offset(ring, 0.25), { y: 0.9, floors: 1, floor: base - 0.9, bay: o.bay ?? 4.4, win: 1, winH: Math.min(1.4, base - 2), sill: 0.9, wall: red, depth: 0.4 });
  b.band(red, ring, base - 0.35, base, 0.5, 0.2);
  b.facade(ring, { y: base, floors: o.floors, floor: fl, bay: o.bay ?? 4.4, win: o.win ?? 1.7, winH: o.winH ?? fl * 0.56, sill: fl * 0.2, wall, depth: 0.6 });
  b.band(wall, ring, top, top + 0.5, 0.25, 0.4); b.band(red, ring, top + 0.5, top + 0.8, ch, 0.5);
  b.band(wall, ring, top + 0.8, top + 0.8 + par, 0, 0.55); b.band(red, ring, top + 0.8 + par, top + 1.05 + par, 0.15, 0.65);
  b.cap('roof', ring, top + 0.9, holes);
  for (const h of holes) {
    if (o.courts === false) b.walls(wall, h, -1, top + 1.6, true);
    else { b.facade(rev(h), { y: 0, floors: o.floors + 1, floor: (top + 0.9) / (o.floors + 1), bay: 4.2, win: 1.9, winH: 2.6, wall, depth: 0.5, end: 1 }); b.band(wall, rev(h), top + 0.9, top + 1.9, 0, 0.4); }
  }
  if (o.plant) b.plant(offset(ring, -3), top + 0.9, holes, o.plant, false);
  return top + 0.9;
}
interface Modern { floors: number; floor?: number; bay?: number; win?: number; winH?: number; wall?: MatKey; base?: MatKey; shades?: MatKey; holes?: Pt[][]; plant?: number; skirt?: number; glass?: MatKey }
// Post-Independence and recent offices: a stone ground floor, regular bays and a continuous sunshade on every storey.
function modern(b: Builder, ring: Pt[], o: Modern) {
  const fl = o.floor ?? 3.5, wall = o.wall ?? 'cream', top = o.floors * fl + 0.6, holes = o.holes ?? [];
  b.walls(o.base ?? 'red', offset(ring, 0.3), -(o.skirt ?? 2), 0.6);
  b.facade(ring, { y: 0.6, floors: 1, floor: fl, bay: o.bay ?? 4, win: o.win ?? 2.6, winH: fl * 0.66, sill: 0.6, wall: o.base ?? 'red', glass: o.glass });
  b.facade(ring, { y: 0.6 + fl, floors: o.floors - 1, floor: fl, bay: o.bay ?? 4, win: o.win ?? 2.6, winH: o.winH ?? fl * 0.52, sill: fl * 0.25, wall, glass: o.glass });
  if (o.shades) for (let k = 1; k < o.floors; k++) b.band(o.shades, ring, 0.6 + k * fl + fl * 0.8, 0.6 + k * fl + fl * 0.86, 0.9, 0.1);
  b.band(wall, ring, top, top + 1.1, 0.2, 0.4); b.band(o.base ?? 'red', ring, top + 1.1, top + 1.35, 0.35, 0.5);
  b.cap('roof', ring, top + 0.1, holes);
  for (const h of holes) { b.facade(rev(h), { y: 0, floors: o.floors, floor: top / o.floors, bay: 4, win: 2.4, winH: 1.8, wall, depth: 0.4, end: 0.8 }); b.band(wall, rev(h), top, top + 1, 0, 0.35); }
  b.plant(offset(ring, -2.5), top + 0.1, holes, o.plant ?? 8);
  return top;
}
const steps = (b: Builder, m: MatKey, x: number, z: number, w: number, d: number, rise: number, n: number, dx: number, dz: number, y = 0) => {
  for (let k = 0; k < n; k++) { const t = (n - k) / n; b.box(m, x + (dx * d * t) / 2, y - 1, z + (dz * d * t) / 2, dx ? d * t : w, 1 + (rise * (k + 1)) / n, dz ? d * t : w); }
};
// A portico: columns on a plinth, an entablature and a chhajja, projecting along dz or dx from a wall.
function portico(b: Builder, x: number, z: number, w: number, d: number, y: number, h: number, n: number, dir: Pt, r = 0.8, m: MatKey = 'buff') {
  const along = dir[0] ? 1 : 0, cx = x + (dir[0] * d) / 2, cz = z + (dir[1] * d) / 2, W = along ? d : w, D = along ? w : d;
  b.box('red', cx, y - 6, cz, W + 1, 6, D + 1);
  const e = d - 1.4, a: Pt = along ? [x + dir[0] * e, z - w / 2 + 1.4] : [x - w / 2 + 1.4, z + dir[1] * e], c: Pt = along ? [x + dir[0] * e, z + w / 2 - 1.4] : [x + w / 2 - 1.4, z + dir[1] * e];
  b.columns(m, a, c, n, y, h, r, 10);
  b.box(m, cx, y + h, cz, W, 1.5, D); b.box('red', cx, y + h + 1.5, cz, W + 3, 0.3, D + 3); b.box(m, cx, y + h + 1.8, cz, W - 0.6, 1.2, D - 0.6);
}

// ---------- Kartavya Bhavan ----------
// Red sandstone for two storeys, buff above with a deep window grid, glass corners wrapped by three curved slabs,
// a thin overhanging red roof edge and a glazed space frame over the garden court.
function kartavya(b: Builder, cx: number, cz: number, w: number, d: number, g: Ground, o: { face: 1 | -1; top?: number; court?: Pt; atrium?: boolean; roundEast?: boolean; canopy?: number; ry?: number }) {
  const y0 = g(cx, cz), H = o.top ?? 31.2, red = 9, R = 8.4, rows = Math.round((H - red - 1.2) / 4.2), fl = (H - red - 1.2) / rows;
  b.at(cx, y0, cz, o.ry ?? 0);
  const court = o.court ?? [78, 48], hole = rect(0, 0, court[0], court[1]), full = roundRect(0, 0, w, d, R + 0.6, 6);
  b.prism('granite', roundRect(0, 0, w + 9, d + 9, R + 3, 5), -2, 0.45, [], 'granite');
  // Walls stop short of the corners; the corner is a recessed drum of glass.
  const a = w / 2, c = d / 2;
  const sides: [Pt, Pt][] = [[[-a + R, -c], [a - R, -c]], [[a, -c + R], [a, c - R]], [[a - R, c], [-a + R, c]], [[-a, c - R], [-a, -c + R]]];
  sides.forEach(([p, q], k) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, nx = uz, nz = -ux, deep = 7;
    const strip: Pt[] = [p, q, [q[0] - nx * deep, q[1] - nz * deep], [p[0] - nx * deep, p[1] - nz * deep]];
    // Base: pilasters with tall slit openings.
    b.facade(strip, { y: 0.45, floors: 1, floor: red - 0.45, bay: 3.1, win: 1.15, winH: 5.6, sill: 1.5, wall: 'red', depth: 0.9, end: 3, minEdge: 20 });
    b.band('red', strip, red - 0.5, red, 0.45, 0.2);
    // Above: solid buff end panels and the grid between them.
    const end = Math.min(9, L * 0.09);
    b.facade(strip, { y: red, floors: rows, floor: fl, bay: 4.35, win: 3.05, winH: fl * 0.72, sill: fl * 0.14, wall: 'buff', depth: 1.15, end, minEdge: 20 });
    b.band('buff', strip, H - 1.2, H, 0.02, 0.2);
    if (k === (o.face === 1 ? 2 : 0)) { // Jali frieze over the entrance side.
      const m = L * 0.19, mid = L / 2, P = (t: number, out: number) => [p[0] + ux * t + nx * out, p[1] + uz * t + nz * out];
      const [x0, z0] = P(mid - m, 0.35), [x1, z1] = P(mid + m, 0.35);
      b.quad('jali', [x0, red + 0.3, z0], [x1, red + 0.3, z1], [x1, red + 2.6, z1], [x0, red + 2.6, z0], [nx, 0, nz]);
    }
  });
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    const x = sx * (a - R), z = sz * (c - R);
    b.cyl('red', x, 0.45, z, R - 0.5, R - 0.5, 1.1, 24); b.cyl('paneGlass', x, 1.5, z, R - 1.6, R - 1.6, H - 1.5, 24);
    for (const y of [red - 0.7, red + (H - red) * 0.33, red + (H - red) * 0.67]) {
      b.lathe('buff', x, y, z, [[R - 1.7, 0], [R + 0.5, 0], [R + 0.5, 0.7], [R - 1.7, 0.7]], 24);
      b.lathe('dark', x, y + 0.7, z, [[R + 0.25, 0], [R + 0.25, 0.9]], 24); b.lathe('dark', x, y + 0.7, z, [[R + 0.15, 0.9], [R + 0.15, 0]], 24);
    }
  }
  const ring = o.atrium === false ? [] : [hole];
  b.prism('red', offset(full, 1.7), H, H + 0.55, ring, 'roof', true);
  b.band('buff', offset(full, -2.4), H + 0.55, H + 1.7, 0, 0.4);
  // Roof: plant in rows around the court, solar arrays, lift heads, and the red edge.
  const inner = offset(full, -5);
  for (const sz of [-1, 1]) for (let x = -a + 12; x < a - 10; x += 7.2) {
    const z = sz * ((c + court[1] / 2) / 2 + 1), dz = (c - court[1] / 2) * 0.5;
    if (sz === -o.face) { for (let k = -1; k <= 1; k++) b.box('solar', x, H + 1.5, z + k * 4.2, 6.2, 0.15, 3); b.box('metal', x, H + 0.55, z, 0.3, 1, dz * 1.4); }
    else { b.box('metal', x, H + 0.55, z - 2, 5, 1.7 + (Math.abs(x) % 3) * 0.3, 3); b.box('cream', x + 1, H + 0.55, z + 4, 4, 1.2, 2.2); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box('buff', sx * (court[0] / 2 + 9), H + 0.55, sz * (court[1] / 2 + 6), 7.5, 4, 6.5); b.box('red', sx * (court[0] / 2 + 9), H + 4.55, sz * (court[1] / 2 + 6), 8.3, 0.3, 7.3); b.box('buff', sx * (a - 11), H + 0.55, sz * (c - 11), 6, 3, 6); }
  if (o.atrium !== false) {
    b.facade(rev(hole), { y: 0, floors: 7, floor: (H + 0.5) / 7, bay: 4.2, win: 3, winH: 3, sill: 0.7, wall: 'buff', depth: 0.8, end: 2 });
    b.cap('lawn', hole, 0.3); b.box('granite', 0, 0.3, 0, court[0], 0.08, 4); b.box('granite', 0, 0.3, 0, 4, 0.09, court[1]);
    for (let x = -court[0] / 2 + 8; x < court[0] / 2; x += 11) for (const z of [-court[1] / 4, court[1] / 4]) b.dome('hedge', x, 0.3, z, 2.6, 4, 8, 3);
    // Space-frame roof, held clear of the parapet on a dark upstand.
    b.band('dark', hole, H + 0.5, H + 1.9, 0.5, 0.1);
    const x0 = court[0] / 2 + 1.4, z0 = court[1] / 2 + 1.4, y1 = H + 1.9, y2 = H + 3.1, n = 6;
    for (let i = 0; i < n; i++) { const z = (t: number) => -z0 + (2 * z0 * t) / n, pk = (i + 0.5); b.quad('atrium', [-x0, y1, z(i)], [x0, y1, z(i)], [x0, y2, z(pk)], [-x0, y2, z(pk)], [0, 1, -0.3]); b.quad('atrium', [-x0, y2, z(pk)], [x0, y2, z(pk)], [x0, y1, z(i + 1)], [-x0, y1, z(i + 1)], [0, 1, 0.3]); for (const s of [-1, 1]) b.tri('atrium', [s * x0, y1, z(i)], [s * x0, y2, z(pk)], [s * x0, y1, z(i + 1)], [s, 0, 0]); }
  } else b.plant(inner, H + 0.55, [], 14);
  // Porte-cochere: a flat red slab on piers, with coffers, in front of a tall glazed entrance.
  const cw = o.canopy ?? 88, cd = 17, zf = o.face * c;
  b.box('paneGlass', 0, 0.45, zf + o.face * 0.1, cw * 0.34, 7.6, 0.9); b.box('red', 0, 7.4, zf + (o.face * cd) / 2, cw, 1.1, cd + 2);
  for (let k = 0; k < 9; k++) { const x = -cw / 2 + 4 + (k * (cw - 8)) / 8; b.box('red', x, 0, zf + o.face * (cd - 1.2), 1.5, 7.4, 1.5); b.box('roof', x, 8.5, zf + (o.face * cd) / 2, 5.5, 0.12, cd - 4); }
  b.box('granite', 0, -1, zf + o.face * (cd / 2 + 4), cw + 14, 1.35, cd + 10);
  for (let k = -3; k <= 3; k++) { b.box('red', k * (cw / 7), 0, zf + o.face * (cd + 11), 2.2, 0.9, 2.2); b.dome('hedge', k * (cw / 7), 0.9, zf + o.face * (cd + 11), 1.1, 2.6, 8, 3); }
  b.at(0, 0, 0);
}

// ---------- Raisina Hill ----------
const secretariat = (s: 1 | -1): Model => (b, f, g) => {
  const ring = f.o[0], y = 13, holes = f.i; b.at(0, y, 0);
  const top = classic(b, ring, { base: 5, floors: 3, floor: 4.3, holes, skirt: 14, bay: 4.6, chhajja: 2.3, plant: 20 });
  // Dome over the central hall, between the two round light courts.
  const x = -844, z = s * 133;
  b.box('buff', x, top - 1, z, 34, 4.4, 30); b.box('red', x, top + 3.4, z, 37, 0.35, 33); b.prism('buff', circle(x, z, 14.5, 8, Math.PI / 8), top + 3.7, top + 5.6);
  b.cyl('buff', x, top + 5.2, z, 11.6, 11.6, 5.2, 32); for (const [i, k] of circle(x, z, 12.3, 16)) b.cyl('buff', i, top + 5.6, k, 0.5, 0.46, 3.9, 7);
  b.lathe('red', x, top + 9.6, z, [[11.4, 0], [14, 0], [14, 0.4], [11.4, 0.4]], 32); b.cyl('buff', x, top + 10, z, 11, 10.7, 1, 32); b.dome('buff', x, top + 11, z, 10.6, 7.6, 32, 9);
  b.lathe('bronze', x, top + 18.4, z, [[1.4, 0], [1.6, 0.4], [0.5, 0.9], [0.4, 1.5], [0, 2.4]], 10);
  for (const [i, k] of [[-22, -17], [22, -17], [22, 17], [-22, 17]]) b.chhatri('buff', x + i, top, z + k, 6);
  // Columned entrance from the forecourt, and balconies at the wing ends.
  portico(b, -849, s * 93, 30, 7, 5, 10, 8, [0, -s], 0.75);
  steps(b, 'red', -849, s * 86, 34, 9, 5, 6, 0, -s);
  for (const [px, w] of [[-783, 24], [-907, 14], [-936, 14]] as Pt[]) { portico(b, px, s * 46, w - 3, 4, 9.3, 7, 4, [0, -s], 0.5); b.chhatri('buff', px, top, s * 56, 7); }
  portico(b, -683.5, s * 108, 22, 5, 5, 10.5, 6, [1, 0], 0.7); for (const k of [s * 70, s * 145, s * 176]) b.chhatri('buff', -694, top, k, 6.5);
  for (const k of [s * 112, s * 138]) b.chhatri('buff', -1025, top, k, 6); b.chhatri('buff', -930, top, s * 176, 6.5);
  // The Dominion Columns in the forecourt.
  for (const i of [-880, -820]) { b.box('red', i, -1, s * 42, 4, 2, 4); b.cyl('buff', i, 1, s * 42, 0.9, 0.75, 10.5, 12); b.cyl('buff', i, 11.5, s * 42, 0.8, 1.3, 1, 12, true); b.dome('bronze', i, 12.5, s * 42, 1.1, 1.2, 10, 4); }
  // Retaining wall of the hill, in red sandstone, either side of the ramp.
  b.at(0, 0, 0);
  for (let px = -684; px < -560; px += 8) { const h0 = g(px, s * 30), h1 = g(px + 8, s * 30); if (h1 + h0 > 0.6) b.box('red', px + 4, Math.min(h0, h1) - 2, s * 27, 8.05, 3.1, 1.1); }
};
const rashtrapati: Model = (b, f) => {
  const ring = f.o[0], y = 13; b.at(0, y, 0);
  const top = classic(b, ring, { base: 6, floors: 3, floor: 4.9, skirt: 8, bay: 4.8, win: 1.7, chhajja: 2.5, plant: 14, parapet: 2 });
  const x = -1462;
  // Upper block, Sanchi-railed drum and copper dome.
  b.box('buff', x, top - 1, 0, 44, 5.5, 44); b.box('red', x, top + 4.5, 0, 47, 0.35, 47); b.box('buff', x, top + 4.8, 0, 38, 2, 38);
  for (const [i, k] of [[-16, -16], [16, -16], [16, 16], [-16, 16]]) b.box('buff', x + i, top + 6.8, k, 5, 6, 5);
  b.prism('buff', circle(x, 0, 17, 8, Math.PI / 8), top + 6.8, top + 10.4); b.cyl('buff', x, top + 10.4, 0, 14.6, 14.4, 6.2, 40);
  for (let k = 0; k < 3; k++) b.lathe('red', x, top + 11.3 + k * 1.7, 0, [[14.3, 0], [15.2, 0], [15.2, 0.7], [14.3, 0.7]], 40);
  for (const [i, k] of circle(x, 0, 15.1, 32)) b.box('cream', i, top + 11, k, 0.7, 4.9, 0.7);
  b.cyl('buff', x, top + 16.6, 0, 14, 13.6, 1.3, 40); b.dome('copper', x, top + 17.9, 0, 13.4, 11.6, 40, 10); b.cyl('bronze', x, top + 29.5, 0, 1.1, 0.5, 1.2, 10); b.cyl('bronze', x, top + 30.7, 0, 0.12, 0.08, 4, 6);
  // The east front: twelve columns of the Delhi Order above a broad flight of steps.
  b.box('cream', -1428, 6, 0, 0.5, 14, 62); for (let k = -5; k <= 5; k++) b.box(k ? 'glass' : 'dark', -1427.7, 6.2, k * 5.5, 0.3, k ? 7.5 : 9.5, k ? 2 : 3.4); portico(b, -1428, 0, 64, 11, 6, 13.4, 12, [1, 0], 1);
  steps(b, 'red', -1417, 0, 58, 20, 6, 10, 1, 0);
  for (const s of [-1, 1]) {
    portico(b, -1380, s * 84, 17, 5, 6, 10, 4, [1, 0], 0.8); portico(b, -1548, s * 79, 24, 5, 6, 10, 5, [-1, 0], 0.7);
    for (const [i, k] of [[-1400, 84], [-1520, 79], [-1440, 50], [-1490, 50]] as Pt[]) b.chhatri('buff', i, top, s * k, 6);
    // Stone fountain basins on the roof.
    for (const i of [-1440, -1484]) b.lathe('buff', i, top, s * 30, [[0.8, 0], [0.9, 1.6], [3.8, 2.4], [3.9, 2.7], [0, 2.5]], 20);
  }
  portico(b, -1519, 2, 46, 8, 6, 12, 9, [-1, 0], 0.9); steps(b, 'red', -1527, 2, 40, 12, 6, 8, -1, 0);
  // Amrit Udyan: channels, lotus fountains, clipped hedges.
  b.at(0, 12.2, 0);
  for (const s of [-1, 1]) { b.box('water', -1660, 0, s * 24, 130, 0.35, 5); b.box('granite', -1660, 0, s * 28.5, 132, 0.25, 3); b.box('granite', -1660, 0, s * 19.5, 132, 0.25, 3); b.box('water', -1660 + s * 24, 0, 0, 5, 0.34, 128); for (const k of [-1, 1]) { b.lathe('red', -1660 + k * 24, 0, s * 24, [[4, 0], [4.2, 0.9], [2.4, 1], [2.4, 1.6], [0, 1.5]], 16); for (let m = 0; m < 5; m++) for (const q of [40, 52, 64]) b.dome('hedge', -1660 + k * (38 + m * 6), 0, s * q, 1.3, 2.4, 8, 3); } }
  b.box('hedge', -1732, 0, 0, 1.6, 2.4, 130); for (const s of [-1, 1]) b.box('hedge', -1660, 0, s * 72, 140, 2.4, 1.6);
  // Forecourt railings and gate piers.
  b.at(0, y, 0);
  for (const s of [-1, 1]) { for (let k = 10; k < 74; k += 8) { b.box('red', -1060, -1, s * k, 1.6, 5.4, 1.6); b.box('dark', -1060, 0, s * (k + 4), 0.15, 3, 6.4); } b.box('red', -1060, -1, s * 9, 2.6, 7.6, 2.6); b.lathe('buff', -1060, 6.6, s * 9, [[0.9, 0], [1.4, 0.8], [0.5, 1.6], [0, 2]], 10); }
};
const jaipurColumn: Model = (b, f) => {
  const [x, z] = f.c; b.at(x, 13, z);
  for (let k = 0; k < 4; k++) b.box('red', 0, k * 0.7 - 1, 0, 15 - k * 2.2, 1.7, 15 - k * 2.2);
  b.box('buff', 0, 2.8, 0, 5.4, 5.2, 5.4); b.box('red', 0, 8, 0, 6.4, 0.5, 6.4); b.cyl('cream', 0, 8.5, 0, 1.85, 1.5, 27, 24); b.lathe('buff', 0, 35.5, 0, [[1.5, 0], [2.4, 1.2], [2.4, 1.8], [1, 2]], 20);
  b.lathe('bronze', 0, 37.5, 0, [[0.5, 0], [1.6, 1.4], [0.9, 2.2], [0, 2.4]], 12); b.lathe('atrium', 0, 39.6, 0, [[0, 0], [1.5, 2], [0, 4.4]], 6);
};

// ---------- Parliament ----------
const oldParliament: Model = (b, f, g) => {
  const [x, z] = [-640, -355], R = 86.5; b.at(x, g(x, z), z);
  // Three open courts sit between the chambers.
  const courts = [0, 2.07, 4.19].map((m) => { const arc = (r: number, w: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const a = m - w + (2 * w * i) / n; return [Math.cos(a) * r, Math.sin(a) * r] as Pt; }); return [...arc(63, 0.64, 12), ...arc(25, 0.5, 5).reverse()]; });
  const outline = f.o[0].map(([i, k]) => [i - x, k - z] as Pt);
  b.prism('red', outline, -3, 1); b.facade(circle(0, 0, R, 96), { y: 1, floors: 1, floor: 4.4, bay: 4.6, win: 1.1, winH: 1.9, sill: 1.1, wall: 'red', minEdge: 3, end: 0.6, depth: 0.4 });
  b.lathe('red', 0, 5.4, 0, [[R - 7, 0], [R + 0.7, 0], [R + 0.7, 0.5], [R - 7, 0.5]], 96);
  // The open verandah with its 144 columns.
  b.facade(circle(0, 0, R - 5.5, 72), { y: 5.9, floors: 1, floor: 9, bay: 7, win: 2.2, winH: 6, sill: 0.4, wall: 'cream', minEdge: 3, end: 1.4 });
  for (const [i, k] of circle(0, 0, R - 0.9, 144)) { b.cyl('buff', i, 6.2, k, 0.62, 0.52, 7.8, 8); b.box('buff', i, 14, k, 1.5, 0.6, 1.5, -Math.atan2(k, i)); }
  b.lathe('buff', 0, 14.6, 0, [[R - 6, 0], [R + 0.3, 0], [R + 0.3, 1.2], [R + 2.1, 1.25], [R + 2.1, 1.6], [R - 0.3, 1.7], [R - 0.3, 3], [R - 1.2, 3], [R - 1.2, 1.7]], 96);
  // Attic storey, set back behind the parapet.
  b.facade(circle(0, 0, R - 7, 72), { y: 16, floors: 1, floor: 3.9, bay: 6.8, win: 1.5, winH: 1.9, wall: 'buff', minEdge: 3, end: 1 }); b.lathe('red', 0, 19.9, 0, [[R - 8, 0], [R - 5.6, 0], [R - 5.6, 0.35], [R - 8, 0.35]], 96);
  b.cap('roof', circle(0, 0, R - 7, 72), 19.9, courts); b.cap('roof', circle(0, 0, R, 96), 16.2, [rev(circle(0, 0, R - 7.2, 48))]);
  for (const h of courts) { b.facade(rev(h), { y: 0, floors: 4, floor: 5, bay: 5.5, win: 2, winH: 3, wall: 'buff', end: 0.8 }); b.cap('lawn', h, 1.06); }
  // Central Hall and the three chambers.
  b.cyl('buff', 0, 19.9, 0, 17.5, 17, 4.6, 40); b.lathe('red', 0, 24.5, 0, [[16, 0], [19, 0], [19, 0.35], [16, 0.35]], 40); b.cyl('buff', 0, 24.8, 0, 15.2, 15.2, 1.4, 40); b.dome('cream', 0, 26.2, 0, 15, 7.6, 40, 8); b.chhatri('buff', 0, 33.3, 0, 3.2, 'bronze', 8);
  for (const [i, k] of [[22, 36], [-43, 2], [23, -37]]) { b.cyl('buff', i, 19.5, k, 15.5, 15.2, 3.6, 28); b.lathe('red', i, 23, k, [[14, 0], [16.6, 0], [16.6, 0.3], [14, 0.3]], 28); b.dome('cream', i, 23.3, k, 14.6, 4.2, 28, 6); }
  for (const a of [0.05, 1.12, 2.1, 3.18, 4.25, 5.3]) { const i = Math.cos(a) * (R + 3), k = Math.sin(a) * (R + 3); b.box('red', i, -1, k, 13, 7, 17, -a); b.box('buff', i, 6, k, 12, 0.5, 16, -a); }
};
const newParliament: Model = (b, f, g) => {
  const ring = offset(f.o[0], -3.2), y = g(-437, -358); b.at(0, y, 0);
  const big = f.i.reduce((m, h) => (h.length && Math.hypot(h[0][0], h[0][1]) && Math.abs(extent(h)) > Math.abs(extent(m)) ? h : m), f.i[0]);
  b.prism('granite', offset(f.o[0], 2), -3, 0.6);
  // Outer range: red granite base, a colonnade of tall piers, a carved band and a jali frieze under the cornice.
  b.facade(ring, { y: 0.6, floors: 1, floor: 5.6, bay: 4.2, win: 1.5, winH: 3, sill: 1.1, wall: 'red', depth: 0.9 }); b.band('red', ring, 5.9, 6.4, 0.5, 0.2);
  b.facade(ring, { y: 6.4, floors: 2, floor: 6.1, bay: 4.2, win: 2.3, winH: 4.7, sill: 0.7, wall: 'buff', depth: 1.5, end: 3 });
  b.band('jali', ring, 18.6, 20.6, 0.05, 0.3); b.band('buff', ring, 20.6, 21.2, 0.5, 0.4); b.band('red', ring, 21.2, 21.55, 2.2, 0.4); b.band('buff', ring, 21.55, 22.8, 0, 0.6);
  b.cap('roof', ring, 21.5, [big]); b.facade(rev(big), { y: 0, floors: 5, floor: 4.3, bay: 4.6, win: 2.4, winH: 2.4, wall: 'buff', end: 1.4 });
  b.plant(offset(ring, -2.5), 21.5, [big], 34);
  // Inner deck with the open hexagonal court and its banyan.
  const hex = circle(-409, -360, 17.5, 6, 0), deck = offset(big, -5);
  b.prism('buff', deck, 0, 14, [hex], 'roof'); b.band('buff', deck, 14, 15, 0, 0.4); b.band('red', rev(hex), 14, 14.4, 0.8, 0.4); b.cap('lawn', hex, 0.4); b.plant(offset(deck, -3), 14, [hex, circle(-462, -377, 40), circle(-462, -341, 37), rect(-447, -359, 30, 34)], 16);
  b.cyl('dark', -409, 0, -360, 1, 0.7, 6, 7); for (const [i, k, r] of [[0, 0, 6], [4, 3, 4.5], [-4, 2, 4.6], [1, -5, 4.4]]) b.dome('hedge', -409 + i, 5, -360 + k, r, r * 0.9, 10, 4);
  // The two chambers, roofed by fans of ribbed segments: peacock for the Lok Sabha, lotus for the Rajya Sabha.
  for (const [x, z, r, a0, h] of [[-462, -377, 37, Math.PI * 0.86, 27], [-462, -341, 34, Math.PI * 0.14, 25]] as const) {
    const n = 13, arc = Math.PI * 1.0, A = (i: number) => (z < -359 ? Math.PI + 0.22 + (i / n) * arc * 0.9 : Math.PI - 0.22 - (i / n) * arc * 0.9); void a0;
    for (let i = 0; i < n; i++) {
      const a = A(i), c = A(i + 1), m = (a + c) / 2, p = (t: number, q: number, yy: number) => [x + Math.cos(t) * q, yy, z + Math.sin(t) * q], dir = [Math.cos(m), 0, Math.sin(m)];
      b.quad('buff', p(a, r, 13), p(c, r, 13), p(c, r, h - 6), p(a, r, h - 6), dir);
      for (const [s, e] of [[a, m], [m, c]]) { const hs = s === m ? h - 3.6 : h - 6, he = e === m ? h - 3.6 : h - 6; b.quad('cream', p(s, r + 1.2, hs), p(e, r + 1.2, he), p(e, 5, h - 0.4), p(s, 5, h - 0.4), [0, 1, 0]); }
      b.quad('buff', p(a, r + 1.2, h - 6), p(c, r + 1.2, h - 6), p(m, r + 1.2, h - 3.6), p(m, r + 1.2, h - 3.6), dir);
    }
    const e0 = A(0), e1 = A(n); b.quad('buff', [x + Math.cos(e0) * r, 13, z + Math.sin(e0) * r], [x + Math.cos(e1) * r, 13, z + Math.sin(e1) * r], [x + Math.cos(e1) * r, h - 6, z + Math.sin(e1) * r], [x + Math.cos(e0) * r, h - 6, z + Math.sin(e0) * r], [0, 0, z < -359 ? 1 : -1]);
    b.cyl('cream', x, h - 2, z, 5.4, 5, 2, 20, true);
  }
  // Constitution Hall, stepping up to the National Emblem.
  b.box('buff', -447, 14, -359, 24, 8, 26); b.box('red', -447, 22, -359, 27, 0.35, 29); b.prism('buff', circle(-447, -359, 10, 8, Math.PI / 8), 22.3, 28.4); b.prism('red', circle(-447, -359, 11.4, 8, Math.PI / 8), 28.4, 28.8); b.cyl('buff', -447, 28.8, -359, 7, 6, 3.4, 24, true);
  b.cyl('bronze', -447, 32.2, -359, 2.1, 2.1, 1.2, 20, true); for (const a of [0.4, 1.97, 3.54, 5.11]) { const i = -447 + Math.cos(a) * 1.05, k = -359 + Math.sin(a) * 1.05; b.cyl('bronze', i, 33.4, k, 1, 0.8, 3.2, 10); b.dome('bronze', i + Math.cos(a) * 0.35, 36.2, k + Math.sin(a) * 0.35, 1.05, 1.9, 10, 5); }
  // Ceremonial entrances on the three faces.
  portico(b, -522, -359, 34, 7, 0.9, 15, 8, [-1, 0], 0.9); steps(b, 'granite', -529, -359, 30, 8, 1.2, 4, -1, 0);
  for (const s of [-1, 1]) { const t = s * 0.53, x = -432, z = -359 - s * 63; b.at(x, y, z, s > 0 ? -t : -t); b.box('red', 0, 0, -s * 2, 24, 17.5, 7); b.box('dark', 0, 1, -s * 5.6, 9, 11, 0.4); b.box('jali', 0, 13, -s * 5.6, 18, 2.6, 0.3); b.at(0, y, 0); }
  b.box('red', -361, 0, -358, 8, 17.5, 22); b.box('dark', -356.8, 1, -358, 0.4, 11, 9); b.box('jali', -356.8, 13, -358, 0.3, 2.6, 16);
};
const extent = (h: Pt[]) => { let a = 0; for (let i = 0; i < h.length; i++) { const q = h[(i + 1) % h.length]; a += h[i][0] * q[1] - q[0] * h[i][1]; } return a; };
const library: Model = (b, f, g) => {
  const ring = f.o[0], [cx, cz] = f.c; b.at(0, g(cx, cz), 0);
  b.prism('red', ring, -2, 3.2, [], 'granite'); const in1 = offset(ring, -2.5); b.facade(in1, { y: 3.2, floors: 1, floor: 4, bay: 4, win: 2.3, winH: 2.4, wall: 'buff', minEdge: 4 }); b.cap('granite', in1, 7.2); b.band('red', in1, 7.2, 8.2, 0.3, 0.4);
  // Shallow domes: one of steel and glass in the middle, latticed concrete over the halls.
  const at = (px: number, py: number): Pt => { const lon = 77.206 + (px / 186.45) * 0.001, lat = 28.6195 - (py / 212.2) * 0.001, x = (lon - 77.2145) * 97722, z = -(lat - 28.61365) * 110850; return [x * 0.99852 + z * 0.05441, -x * 0.05441 * -1 * -1 + z * 0.99852]; };
  for (const [px, py, r, m] of [[235, 157, 12, 'atrium'], [180, 45, 16, 'jali'], [278, 20, 13, 'jali'], [338, 105, 16, 'jali'], [369, 203, 13, 'jali'], [285, 253, 9, 'jali'], [192, 290, 13, 'jali'], [138, 202, 17, 'jali'], [250, 112, 8, 'jali'], [190, 141, 8, 'jali'], [280, 171, 8, 'jali'], [221, 201, 8, 'jali']] as [number, number, number, MatKey][]) {
    const [x, z] = at(px, py); b.cyl('buff', x, 6.5, z, r + 1, r + 1, 2, 24, true); b.dome(m, x, 8.5, z, r, r * 0.3, 24, 5);
  }
};

// ---------- Executive buildings ----------
const sevaTeerth: Model = (b, _f, g) => {
  const y = g(-600, 357); b.at(0, y, 0);
  const wing = (ring: Pt[], h: number, holes: Pt[][] = []) => {
    b.facade(ring, { y: 0, floors: 1, floor: 4.6, bay: 4, win: 1.1, winH: 1.5, sill: 1.6, wall: 'red', depth: 0.5 }); b.walls('red', offset(ring, 0.5), -2, 0.8); b.band('red', ring, 4.3, 4.7, 0.5, 0.2);
    b.facade(ring, { y: 4.7, floors: 2, floor: (h - 6.1) / 2, bay: 4.6, win: 2.9, winH: (h - 6.1) / 2 - 1.2, sill: 0.7, wall: 'buff', depth: 1.1, glass: 'jali' }); b.band('buff', ring, h - 1.4, h, 0.15, 0.4); b.band('red', ring, h, h + 0.25, 0.5, 0.5);
    b.cap('roof', ring, h - 0.3, holes); for (const k of holes) { b.facade(rev(k), { y: 0, floors: 3, floor: h / 3, bay: 4.4, win: 2.4, winH: 3, wall: 'buff' }); b.cap('lawn', k, 0.3); }
  };
  const dome = (x: number, z: number, y0: number, r: number) => { b.prism('buff', circle(x, z, r * 1.25, 8, Math.PI / 8), y0, y0 + r * 0.9); b.lathe('red', x, y0 + r * 0.9, z, [[r, 0], [r * 1.45, 0], [r * 1.45, 0.25], [r, 0.25]], 20); b.lathe('metal', x, y0 + r * 0.9 + 0.2, z, [[r * 0.98, 0], [r * 1.05, r * 0.3], [r * 0.95, r * 0.66], [r * 0.62, r * 0.98], [r * 0.2, r * 1.14], [0, r * 1.17]], 22); b.box('bronze', x, y0 + r * 2.05, z, r * 0.3, r * 0.2, r * 0.3); b.cyl('bronze', x, y0 + r * 2.25, z, r * 0.16, 0, r * 0.6, 8); };
  // Seva Teerth-1: the office bar with its two courts, the ceremonial wing and the corner pavilions.
  const bar = rect(-594, 357, 60, 146), n = rect(-600, 323, 17, 44), s = rect(-599, 392, 17, 44); wing(bar, 16, [n, s]); b.plant(offset(bar, -4), 15.7, [n, s], 30); dome(-579, 357, 15.7, 4.2);
  const west = rect(-655.5, 357, 62, 72); wing(west, 14.5); b.box('buff', -642, 14, 358, 36, 3.5, 24); b.box('red', -642, 17.5, 358, 37.5, 0.25, 25.5);
  for (const z of [330, 385]) b.box('atrium', -651, 14.2, z, 20, 1.6, 10);
  for (const [z, k] of [[303, 1], [412, -1]]) { const r = rect(-652, z, 40, 32.5); wing(r, 11.5, [rect(-652, z, 22, 14)]); for (const x of [-667, -636]) dome(x, z + k * 11.5, 11.2, 2.7); }
  for (const z of [278, 437]) { b.box('red', -652, -1, z, 10, 6, 10); b.box('buff', -652, 5, z, 8.6, 4.5, 8.6); b.box('red', -652, 9.5, z, 10.2, 0.25, 10.2); dome(-652, z, 9.7, 3); }
  // West front: buff piers over dark glazing, and the tall red portal with the Ashoka Chakra.
  b.box('dark', -686.4, 4.7, 357, 0.5, 8.6, 60); for (let k = -6; k <= 6; k++) b.box('buff', -688.5, 0, 357 + k * 4.7, 1.3, 13.2, 1.5); b.box('buff', -687.6, 13.2, 357, 4.6, 1.5, 62); b.box('red', -687.6, 14.7, 357, 6, 0.3, 64); b.box('red', -691, 4.4, 357, 8, 0.7, 26); for (const z of [346, 368]) b.box('red', -694, 0, z, 1.2, 4.4, 1.2);
  b.box('red', -563.2, 0, 357, 2.8, 17.4, 15); b.box('dark', -561.7, 0.5, 357, 0.3, 9, 6.5); b.box('jali', -561.7, 9.8, 357, 0.3, 1.6, 11); steps(b, 'granite', -561.8, 357, 14, 6, 1.2, 4, 1, 0);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.box('marble', -561.6, 13.6 + Math.sin(a) * 1.6, 357 + Math.cos(a) * 1.6, 0.3, 0.45, 0.45); } b.box('marble', -561.6, 13.5, 357, 0.3, 0.6, 0.6);
  // The two eastern blocks across the lawn.
  for (const z of [302, 412]) { const r = rect(-462, z, 100, z < 350 ? 36 : 33); wing(r, 15.5); b.plant(offset(r, -3), 15.2, [], 18); b.box('buff', -500, 15, z, 15, 3, 22); b.prism('red', roundRect(-500, z, 17, 24, 6), 18, 18.3); const q = z < 350 ? 1 : -1; b.box('red', -462, 0, z + q * (z < 350 ? 18.5 : 17), 13, 16.6, 2.4); b.box('dark', -462, 0.5, z + q * (z < 350 ? 19.8 : 18.3), 6, 8.5, 0.3); b.box('jali', -462, 10, z + q * (z < 350 ? 19.8 : 18.3), 10, 1.5, 0.3); }
  for (const [x, z, w] of [[-602, 263, 64], [-600, 454, 66]]) { b.box('red', x, -1, z, w, 5, 14); b.box('buff', x, 4, z, w, 3, 14); b.box('red', x, 7, z, w + 1, 0.25, 15); for (let k = 0; k < 3; k++) b.box('solar', x - 12 + k * 10, 7.5, z, 8, 0.15, 9); }
  compound(b, [[-548, 262], [-400, 352], [-548, 462], [-700, 452], [-700, 268]], 3, 8);
};
// A red sandstone boundary wall with piers, leaving gaps for gates.
function compound(b: Builder, ring: Pt[], h: number, gate = 8, y?: Ground) {
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 12), a = -Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; if (gate && Math.abs((t - 0.5) * L) < gate) continue; const yy = y ? y(x, z) : 0; b.box('red', x, yy - 2, z, L / n, h + 2, 0.6, a); b.box('buff', x, yy + h, z, L / n + 0.1, 0.3, 1, a); b.box('red', x, yy - 2, z, 1.2, h + 2.8, 1.2, a); } }
}
const vicePresident: Model = (b, f, g) => {
  f.o.forEach((r, i) => {
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2; b.at(0, g(x, z), 0);
    const main = i < 6, h = main ? 8.6 : 7;
    b.facade(r, { y: 0, floors: 1, floor: h / 2, bay: main ? 3.8 : 4.6, win: main ? 1.9 : 1.5, winH: 2.3, sill: 0.8, wall: main ? 'red' : 'cream' }); b.walls('red', offset(r, 0.4), -4, 0.5);
    b.facade(r, { y: h / 2, floors: 1, floor: h / 2, bay: main ? 3.8 : 4.6, win: main ? 1.9 : 1.5, winH: 2.2, sill: 0.9, wall: main ? 'buff' : 'cream', glass: main && i % 2 ? 'jali' : 'glass' }); b.band('red', r, h, h + 0.3, 1.4, 0.3); b.band(main ? 'buff' : 'cream', r, h + 0.3, h + 1.2, 0, 0.4); b.cap('roof', r, h + 0.3); b.plant(offset(r, -1.5), h + 0.3, [], main ? 6 : 2);
    if (main && i !== 3) for (const s of [-1, 1]) b.chhatri('buff', x + s * ((Math.max(...xs) - Math.min(...xs)) / 2 - 4), h + 0.3, z, 3.4);
  });
  b.at(0, g(-1067, -270), 0); portico(b, -1060, -281, 22, 7, 0.8, 7, 6, [0, 1], 0.5); b.box('water', -1127, 0, -258, 8, 0.4, 32); b.box('granite', -1127, -0.2, -258, 14, 0.5, 38);
  b.box('granite', -1069, -0.3, -230, 73, 0.6, 18); for (let k = 0; k < 9; k++) b.box('water', -1100 + k * 7.6, 0.1, -230, 2.4, 0.4, 12);
  b.at(0, 0, 0); compound(b, [[-1222, -346], [-896, -346], [-896, -208], [-1222, -208]], 3.2, 9, g);
};
const pmResidence: Model = (b, f, g) => {
  f.o.forEach((r, i) => {
    const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2; b.at(0, g(x, z), 0);
    const court = i === 0 ? [rect(x, z, 26, 46)] : [], h = i === 0 ? 11 : 8.4;
    classicLow(b, r, h, court); if (i < 2 || i === 3) { const w = Math.max(...xs) - Math.min(...xs); for (const s of [-1, 1]) b.chhatri('buff', x + s * (w / 2 - 4.5), h + 0.3, Math.min(...zs) + 5, 4); }
  });
  b.at(0, g(-948, 275), 0); portico(b, -948, 225, 26, 7, 0.8, 8, 6, [0, -1], 0.55); b.cap('lawn', rect(-948, 275, 26, 46), 0.4);
  b.at(0, 0, 0); compound(b, [[-1222, 207], [-902, 207], [-902, 340], [-1222, 340]], 3.2, 9, g);
};
function classicLow(b: Builder, r: Pt[], h: number, holes: Pt[][]) {
  b.walls('red', offset(r, 0.4), -5, 0.6); b.facade(r, { y: 0.6, floors: 1, floor: h / 2 - 0.6, bay: 4, win: 1.9, winH: 2.4, sill: 0.8, wall: 'red' }); b.facade(r, { y: h / 2, floors: 1, floor: h / 2, bay: 4, win: 2, winH: 2.6, sill: 0.9, wall: 'buff' });
  b.band('red', r, h, h + 0.3, 1.6, 0.3); b.band('buff', r, h + 0.3, h + 1.4, 0, 0.4); b.cap('roof', r, h + 0.3, holes); for (const k of holes) b.facade(rev(k), { y: 0, floors: 2, floor: h / 2, bay: 4, win: 2, winH: 2.6, wall: 'buff' }); b.plant(offset(r, -3), h + 0.3, holes, 7);
}

// ---------- Memorials ----------
// INDIA, cut in capitals across the attic.
function inscription(b: Builder, x: number, y: number, e: number) {
  const h = 2.2, w = 0.34, line = (t0: number, y0: number, t1: number, y1: number) => { const l = Math.hypot(t1 - t0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w / 2, ny = ((t1 - t0) / l) * w / 2, P = (t: number, v: number) => [x, y + v, -e * t]; b.quad('dark', P(t0 - nx, y0 - ny), P(t0 + nx, y0 + ny), P(t1 + nx, y1 + ny), P(t1 - nx, y1 - ny), [e, 0, 0]); };
  line(-5, 0, -5, h); line(-3.4, 0, -3.4, h); line(-3.4, h, -1.9, 0); line(-1.9, 0, -1.9, h); line(-0.6, 0, -0.6, h); line(-0.6, h, 0.3, h); line(0.3, h, 1, h * 0.6); line(1, h * 0.6, 1, h * 0.4); line(1, h * 0.4, 0.3, 0); line(0.3, 0, -0.6, 0); line(2.4, 0, 2.4, h); line(3.6, 0, 4.5, h); line(4.5, h, 5.4, 0); line(3.95, h * 0.32, 5.05, h * 0.32);
}
const indiaGate: Model = (b, f) => {
  const [x, z] = f.c; b.at(x, 0, z);
  b.prism('granite', circle(0, 0, 46, 40), -1, 0.5); for (let k = 0; k < 3; k++) b.box('red', 0, k * 0.5, 0, 27 - k * 2.4, 1 + 0.5, 37 - k * 2.4);
  // The main arch runs along the axis; a lower arch crosses it through each pier.
  const D = 9.2, half = 13.9, open = 4.55, spring = 17.2, body = 30;
  const arch = (r: number, n = 14): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI - (i / n) * Math.PI; return [Math.cos(a) * r, spring + Math.sin(a) * r] as Pt; });
  for (const s of [-1, 1]) {
    const zc = s * ((half + open) / 2), w = half - open;
    b.box('red', 0, 1.8, zc, D * 2 + 1.4, 2, w + 1.2); b.box('buff', 0, 3.8, zc, D * 2, spring - 3.8, w); b.box('buff', 0, 12.6, zc, D * 2 + 0.9, 0.7, w + 0.7);
    for (const e of [-1, 1]) { b.box('dark', 0, 4, zc + 0, 0.1, 0.1, 0.1); b.box('dark', e * (D - 0.02) * 0, 4.2, s * half - s * 0.05, 5.4, 7.6, 0.3); }
    b.box('cream', s * 0, 15.2, s * (half + 0.1), 11, 1.1, 0.4); b.cyl('buff', 0, 11.8, s * (half - 0.3), 2.7, 2.7, 0.5, 20);
  }
  const A = arch(open);
  for (const e of [-1, 1]) for (let i = 0; i < A.length - 1; i++) { const [z0, y0] = A[i], [z1, y1] = A[i + 1]; b.quad('buff', [e * D, y0, z0], [e * D, y1, z1], [e * D, body, z1], [e * D, body, z0], [e, 0, 0]); }
  for (let i = 0; i < A.length - 1; i++) { const [z0, y0] = A[i], [z1, y1] = A[i + 1]; b.quad('buff', [-D, y0, z0], [D, y0, z0], [D, y1, z1], [-D, y1, z1], [0, -(y0 + y1) / 2 + spring - 0.5, -(z0 + z1)]); }
  for (const s of [-1, 1]) { b.quad('buff', [-D, spring, s * half], [D, spring, s * half], [D, body, s * half], [-D, body, s * half], [0, 0, s]); for (const e of [-1, 1]) b.quad('buff', [e * D, spring, s * open], [e * D, spring, s * half], [e * D, body, s * half], [e * D, body, s * open], [e, 0, 0]); }
  for (const e of [-1, 1]) for (let i = 0; i < 15; i++) { const a = Math.PI - ((i + 0.5) / 15) * Math.PI; b.box('buff', e * (D + 0.05), spring + Math.sin(a) * (open + 0.9) - 0.35, Math.cos(a) * (open + 0.9), 0.5, 0.75, 0.75); }
  b.box('buff', 0, body, 0, D * 2 + 1, 0.8, half * 2 + 1); b.box('buff', 0, body + 0.8, 0, D * 2 + 3.4, 0.9, half * 2 + 3.4); b.box('buff', 0, body + 1.7, 0, D * 2 + 1.8, 0.5, half * 2 + 1.8);
  // INDIA panel, stepped attic and the shallow bowl.
  b.box('buff', 0, body + 2.2, 0, D * 2 - 1, 4, half * 2 - 2); for (const e of [-1, 1]) inscription(b, e * (D - 0.5) + e * 0.06, body + 3, e); b.box('buff', 0, body + 6.2, 0, D * 2 + 0.2, 0.6, half * 2 - 0.8);
  b.box('buff', 0, body + 6.8, 0, D * 2 - 4, 1.8, half * 2 - 7); b.box('buff', 0, body + 8.6, 0, D * 2 - 7.5, 1.6, half * 2 - 12); b.lathe('buff', 0, body + 10.2, 0, [[3.4, 0], [4.6, 0.8], [5, 1.7], [4.6, 1.8], [0, 1.1]], 24);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { b.cyl('dark', e * 19, 0.5, s * 27, 0.12, 0.1, 13, 6); b.box('red', e * 32, 0.4, s * 20, 1.2, 1, 1.2); }
};
const canopy: Model = (b, f) => {
  const [x, z] = f.c; b.at(x, 0, z);
  b.prism('granite', circle(0, 0, 24, 32), -1, 0.4); for (let k = 0; k < 3; k++) b.box('red', 0, k * 0.55, 0, 13.5 - k, 1.1, 13.5 - k); b.box('buff', 0, 2.2, 0, 10.4, 2, 10.4);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [u, v] of [[0, 0], [-1.5, 0], [0, -1.5]]) b.cyl('buff', i * (3.9 + u * 0.7), 4.2, k * (3.9 + v * 0.7), 0.5, 0.44, 8, 10);
  b.box('buff', 0, 12.2, 0, 10.2, 1.3, 10.2); b.box('red', 0, 13.5, 0, 13.4, 0.3, 13.4); b.box('buff', 0, 13.8, 0, 8.8, 1.6, 8.8); b.prism('buff', circle(0, 0, 4.6, 8, Math.PI / 8), 15.4, 17); b.dome('buff', 0, 17, 0, 4.2, 3.9, 24, 7); b.cyl('bronze', 0, 20.8, 0, 0.4, 0.05, 1.4, 8);
  // The granite statue of Subhas Chandra Bose, saluting towards the avenue.
  b.box('granite', 0, 4.2, 0, 2.6, 1.3, 2.6); for (const k of [-0.42, 0.42]) b.cyl('dark', 0, 5.5, k, 0.36, 0.4, 2.7, 8); b.lathe('dark', 0, 8, 0, [[0.85, 0], [0.75, 1], [0.95, 2], [0.4, 2.6], [0, 2.7]], 12); b.dome('dark', 0, 10.8, 0, 0.42, 0.7, 10, 4); b.cyl('dark', 0, 10.4, 0, 0.3, 0.42, 0.5, 8); b.box('dark', 0, 8, 1.05, 0.4, 2.3, 0.4); b.box('dark', -0.4, 9.8, -1.2, 0.35, 0.4, 0.9); b.box('dark', -0.5, 10.1, -1, 0.3, 1, 0.3);
};
const warMemorial: Model = (b, f) => {
  const [x, z] = f.c; b.at(x, 0, z);
  const wallRing = (r: number, h: number, t: number, n: number, gap: number, m: MatKey) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2 + gap, a1 = ((i + 1) / n) * Math.PI * 2 - gap, k = Math.max(2, Math.round(((a1 - a0) * r) / 5)); for (let j = 0; j < k; j++) { const a = a0 + ((j + 0.5) / k) * (a1 - a0), L = ((a1 - a0) / k) * r; b.box(m, Math.cos(a) * r, 0, Math.sin(a) * r, t, h, L * 1.03, -a); } } };
  b.prism('granite', circle(0, 0, 78, 64), -1, 0.25); b.lathe('lawn', 0, 0.3, 0, [[76, 0], [70, 0]], 64); b.lathe('lawn', 0, 0.3, 0, [[61, 0], [56, 0]], 64); b.lathe('lawn', 0, 0.3, 0, [[49, 0], [43, 0]], 64);
  // Tyag Chakra: granite brick walls of names in broken arcs. Veerta Chakra: the covered gallery. Amar Chakra: the obelisk.
  wallRing(66, 1.5, 0.9, 16, 0.05, 'red'); wallRing(53, 1.5, 0.9, 12, 0.07, 'red'); wallRing(40, 1.5, 0.9, 8, 0.1, 'buff');
  b.lathe('buff', 0, 0.2, 0, [[30.5, 0], [30.5, 3.6], [24, 3.6], [24, 3.2]], 48); for (const [i, k] of circle(0, 0, 24.3, 28)) b.cyl('buff', i, 0.2, k, 0.35, 0.35, 3.2, 7); b.cyl('red', 0, 0.2, 0, 27, 27, 3, 40);
  b.prism('granite', circle(0, 0, 17, 40), 0, 0.6); b.prism('red', circle(0, 0, 9, 32), 0, 1.1); b.box('buff', 0, 1.1, 0, 3.8, 1.6, 3.8);
  const t = 15.3, w0 = 1.25, w1 = 0.85; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = -dz, pz = dx, P = (w: number, s: number, y: number) => [dx * w + px * w * s, y, dz * w + pz * w * s]; b.quad('buff', P(w0, -1, 2.7), P(w0, 1, 2.7), P(w1, 1, t), P(w1, -1, t), [dx, 0, dz]); } b.box('buff', 0, t, 0, w1 * 2, 0.2, w1 * 2); b.cyl('lamp', 0, 2.7, 2.6, 0.3, 0.05, 1.1, 8);
  for (const s of [-1, 1]) { b.box('granite', 0, -1, s * 110, 12, 1.25, 66); b.box('red', 0, -1, s * 158, 78, 3.2, 20); b.box('buff', 0, 2.2, s * 158, 80, 0.3, 22); b.box('granite', s * 90, -1, 0, 26, 1.25, 14); }
  for (const a of circle(0, 0, 88, 60)) b.dome('hedge', a[0], 0, a[1], 2, 4.4, 8, 4);
};

// ---------- Others ----------
const court: Model = (b, f, g) => {
  const [x, z] = f.c; b.at(0, g(x, z), 0); const top = classic(b, f.o[0], { base: 3.6, floors: 2, floor: 4.8, holes: f.i, bay: 4.4, win: 2, chhajja: 1.8, plant: 14, skirt: 2 });
  const dx = 2373, dz = -1090; b.box('buff', dx, top - 1, dz, 30, 4.6, 26, 0.24); b.cyl('buff', dx, top + 3.4, dz, 10.4, 10.2, 2.8, 32); b.lathe('red', dx, top + 6.1, dz, [[9.6, 0], [12, 0], [12, 0.3], [9.6, 0.3]], 32); b.dome('cream', dx, top + 6.4, dz, 9.8, 6.3, 32, 8); b.cyl('bronze', dx, top + 12.7, dz, 0.5, 0, 1, 8);
  b.at(2366, g(x, z), -1075, 0.24 + Math.PI); portico(b, 0, 0, 44, 6, 3.6, 9, 12, [0, -1], 0.6); steps(b, 'red', 0, -6, 40, 10, 3.6, 7, 0, -1); b.at(0, 0, 0);
};
const courtExtension: Model = (b, f, g) => { const [x, z] = f.c; b.at(0, g(x, z), 0); modern(b, f.o[0], { floors: 7, floor: 3.9, wall: 'buff', base: 'red', bay: 4.4, win: 2.4, plant: 30, shades: 'red' }); };
const plainModern = (o: Modern & { portal?: [number, number, number, number, number] }): Model => (b, f, g) => {
  b.at(0, g(f.c[0], f.c[1]), 0); for (const r of f.o) modern(b, r, { ...o, holes: inHoles(r, f.i) });
  if (o.portal) { const [x, z, w, dx, dz] = o.portal, h = o.floors * (o.floor ?? 3.5) + 2.2; b.box('red', x, 0, z, dx ? 3 : w, h, dz ? 3 : w); b.box('dark', x + dx * 1.6, 0.4, z + dz * 1.6, dx ? 0.3 : w * 0.5, h * 0.52, dz ? 0.3 : w * 0.5); b.box('jali', x + dx * 1.6, h * 0.62, z + dz * 1.6, dx ? 0.3 : w * 0.72, h * 0.2, dz ? 0.3 : w * 0.72); b.box('red', x + dx * 6, 4.2, z + dz * 6, dx ? 11 : w * 1.3, 0.5, dz ? 11 : w * 1.3); }
};
const palace = (o: { dome: Pt; r: number; floors?: number; base?: number; wall?: MatKey; saucer?: boolean; porch?: [number, number, number, number, number]; chhatris?: Pt[] }): Model => (b, f, g) => {
  b.at(0, g(f.c[0], f.c[1]), 0); let top = 0; for (const r of f.o) top = classic(b, r, { base: o.base ?? 2.4, floors: o.floors ?? 2, floor: 4.6, holes: inHoles(r, f.i), bay: 4.2, win: 1.6, wall: o.wall ?? 'buff', skirt: 2, plant: 5, chhajja: 1.6 });
  const [x, z] = o.dome; b.cyl(o.wall ?? 'buff', x, top - 0.5, z, o.r * 1.12, o.r * 1.1, 3.4, 28); b.lathe('red', x, top + 2.9, z, [[o.r, 0], [o.r * 1.35, 0], [o.r * 1.35, 0.25], [o.r, 0.25]], 28); b.dome(o.saucer ? 'cream' : (o.wall ?? 'buff'), x, top + 3.1, z, o.r, o.r * (o.saucer ? 0.45 : 0.75), 28, 7); b.cyl('bronze', x, top + 3 + o.r * (o.saucer ? 0.45 : 0.75), z, 0.4, 0, 1.4, 8);
  if (o.porch) { const [px, pz, w, dx, dz] = o.porch; b.at(px, g(px, pz), pz, Math.atan2(dx, dz)); portico(b, 0, -1, w, 6, 1.2, 7.4, 6, [0, 1], 0.5); b.at(0, g(f.c[0], f.c[1]), 0); }
  for (const [i, k] of o.chhatris ?? []) b.chhatri(o.wall ?? 'buff', i, top, k, 4);
};
const museum: Model = (b, f, g) => {
  const [x, z] = f.c; b.at(0, g(x, z), 0); for (const r of f.o) { const top = modern(b, r, { floors: 3, floor: 5, wall: 'buff', bay: 5, win: 1.7, winH: 2, holes: inHoles(r, f.i), plant: 12 }); void top; }
  const [cx, cz] = [481, 177]; b.cap('lawn', circle(cx, cz, 13, 28), 0.3); for (const [i, k] of circle(cx, cz, 15, 26)) b.cyl('buff', i, 0.3, k, 0.45, 0.42, 13, 8);
  b.box('red', 424, 0, 190, 4, 17, 24); b.box('dark', 421.8, 0.5, 190, 0.3, 11, 14); for (let k = -2; k <= 2; k++) b.cyl('buff', 418, 0, 190 + k * 5, 0.7, 0.6, 12, 10); b.box('buff', 419, 12, 190, 7, 1.2, 25);
};
const archives: Model = (b, f, g) => {
  b.at(0, g(f.c[0], f.c[1]), 0); const top = classic(b, f.o[0], { base: 3.4, floors: 2, floor: 3.9, holes: inHoles(f.o[0], f.i), bay: 4.6, win: 1.5, skirt: 2, plant: 6, chhajja: 1.4 });
  b.box('buff', 317, top - 1, -184, 40, 4, 26); b.box('red', 317, top + 3, -184, 42, 0.3, 28); portico(b, 320, -158, 34, 6, 3.4, 7.6, 8, [0, 1], 0.6); steps(b, 'red', 320, -152, 30, 8, 3.4, 6, 0, 1); portico(b, 352, -182, 26, 5, 3.4, 7.6, 6, [1, 0], 0.55);
  for (const [i, k] of [[300, -160], [340, -160]]) { b.box('buff', i, top, k, 2.6, 5, 2.6); b.cyl('buff', i, top + 5, k, 1, 0.1, 2.4, 4); }
};
const krishi: Model = (b, f, g) => {
  b.at(0, g(f.c[0], f.c[1]), 0); modern(b, f.o[0], { floors: 5, floor: 3.5, wall: 'cream', base: 'red', shades: 'buff', bay: 3.8, plant: 14 });
  for (const z of [-322, -198]) b.chhatri('buff', -117, 18, z + (z < -260 ? 5 : -5), 6); b.box('red', -168, 0, -260, 3, 20, 14); b.box('jali', -169.7, 9, -260, 0.3, 7, 9);
};
const vigyan: Model = (b, f, g) => {
  b.at(0, g(f.c[0], f.c[1]), 0); modern(b, f.o[0], { floors: 3, floor: 4.9, wall: 'buff', base: 'red', bay: 5, win: 1.4, winH: 2.2, plant: 10 }); b.box('roof', 620, 15, 262, 50, 4, 52); b.dome('copper', 620, 19, 262, 20, 3, 28, 4);
  // The chaitya-arch entrance in green marble.
  const x = 617, z = 318.5; b.box('marble', x, 0, z, 26, 17, 2.6); const n = 14; for (let i = 0; i < n; i++) { const P = (k: number) => { const a = Math.PI - (k / n) * Math.PI; return [x + Math.cos(a) * 7.2 * (1 + 0.14 * Math.sin(a * 2) ** 2), 5.4 + Math.sin(a) * 8.6]; }, [x0, y0] = P(i), [x1, y1] = P(i + 1); b.quad('paneGlass', [x0, 0.4, z + 1.45], [x1, 0.4, z + 1.45], [x1, y1, z + 1.45], [x0, y0, z + 1.45], [0, 0, 1]); } b.box('red', x, 4.2, z + 7, 22, 0.5, 12);
};
const stadium: Model = (b, _f, g) => {
  const [x, z] = [2228, 2]; b.at(x, g(x, z), z); const o = roundRect(0, 0, 128, 196, 46, 8), rows = 9;
  // Terraces step down to a blue hockey pitch; the deeper stand faces the axis from the west.
  for (let k = 0; k < rows; k++) { const i = offset(o, -k * 3.2), j = offset(o, -(k + 1) * 3.2), y = 13 - k * 1.35; b.walls(k % 2 ? 'cream' : 'roof', j, y - 1.35, y, true); for (let q = 0; q < o.length; q++) { const n = (q + 1) % o.length; b.quad(k % 3 === 1 ? 'turf' : 'cream', [i[q][0], y, i[q][1]], [i[n][0], y, i[n][1]], [j[n][0], y, j[n][1]], [j[q][0], y, j[q][1]], [0, 1, 0]); } }
  b.facade(o, { y: 0, floors: 2, floor: 6.5, bay: 6.4, win: 3.6, winH: 4.4, wall: 'buff', depth: 1.4, minEdge: 4 }); b.band('red', o, 13, 13.3, 0.8, 0.4); b.cap('granite', offset(o, -28), 0.5); b.box('turf', 0, 0.5, 0, 60, 0.15, 96); for (const s of [-1, 1]) { b.box('marble', 0, 0.66, s * 45.6, 55, 0.03, 0.4); b.box('marble', s * 27.4, 0.66, 0, 0.4, 0.03, 91.4); } b.box('marble', 0, 0.66, 0, 55, 0.03, 0.4);
  b.box('metal', -60, 17, 0, 24, 0.5, 110); for (let k = -4; k <= 4; k++) b.box('dark', -70, 8, k * 12, 0.5, 9, 0.5); for (const [i, k] of [[-62, -92], [62, -92], [62, 92], [-62, 92]]) { b.cyl('dark', i, 0, k, 0.7, 0.4, 38, 8); b.box('lamp', i, 36, k, 5, 3.4, 1); }
  b.box('red', 0, 0, -99, 20, 17, 5); b.box('dark', 0, 0, -101.6, 10, 11, 0.3); b.at(0, 0, 0);
};

const N = 1 as const, S = -1 as const; // which way the entrance faces: 1 south, -1 north
export const MODELS: Record<string, Model> = {
  'rashtrapati-bhavan': rashtrapati, 'jaipur-column': jaipurColumn, 'north-block': secretariat(-1), 'south-block': secretariat(1),
  'samvidhan-sadan': oldParliament, 'new-parliament': newParliament, 'parliament-library': library,
  'seva-teerth': sevaTeerth, 'vice-presidents-enclave': vicePresident, 'pm-residence': pmResidence,
  'kartavya-bhavan-1': (b, f, g) => kartavya(b, f.c[0], f.c[1], 150, 115, g, { face: N, ry: 0 }),
  'kartavya-bhavan-2': (b, f, g) => kartavya(b, f.c[0], f.c[1], 150, 115, g, { face: N }),
  'kartavya-bhavan-3': (b, f, g) => kartavya(b, f.c[0], f.c[1], 150, 115, g, { face: N }),
  'kartavya-bhavan-4': (b, f, g) => kartavya(b, f.c[0], f.c[1], 148, 112, g, { face: N }),
  'kartavya-bhavan-5': (b, f, g) => kartavya(b, f.c[0], f.c[1], 148, 112, g, { face: N }),
  'kartavya-bhavan-6': (b, f, g) => kartavya(b, f.c[0], f.c[1], 120, 102, g, { face: S, court: [56, 40], canopy: 62 }),
  'kartavya-bhavan-7': (b, f, g) => kartavya(b, f.c[0], f.c[1], 120, 102, g, { face: S, court: [56, 40], canopy: 62 }),
  'kartavya-bhavan-8': (b, f, g) => kartavya(b, f.c[0], f.c[1], 90, 102, g, { face: S, court: [34, 40], canopy: 46 }),
  'kartavya-bhavan-9': (b, f, g) => kartavya(b, f.c[0], f.c[1], 148, 112, g, { face: S }),
  'kartavya-bhavan-10': (b, _f, g) => {
    kartavya(b, 1105, -218, 122, 46, g, { face: N, top: 27, court: [10, 6], atrium: false, canopy: 44 });
    // The rounded east end.
    b.at(1186, g(1186, -203), -203); const ring: Pt[] = [[-25, 15], [-25, -15], ...Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI; return [10 + Math.cos(a) * 15, Math.sin(a) * 15] as Pt; })];
    b.facade(ring, { y: 0, floors: 1, floor: 8, bay: 3.1, win: 1.2, winH: 5, sill: 1.5, wall: 'red', minEdge: 3, end: 0.8 }); b.facade(ring, { y: 8, floors: 3, floor: 4, bay: 4, win: 2.8, winH: 2.8, sill: 0.6, wall: 'buff', minEdge: 3, end: 0.7, depth: 0.9 }); b.band('red', ring, 20, 20.5, 1.6, 0.4); b.cap('roof', ring, 20.2); b.band('buff', ring, 20.5, 21.6, -1, 0.5); b.plant(offset(ring, -3), 20.2, [], 9); b.at(0, 0, 0);
  },
  'krishi-bhavan': krishi, 'shastri-bhavan': plainModern({ floors: 5, floor: 3.5, shades: 'buff', bay: 3.6, plant: 22, portal: [60, -227, 16, 0, 1] }), 'vigyan-bhavan': vigyan,
  'rail-bhavan': plainModern({ floors: 6, floor: 3.5, wall: 'buff', shades: 'red', bay: 3.8, plant: 14, portal: [-262, -232, 14, 1, 0] }), 'vayu-bhavan': plainModern({ floors: 5, floor: 3.5, wall: 'buff', shades: 'red', bay: 3.8, plant: 14, portal: [-262, 232, 14, 1, 0] }),
  'shram-shakti-bhavan': plainModern({ floors: 7, floor: 3.4, wall: 'cream', shades: 'cream', plant: 10 }),
  'jawaharlal-nehru-bhawan': plainModern({ floors: 5, floor: 4, wall: 'buff', bay: 4.6, win: 2.6, plant: 16, portal: [319, 222, 20, 1, 0] }), 'vanijya-bhawan': plainModern({ floors: 5, floor: 3.5, wall: 'buff', bay: 4.2, win: 3, plant: 22, glass: 'paneGlass', portal: [1095, 187, 18, 0, -1] }),
  'national-museum': museum, 'national-archives': archives,
  'hyderabad-house': palace({ dome: [1292, -305], r: 7.5, porch: [1291, -279, 20, 0, 1], chhatris: [[1246, -318], [1336, -318]] }), 'baroda-house': palace({ dome: [1543, -437], r: 6.5, porch: [1543, -408, 16, 0, 1] }),
  'jaipur-house': palace({ dome: [1961, 284], r: 8.5, wall: 'red', saucer: true, chhatris: [[1930, 292], [1992, 292]] }), 'patiala-house': palace({ dome: [1976, -300], r: 7, chhatris: [[1932, -302], [2018, -302]] }),
  'india-gate': indiaGate, 'india-gate-canopy': canopy, 'national-war-memorial': warMemorial, 'supreme-court': court, 'supreme-court-extension': courtExtension, 'national-stadium': stadium,
};
export function buildModel(id: string, fp: Footprint, g: Ground): Builder {
  const b = new Builder(); MODELS[id](b, { o: fp.o.map(pairs), i: fp.i.map(pairs), c: fp.c }, g); b.at(0, 0, 0); return b;
}
