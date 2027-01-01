// The Central Vista in 3D. Plans are real footprints in metres (data/generated/vista-site.json); the models, ground and
// materials live in ./vista/. This file owns the light, the camera, the labels, picking and the overview map.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeMaterials, offset as grow, pairs, type Pt } from './vista/kit';
import { buildModel, MODELS } from './vista/models';
import { buildGround, groundY, HILL, type City, type Site } from './vista/ground';

export interface Landmark { id: string; title: string; short: string; num?: string; group: string; phase: 'both' | 'plan' | 'today'; height: number }
export type Mode = 'plan' | 'today';
export interface VistaOptions {
  canvas: HTMLCanvasElement; labels: HTMLElement; maps: HTMLCanvasElement[]; landmarks: Landmark[]; site: string; city: string;
  onSelect: (id: string | null) => void; onProgress?: (done: number) => void; onMove?: (moved: boolean) => void;
  text?: () => DOMRect[]; // words laid on the sky, which the opening view keeps clear of the ground
  onCover?: (covered: boolean) => void; // the ground has risen behind those words, or dropped away again
}
export interface Vista { select(id: string | null): void; reset(): void; setMode(m: Mode): void; setGroup(g: string | null): void; zoom(by: number): void }

// Named from the full view. Everything else is named on hover, or once the camera comes close.
const NAMED = ['rashtrapati-bhavan', 'new-parliament', 'seva-teerth', 'india-gate', 'supreme-court'];
// Labels win space in this order.
const PRIORITY = ['rashtrapati-bhavan', 'new-parliament', 'india-gate', 'seva-teerth', 'kartavya-bhavan-1', 'kartavya-bhavan-2', 'kartavya-bhavan-3', 'north-block', 'south-block', 'kartavya-bhavan-4', 'kartavya-bhavan-5', 'kartavya-bhavan-6', 'kartavya-bhavan-7', 'kartavya-bhavan-8', 'kartavya-bhavan-9', 'kartavya-bhavan-10', 'krishi-bhavan', 'shastri-bhavan', 'vigyan-bhavan', 'national-war-memorial', 'samvidhan-sadan', 'kartavya-path', 'pm-residence', 'vice-presidents-enclave', 'supreme-court'];
// Where the camera stands to look at a building, as a direction from it. The rest are seen from the Kartavya Path side.
const VIEW: Record<string, [number, number, number]> = {
  'rashtrapati-bhavan': [1, 0.42, 0.42], 'north-block': [0.8, 0.5, 1], 'south-block': [0.8, 0.5, -1], 'samvidhan-sadan': [0.5, 0.62, 1], 'new-parliament': [-0.75, 0.62, 0.95],
  'seva-teerth': [-0.95, 0.55, -0.75], 'vice-presidents-enclave': [0.35, 0.7, 1], 'pm-residence': [0.55, 0.7, -1], 'india-gate': [-1, 0.24, 0.5], 'national-war-memorial': [-0.9, 0.62, 0.55], 'kartavya-path': [1, 0.3, 0.12],
  'national-stadium': [-1, 0.6, 0.5], 'supreme-court': [-0.35, 0.55, 1], 'national-museum': [-0.9, 0.55, -0.8], 'jawaharlal-nehru-bhawan': [0.8, 0.55, -0.9], 'rail-bhavan': [0.9, 0.55, 0.8], 'vayu-bhavan': [0.9, 0.55, -0.8],
};
export const GROUP_COLOR: Record<string, string> = { heritage: '#d9b48a', redeveloped: '#f08a4b', building: '#f08a4b', announced: '#eee7db', other: '#9aa3a9' };
// Rashtrapati Bhavan is named from below, which leaves its dome and the axis behind it clear.
const UNDER = 'rashtrapati-bhavan';
const SUN = new THREE.Vector3(-0.42, 0.5, 0.74).normalize();
const AXIS: Pt[] = [[-560, -13], [1425, -13], [1425, 13], [-560, 13]];

// One plain dusk colour for the sky, and the same colour for the air, so the far city fades into it without a line.
const SKY = 0x4d5866;
// What lights the stone is a fuller sky than the one on show.
const skyLight = (sun: THREE.Vector3) => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sun } },
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun;
    void main(){ vec3 n = normalize(d); float h = max(n.y, 0.0); vec3 low = vec3(0.47, 0.40, 0.34), mid = vec3(0.25, 0.32, 0.41), top = vec3(0.09, 0.17, 0.29);
      vec3 c = mix(low, mid, smoothstep(0.02, 0.26, h)); c = mix(c, top, smoothstep(0.18, 0.75, h)); float s = max(dot(n, normalize(vec3(sun.x, sun.y * 0.45, sun.z))), 0.0);
      c += vec3(0.5, 0.3, 0.14) * pow(s, 9.0) * 0.5 * smoothstep(0.0, 0.1, h); if (n.y < 0.0) c = mix(low, low * 0.8, smoothstep(0.05, 0.4, -n.y)); gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export async function mountVista(o: VistaOptions): Promise<Vista> {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = Math.min(innerWidth, innerHeight) < 700, maxRatio = Math.min(devicePixelRatio, 2);
  const [site, around] = (await Promise.all([o.site, o.city].map(async (u) => (await fetch(u)).json()))) as [Site, City];
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(maxRatio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.14;

  const scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 1500, 7000);
  const camera = new THREE.PerspectiveCamera(36, 1, 2, 12000);
  {
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), skyLight(SUN)));
    const gen = new THREE.PMREMGenerator(renderer), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; scene.environment = gen.fromScene(s, 0.02).texture; renderer.toneMapping = tone; gen.dispose();
    scene.environmentIntensity = 0.75;
  }
  const sun = new THREE.DirectionalLight(0xffd3a0, 3.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 2048 : 4096); sun.shadow.bias = -0.0006; scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xa9bccb, 0x7a6248, 0.7));

  // ---------- Buildings ----------
  const mats = makeMaterials(), groups: Record<string, THREE.Group> = {}, yielding = () => new Promise((r) => setTimeout(r)), ids = Object.keys(site.landmarks);
  const info = new Map(o.landmarks.map((l) => [l.id, l])), proxies: THREE.Mesh[] = [], anchors = new Map<string, THREE.Vector3>(), extent = new Map<string, number>(), rings = new Map<string, THREE.Mesh>();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], fp = site.landmarks[id], g = buildModel(id, fp, groundY).group(mats); g.name = id; g.userData.phase = info.get(id)?.phase ?? 'both'; groups[id] = g; scene.add(g);
    if (i % 4 === 3) { o.onProgress?.((i + 1) / (ids.length + 8)); await yielding(); }
  }
  const { root, trees } = buildGround(site, around, mats, phone); scene.add(root); o.onProgress?.(0.95); await yielding();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffa25e, transparent: true, opacity: 0.95, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false });
  for (const l of o.landmarks) {
    const fp = site.landmarks[l.id], rs = fp ? fp.o.map(pairs) : [AXIS], h = l.height || 1, all = rs.flat(), xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, y = groundY(x, z);
    anchors.set(l.id, fp ? new THREE.Vector3(x, y + h + 3, z) : new THREE.Vector3(395, 4, 0)); extent.set(l.id, fp ? Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) : 620);
    // Picking uses plain extrusions of the footprint, so it stays quick and forgiving.
    const p: number[] = [], r: number[] = [];
    for (const ring of rs) {
      const a = grow(ring, 2), v = a.map((q) => new THREE.Vector2(q[0], q[1])); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const k of t) p.push(a[k][0], y + h, a[k][1]);
      const i0 = grow(ring, 5), i1 = grow(ring, 7.4);
      for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; p.push(a[i][0], y - 2, a[i][1], a[j][0], y - 2, a[j][1], a[j][0], y + h, a[j][1], a[i][0], y - 2, a[i][1], a[j][0], y + h, a[j][1], a[i][0], y + h, a[i][1]); for (const q of [i0[i], i1[i], i1[j], i0[i], i1[j], i0[j]]) r.push(q[0], groundY(q[0], q[1]) + 0.6, q[1]); }
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const pm = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); pm.userData.id = l.id; pm.updateMatrixWorld(); proxies.push(pm);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(r, 3)); const rm = new THREE.Mesh(rg, ringMat); rm.visible = false; rm.renderOrder = 5; rings.set(l.id, rm); scene.add(rm);
  }
  scene.traverse((c) => { c.updateMatrix(); c.matrixAutoUpdate = false; }); sun.matrixAutoUpdate = sun.target.matrixAutoUpdate = true;

  // ---------- State ----------
  let mode: Mode = 'plan', group: string | null = null, hover: string | null = null, selected: string | null = null, dirty = true;
  const shown = (id: string) => { const p = info.get(id)?.phase ?? 'both'; return p === 'both' || p === mode; };
  const lit = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const paint = () => {
    for (const [id, g] of Object.entries(groups)) {
      const on = id === selected || id === hover; g.visible = shown(id);
      if (g.userData.on === on) continue; g.userData.on = on;
      for (const c of g.children as THREE.Mesh[]) {
        c.userData.base ??= c.material; const base = c.userData.base as THREE.MeshStandardMaterial; if (base.name === 'lamp') continue;
        if (!lit.has(base)) { const m = base.clone(); m.emissive.set(0xff9a50); m.emissiveIntensity = 0.07; lit.set(base, m); }
        c.material = on ? lit.get(base)! : base;
      }
    }
    for (const [id, r] of rings) r.visible = shown(id) && (id === selected || id === hover || (!!group && info.get(id)!.group === group));
    dirty = true;
  };

  // ---------- Camera ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const controls = new OrbitControls(camera, o.canvas); o.canvas.style.touchAction = 'pan-y';
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.maxPolarAngle = Math.PI * 0.485; controls.minDistance = 45; controls.screenSpacePanning = false; controls.zoomToCursor = !phone; controls.zoomSpeed = 0.8; controls.rotateSpeed = 0.7;
  const home = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let idle = true, fly: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t0: number; dur: number; lift: number } | null = null;
  const report = () => { if (!selected) o.onMove?.((fly?.to ?? camera.position).distanceTo(home.pos) > home.pos.distanceTo(home.target) * 0.06); };
  controls.addEventListener('change', () => { dirty = true; }); controls.addEventListener('start', () => { idle = false; if (fly) fly.dur = Math.min(fly.dur, performance.now() - fly.t0 + 160); }); controls.addEventListener('end', () => { report(); });
  // On touch a vertical swipe scrolls the page, so one finger only ever turns the scene and never tilts it.
  // Close to a building the view can drop to eye level; from further out it stays as high as the opening view.
  const away = () => { const k = Math.min(1, Math.max(0, (camera.position.distanceTo(controls.target) - 800) / Math.max(1, controls.maxDistance * 0.97 - 800))); return k * k * (3 - 2 * k); };
  const TILT = controls.maxPolarAngle, tilt = () => TILT - Math.max(0, TILT - Math.atan2(Math.hypot(home.pos.x - home.target.x, home.pos.z - home.target.z), home.pos.y) - 0.004) * away(); let held = false;
  const level = (on: boolean) => { const a = controls.getPolarAngle(); held = on; controls.minPolarAngle = on ? a : 0; controls.maxPolarAngle = on ? a : tilt(); };
  o.canvas.addEventListener('pointerdown', (e) => level(e.pointerType === 'touch'), true);
  let pull = 0, pullAt = 0, lastWheel = 0, lets = false; const grip = new THREE.Vector3();
  // Scales a flight's landing point, so a zoom during a flight adds to it instead of stopping it half way.
  const stretch = (by: number) => { if (!fly) return; const a = fly.to.clone().sub(fly.tTo); a.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, a.length() * by))); fly.to = fly.tTo.clone().add(a); };
  o.canvas.parentElement!.addEventListener('wheel', (e) => {
    const pinch = e.ctrlKey, now = performance.now(), fresh = now - lastWheel > 260, d = (fly?.to ?? camera.position).distanceTo(fly?.tTo ?? controls.target); lastWheel = now; e.stopPropagation();
    // At the widest view there is nothing left to zoom out to, so a new scroll down moves the page on, and a scroll up brings it back.
    if (fresh) lets = !pinch && ((e.deltaY > 0 && !selected && d > controls.maxDistance * 0.985) || (e.deltaY < 0 && o.canvas.getBoundingClientRect().top < -4));
    if (lets) return; e.preventDefault();
    const step = Math.max(-0.5, Math.min(0.5, e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1) * (pinch ? 0.012 : 0.0016))); idle = false;
    if (fly) { stretch(Math.exp(step)); return; }
    const r = o.canvas.getBoundingClientRect(), t = controls.target; ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    const y = ray.ray.direction.y, reach = y < -0.01 ? (t.y - ray.ray.origin.y) / y : Infinity, D = camera.position.distanceTo(t); if (reach < D * 2.2) grip.copy(ray.ray.origin).addScaledVector(ray.ray.direction, reach); else grip.copy(t);
    if (!pull) pullAt = now - 16; pull = Math.max(-2.2, Math.min(2.2, pull + step)); dirty = true;
  }, { passive: false, capture: true });
  function flyTo(pos: THREE.Vector3, target: THREE.Vector3) {
    level(false); pull = 0; dirty = true; if (reduce) { camera.position.copy(pos); controls.target.copy(target); return; }
    const far = camera.position.distanceTo(pos); fly = { from: camera.position.clone(), to: pos, tFrom: controls.target.clone(), tTo: target, t0: performance.now(), dur: Math.min(2400, 1000 + far * 0.5), lift: Math.min(260, far * 0.14) };
  }
  function select(id: string | null) {
    if (id && !shown(id)) setMode(info.get(id)!.phase as Mode);
    selected = id; idle = false; for (const [k, el] of labelEls) el.classList.toggle('on', k === id); paint();
    if (id) {
      const a = anchors.get(id)!, h = info.get(id)!.height, target = new THREE.Vector3(a.x, groundY(a.x, a.z) + h * 0.35, a.z), v = VIEW[id] ?? [0.55, 0.55, a.z < 0 ? 1 : -1], dir = new THREE.Vector3(...v).normalize();
      const narrow = o.canvas.clientWidth / o.canvas.clientHeight, fit = narrow < 1 ? 1.5 / Math.max(0.62, narrow) : 1.6;
      flyTo(target.clone().addScaledVector(dir, Math.max(95, extent.get(id)! * fit + h)), target);
    } else flyTo(home.pos.clone(), home.target.clone());
    o.onSelect(id);
  }
  function setMode(m: Mode) { if (m === mode) return; mode = m; paint(); shadowAt.radius = 0; if (selected && !shown(selected)) select(null); }

  // ---------- Labels ----------
  interface Tag { el: HTMLButtonElement; nw: number; nh: number; bw: number; dy: number; named: boolean }
  const tags = new Map<string, Tag>(), labelEls = new Map<string, HTMLButtonElement>();
  for (const l of o.landmarks) {
    const b = document.createElement('button'), name = document.createElement('span'); b.type = 'button'; b.className = 'vista-label'; b.dataset.id = l.id; b.dataset.group = l.group; b.tabIndex = -1; b.setAttribute('aria-label', l.title);
    name.className = 'name'; name.textContent = l.short; b.append(name); if (l.num) { const n = document.createElement('span'); n.className = 'num'; n.textContent = l.num; b.append(n); }
    b.addEventListener('click', () => { if (l.id !== selected) select(l.id); });
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = l.id; paint(); } }); b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && hover === l.id) { hover = null; paint(); } });
    o.labels.appendChild(b); labelEls.set(l.id, b); tags.set(l.id, { el: b, nw: 0, nh: 0, bw: 0, dy: 0, named: false });
  }
  // Sizes are read once, and again when the type or the width changes, so moving the camera never forces a layout.
  const measure = () => {
    for (const t of tags.values()) { t.el.classList.remove('named'); t.named = false; } for (const t of tags.values()) t.bw = t.el.offsetWidth;
    for (const t of tags.values()) t.el.classList.add('named'); for (const t of tags.values()) { t.nw = t.el.offsetWidth; t.nh = t.el.offsetHeight; t.named = true; } dirty = true;
  };
  document.fonts?.ready.then(measure);

  // ---------- Pointer ----------
  // A tap is a short press that barely moves; anything else is the visitor turning the scene.
  // Hover only means something with a mouse: on touch it would leave a building lit after the finger lifts.
  const pick = (e: PointerEvent) => {
    const r = o.canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    return (ray.intersectObjects(proxies.filter((p) => shown(p.userData.id)), false)[0]?.object.userData.id as string) ?? null;
  };
  let down: { id: number; x: number; y: number; t: number } | null = null, multi = false; const touching = new Set<number>();
  o.canvas.addEventListener('pointerdown', (e) => { touching.add(e.pointerId); if (touching.size > 1) multi = true; if (e.isPrimary) { down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; multi = touching.size > 1; } });
  o.canvas.addEventListener('pointercancel', (e) => { touching.delete(e.pointerId); down = null; });
  o.canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const id = pick(e); if (id !== hover) { hover = id; paint(); o.canvas.style.cursor = id ? 'pointer' : 'grab'; } });
  o.canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && hover) { hover = null; paint(); } });
  o.canvas.addEventListener('pointerup', (e) => {
    touching.delete(e.pointerId); const d = down; down = null; if (!d || d.id !== e.pointerId || multi || e.button > 0) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > (e.pointerType === 'mouse' ? 5 : 12) || performance.now() - d.t > 500) return;
    // Tapping empty ground only closes an open building; it never jumps the camera otherwise.
    const id = pick(e); if (id) { if (id !== selected) select(id); } else if (selected) { selected = null; for (const el of labelEls.values()) el.classList.remove('on'); paint(); o.onSelect(null); }
  });

  // ---------- Framing ----------
  // The opening view stands behind Rashtrapati Bhavan and looks down Kartavya Path to India Gate. The horizon sits just under
  // the words, Rashtrapati Bhavan near the bottom. The view is shifted like a lens: sideways to leave room for the words or an
  // open panel on wide screens, and down from afar, so the camera can turn about the middle of the axis.
  const AXIS_X = -860, RB_X = -1465; let wide = false, off = 0, drop = 0, shiftAt = '', covered = false;
  const shift = () => { const w = o.canvas.clientWidth, h = o.canvas.clientHeight, y = drop * h * away(), k = [w, h, off, Math.round(y * 4)].join(); if (k === shiftAt) return; shiftAt = k; camera.setViewOffset(w, h, -w * off, -y, w, h); dirty = true; };
  const words = () => { const c0 = o.canvas.getBoundingClientRect(), b = wide ? (o.text?.() ?? []).filter((r) => r.width).map((r) => r.bottom - c0.top) : []; return b.length ? Math.max(...b) : 0; };
  let foot = 0; // where the words end, measured while they are on show
  function frame() {
    const h = o.canvas.clientHeight, half = Math.tan((camera.fov * Math.PI) / 360), y = wide ? 285 : 370; foot = words() || foot;
    const sky = wide ? Math.min(0.56, Math.max(0.3, (foot - 6) / h)) : 0.15, rise = (x: number) => { const p = Math.atan(y / (AXIS_X - x)), a = Math.atan((y - HILL - 15) / (RB_X - x)); return (Math.tan(a - p) + Math.tan(p)) / (2 * half); };
    let lo = RB_X - 6000, hi = RB_X - 120; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (rise(m) > 0.79 - sky) hi = m; else lo = m; }
    home.pos.set(lo, y, 0); home.target.set(AXIS_X, 0, 0); drop = sky - 0.5 + y / (AXIS_X - lo) / (2 * half);
  }
  const size = () => {
    const w = o.canvas.clientWidth, h = o.canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h * 0.9 ? 46 : 36; wide = innerWidth >= 1000; off = wide ? 0.17 : 0; frame();
    controls.maxDistance = home.pos.distanceTo(home.target) + 1;
    if (!selected && !fly && idle) { camera.position.copy(home.pos); controls.target.copy(home.target); }
    shiftAt = ''; shift(); camera.updateProjectionMatrix(); measure(); dirty = true;
  };

  // ---------- Overview map ----------
  const B = [-1760, -760, 2000, 620];
  const plans = o.maps.map((map) => {
    const mc = map.getContext('2d')!; let mapBase: HTMLCanvasElement | null = null, mapKey = '', ms = 1;
    const mx = (x: number) => (x - B[0]) * ms, mz = (z: number) => (z - B[1]) * ms;
    const trace = (g: CanvasRenderingContext2D, p: Pt[]) => { g.beginPath(); for (const [x, z] of p) g.lineTo(mx(x), mz(z)); g.closePath(); };
    function sizeMap() {
      const w = map.clientWidth; if (!w) return; const r = Math.min(devicePixelRatio, 2); ms = (w * r) / (B[2] - B[0]); map.width = w * r; map.height = (B[3] - B[1]) * ms; mapBase = null; mapKey = '';
    }
    function drawMap() {
      // The small plan in a panel steps aside for the few buildings that stand beyond its edge.
      if (map.dataset.locator !== undefined && selected && map.parentElement) { const c = site.landmarks[selected]?.c; map.parentElement.hidden = !!c && (c[0] < B[0] || c[0] > B[2] || c[1] < B[1] || c[1] > B[3]); }
      if (!map.width || !map.clientWidth) return;
      const key = [selected, hover, mode, group, camera.position.x | 0, camera.position.z | 0, controls.target.x | 0, controls.target.z | 0].join(); if (key === mapKey) return; mapKey = key;
      if (!mapBase) {
        mapBase = document.createElement('canvas'); mapBase.width = map.width; mapBase.height = map.height; const g = mapBase.getContext('2d')!; g.lineCap = g.lineJoin = 'round';
        g.fillStyle = 'rgba(95,125,70,0.34)'; for (const r of [...site.park, ...site.lawn, ...site.wood]) { trace(g, pairs(r)); g.fill(); } g.fillStyle = 'rgba(92,160,170,0.6)'; for (const r of site.water) { trace(g, pairs(r)); g.fill(); }
        g.strokeStyle = 'rgba(238,231,219,0.2)'; for (const [w, k, a] of site.roads) { if (k > 1) continue; g.beginPath(); for (const [x, z] of pairs(a)) g.lineTo(mx(x), mz(z)); g.lineWidth = Math.max(0.8, w * ms); if (k === 0) g.strokeStyle = 'rgba(240,190,140,0.6)'; g.stroke(); g.strokeStyle = 'rgba(238,231,219,0.2)'; }
      }
      mc.clearRect(0, 0, map.width, map.height); mc.drawImage(mapBase, 0, 0); const dpr = map.width / map.clientWidth;
      for (const l of o.landmarks) {
        const fp = site.landmarks[l.id]; if (!fp || !shown(l.id)) continue; const on = l.id === selected || l.id === hover, dim = !!group && l.group !== group;
        mc.globalAlpha = dim ? 0.25 : 1; for (const r of fp.o) { trace(mc, pairs(r)); mc.fillStyle = on ? '#fff3df' : GROUP_COLOR[l.group]; mc.strokeStyle = mc.fillStyle; if ((l.group === 'announced' || l.group === 'building') && !on) { mc.fillStyle = l.group === 'building' ? 'rgba(240,138,75,0.4)' : 'rgba(238,231,219,0.08)'; mc.fill(); mc.lineWidth = dpr * 1.2; if (l.group === 'announced') mc.setLineDash([2.5 * dpr, 1.5 * dpr]); mc.stroke(); mc.setLineDash([]); } else mc.fill(); }
        if (l.id === selected) { mc.strokeStyle = '#f08a4b'; mc.lineWidth = 2 * dpr; const pad = 5 * dpr; mc.strokeRect(mx(fp.c[0] - fp.size[0] / 2) - pad, mz(fp.c[1] - fp.size[1] / 2) - pad, fp.size[0] * ms + pad * 2, fp.size[1] * ms + pad * 2); }
      }
      mc.globalAlpha = 1;
      // The camera's position and what it is looking at.
      const cx = Math.min(map.width - 5 * dpr, Math.max(5 * dpr, mx(camera.position.x))), cz = Math.min(map.height - 5 * dpr, Math.max(5 * dpr, mz(camera.position.z)));
      mc.strokeStyle = 'rgba(255,255,255,0.55)'; mc.lineWidth = dpr; mc.beginPath(); mc.moveTo(cx, cz); mc.lineTo(mx(controls.target.x), mz(controls.target.z)); mc.stroke(); mc.fillStyle = '#fff'; mc.beginPath(); mc.arc(cx, cz, 3 * dpr, 0, 7); mc.fill();
    }
    const mapPick = (e: MouseEvent) => {
      const r = map.getBoundingClientRect(), k = (B[2] - B[0]) / r.width, x = B[0] + (e.clientX - r.left) * k, z = B[1] + (e.clientY - r.top) * k; let best: string | null = null, d = 60 * (phone ? 2 : 1);
      for (const l of o.landmarks) { const fp = site.landmarks[l.id]; if (!fp || !shown(l.id)) continue; const q = Math.hypot(Math.max(0, Math.abs(x - fp.c[0]) - fp.size[0] / 2), Math.max(0, Math.abs(z - fp.c[1]) - fp.size[1] / 2)); if (q < d) { d = q; best = l.id; } } return best;
    };
    map.addEventListener('click', (e) => { const id = mapPick(e); if (id && id !== selected) select(id); });
    map.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const id = mapPick(e); map.style.cursor = id ? 'pointer' : 'default'; map.title = id ? info.get(id)!.title : ''; if (id !== hover) { hover = id; paint(); } });
    map.addEventListener('pointerleave', () => { if (hover) { hover = null; paint(); } });
    new ResizeObserver(() => { sizeMap(); dirty = true; }).observe(map);
    return drawMap;
  });

  // ---------- Loop ----------
  // One shadow map covers whatever the camera is looking at, and is redrawn only when that changes.
  const shadowAt = { x: 0, z: 0, radius: 0 };
  function fitShadow() {
    const d = camera.position.distanceTo(controls.target), r = Math.min(2300, Math.max(210, d * 1.15)), t = controls.target;
    if (shadowAt.radius && r < shadowAt.radius * 1.2 && r > shadowAt.radius * 0.62 && Math.hypot(t.x - shadowAt.x, t.z - shadowAt.z) < shadowAt.radius * 0.3) return;
    Object.assign(shadowAt, { x: t.x, z: t.z, radius: r }); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 10; c.far = r * 2 + 1400; c.updateProjectionMatrix();
    sun.target.position.set(t.x, 0, t.z); sun.position.copy(sun.target.position).addScaledVector(SUN, r + 700); sun.shadow.normalBias = r / 900; sun.shadow.radius = r > 900 ? 1.5 : 3; renderer.shadowMap.needsUpdate = true;
  }
  new ResizeObserver(size).observe(o.canvas); size();
  let visible = true; new IntersectionObserver(([e]) => { visible = e.isIntersecting; dirty = true; }).observe(o.canvas);
  paint();

  const v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  let ratio = maxRatio, slow = 0, last = 0, still = 0;
  function labels() {
    const w = o.canvas.clientWidth, h = o.canvas.clientHeight, c0 = o.canvas.getBoundingClientRect(), placed: { l: number; t: number; r: number; b: number }[] = [];
    for (const el of o.canvas.closest('.hero')?.querySelectorAll<HTMLElement>('[data-vista-avoid]') ?? []) { const r = el.getBoundingClientRect(); if ((!covered || selected) && r.width && r.top < c0.bottom && r.bottom > c0.top) placed.push({ l: r.left - c0.left, t: r.top - c0.top, r: r.right - c0.left, b: r.bottom - c0.top }); }
    const rank = (id: string) => { if (id === selected || id === hover) return -1; const n = NAMED.indexOf(id); if (n >= 0) return n; const k = PRIORITY.indexOf(id); return k < 0 ? 99 : 10 + k; }, hits = (r: { l: number; t: number; r: number; b: number }) => placed.some((p) => r.l < p.r && r.r > p.l && r.t < p.b && r.b > p.t);
    const list = [...tags].sort((a, b) => rank(a[0]) - rank(b[0])), at = new Map<string, { x: number; y: number; nx: number; ny: number; top: number; under?: boolean; end: number; near: boolean; roof: boolean }>(); let names = 0;
    for (const [id] of list) {
      const a = anchors.get(id)!; v.copy(a).project(camera); if (!shown(id) || v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 1) continue;
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, fp = site.landmarks[id]; let top = y, end = y, l = x, rt = x, lo = y;
      // A name sits just above the highest point its building reaches on screen, so it never covers the building.
      if (fp) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a.x + (i * fp.size[0]) / 2, a.y, a.z + (j * fp.size[1]) / 2).project(camera); if (v.z > 1) continue; const X = ((v.x + 1) / 2) * w, Y = ((1 - v.y) / 2) * h; top = Math.min(top, Y); lo = Math.max(lo, Y); l = Math.min(l, X); rt = Math.max(rt, X); v.set(a.x + (i * fp.size[0]) / 2, groundY(a.x, a.z), a.z + (j * fp.size[1]) / 2).project(camera); if (v.z < 1) end = Math.max(end, ((1 - v.y) / 2) * h); }
      at.set(id, { x, y, nx: x, ny: y, top: Math.max(top, y - h * 0.3), end, near: a.distanceTo(camera.position) < 850, roof: rt - l > 30 && lo - top > 20 });
    }
    // Numbers hold their place on the roofs first, and names then fit around them. A roof seen too small or too flat to carry
    // its number goes without one until the camera comes closer.
    const nums = [...at].filter(([id, p]) => tags.get(id)!.bw && p.roof).map(([, p]) => p), gap = (tags.get('kartavya-bhavan-1')?.bw ?? 24) + 2;
    for (let n = 0; n < 6; n++) for (let i = 0; i < nums.length; i++) for (let j = 0; j < i; j++) {
      const a = nums[i], b = nums[j], dx = a.nx - b.nx, dy = a.ny - b.ny; if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue;
      if (gap - Math.abs(dx) < gap - Math.abs(dy)) { const k = ((gap - Math.abs(dx)) / 2) * (dx < 0 ? -1 : 1); a.nx += k; b.nx -= k; } else { const k = ((gap - Math.abs(dy)) / 2) * (dy < 0 ? -1 : 1); a.ny += k; b.ny -= k; }
    }
    for (const [id, p] of at) { const t = tags.get(id)!; if (t.bw && p.roof && id !== selected && id !== hover) placed.push({ l: p.nx - 13, t: p.ny - 13, r: p.nx + 13, b: p.ny + 13 }); }
    for (const [id, t] of list) {
      const p = at.get(id), force = id === hover || id === selected, other = !!group && info.get(id)!.group !== group; let named = false, dy = 0;
      if (p && t.bw) named = id === hover && id !== selected;
      else if (p && id !== selected && (force || (!other && names < (phone ? 5 : 9) && (NAMED.includes(id) || p.near || !!group)))) {
        // A name that is already up stays put while the pointer is on it.
        const under = id === UNDER && camera.position.x < anchors.get(id)!.x && p.end + t.nh + 14 < h; p.under = under; if (under) p.top = p.end + t.nh + 18;
        for (const d of force && t.named ? [t.dy, 0] : [0, -t.nh - 6]) {
          const cx = Math.min(w - t.nw / 2 - 6, Math.max(t.nw / 2 + 6, p.x)), r = { l: cx - t.nw / 2 - 4, t: p.top - 8 + d - t.nh - 4, r: cx + t.nw / 2 + 4, b: p.top - 8 + d + 4 };
          if (r.l >= 0 && r.r <= w && r.t >= 0 && !hits(r)) { named = true; dy = d; placed.push(r); break; }
        }
        if (!named && force) named = true; if (named) names++;
      }
      const number = !!p && !named && !!t.bw && !other && (p.roof || id === selected), el = t.el; if (named !== t.named) { el.classList.toggle('named', named); t.named = named; } t.dy = dy;
      el.style.visibility = named || number ? 'visible' : 'hidden'; el.classList.toggle('hot', id === hover); if (!p) continue;
      // A Kartavya Bhavan keeps to its roof: its number, or its name in the same place while the pointer is on it.
      if (named && !t.bw) { const y = Math.max(t.nh + 2, p.top - 8 + dy), x = Math.min(w - t.nw / 2 - 6, Math.max(t.nw / 2 + 6, p.x)); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; el.style.setProperty('--stem', `${p.under ? 0 : Math.max(0, Math.round(p.top - y))}px`); el.style.setProperty('--at', `${Math.round(t.nw / 2 + p.x - x)}px`); }
      else el.style.transform = `translate(${p.nx.toFixed(1)}px, ${p.ny.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }
  const tick = (now: number) => {
    requestAnimationFrame(tick); if (!visible) { last = 0; return; }
    if (fly) {
      const f = fly, k = Math.min(1, (now - f.t0) / f.dur), e = ease(Math.max(0, k)); camera.position.lerpVectors(f.from, f.to, e); camera.position.y += Math.sin(e * Math.PI) * f.lift; controls.target.lerpVectors(f.tFrom, f.tTo, e); if (k >= 1) fly = null; dirty = true;
    }
    if (pull) {
      // Every step scales the view about the point under the cursor, so zooming feels the same wherever the camera is.
      const k = Math.abs(pull) < 0.004 ? pull : pull * Math.min(1, (now - pullAt) / 70); pull -= k; pullAt = now;
      const t = controls.target, d = camera.position.distanceTo(t), f = Math.min(controls.maxDistance / d, Math.max(controls.minDistance / d, Math.exp(k))); camera.position.sub(grip).multiplyScalar(f).add(grip); t.sub(grip).multiplyScalar(f).add(grip); dirty = true;
      if (Math.abs(f - Math.exp(k)) > 1e-6) pull = 0; if (!pull) report();
    }
    // The further out, the closer the view is held to the middle of the axis, so nobody reaches the edge of the map.
    const t = controls.target; t.y = Math.min(70, Math.max(0, t.y));
    if (!fly) { const k = 1 - away(), h = home.target, x = Math.min(h.x + (2650 - h.x) * k, Math.max(h.x + (-1600 - h.x) * k, t.x)) - t.x, z = Math.min(h.z + (700 - h.z) * k, Math.max(h.z + (-1200 - h.z) * k, t.z)) - t.z; if (Math.abs(x) + Math.abs(z) > 0.01) { t.x += x; t.z += z; camera.position.x += x; camera.position.z += z; dirty = true; } }
    if (!held) controls.maxPolarAngle = fly ? TILT : tilt();
    controls.update(); const floor = groundY(camera.position.x, camera.position.z) + 5; if (camera.position.y < floor) { camera.position.y = floor; camera.lookAt(t); }
    if (!dirty) {
      // At rest: bring back full sharpness once, then stop drawing.
      last = 0; if (still === 0) still = now; if (ratio < maxRatio && now - still > 220) { ratio = maxRatio; renderer.setPixelRatio(ratio); renderer.setSize(o.canvas.clientWidth, o.canvas.clientHeight, false); dirty = true; slow = -30; } else return;
    } else if (ratio < maxRatio || last) {
      still = 0; if (last) slow = now - last > 30 && now - last < 250 ? slow + 1 : Math.max(Math.min(slow, 0), slow - 0.5);
      if (slow > 10 && ratio > 1) { ratio = Math.max(1, ratio - 0.35); renderer.setPixelRatio(ratio); renderer.setSize(o.canvas.clientWidth, o.canvas.clientHeight, false); slow = 0; }
    }
    last = now; dirty = false;
    const d = camera.position.distanceTo(t), near = Math.max(1.5, Math.min(60, d * 0.02)); if (Math.abs(near - camera.near) > near * 0.1) { camera.near = near; camera.updateProjectionMatrix(); }
    shift(); if (wide && foot && !selected) { const p = Math.asin(Math.min(1, Math.max(-1, (camera.position.y - t.y) / d))), h = o.canvas.clientHeight, line = h * (0.5 + drop * away()) - (h / 2) * (Math.tan(p) / Math.tan((camera.fov * Math.PI) / 360)), c = line < foot - 40; if (c !== covered) { covered = c; o.onCover?.(c); } }
    if (trees.lod(camera.position)) renderer.shadowMap.needsUpdate = true;
    fitShadow(); renderer.render(scene, camera); labels(); for (const draw of plans) draw();
  };
  requestAnimationFrame(tick); o.onProgress?.(1);
  const api: Vista = {
    select, reset: () => select(null), setMode, setGroup(g) { group = g; paint(); },
    zoom(by) { idle = false; if (fly) stretch(by); else { const a = camera.position.clone().sub(controls.target); a.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, a.length() * by))); flyTo(controls.target.clone().add(a), controls.target.clone()); fly && ((fly as { dur: number; lift: number }).dur = 420, (fly as { lift: number }).lift = 0); } report(); },
  };
  if (import.meta.env.DEV) Object.assign(window, { __vista: { api, camera, controls, renderer, scene, missing: ids.filter((i) => !MODELS[i]), stop() { idle = false; fly = null; },
    sheet(views: number[][], cols: number, W = 1440, H = 860) {
      const c = document.createElement('canvas'), w = W / cols, h = H / Math.ceil(views.length / cols); c.width = W; c.height = H; c.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;z-index:9999`; const g = c.getContext('2d')!; idle = false; fly = null;
      views.forEach((v, i) => { camera.aspect = w / h; camera.near = 2; camera.updateProjectionMatrix(); camera.position.set(v[0], v[1], v[2]); controls.target.set(v[3], v[4], v[5]); camera.lookAt(controls.target); camera.updateMatrixWorld(); trees.lod(camera.position); shadowAt.radius = 0; fitShadow(); renderer.shadowMap.needsUpdate = true; renderer.setSize(w * 2, h * 2, false); renderer.render(scene, camera); g.drawImage(o.canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h); });
      document.getElementById('sheet')?.remove(); c.id = 'sheet'; document.body.append(c); size();
    }, look(x: number, y: number, z: number, tx: number, ty: number, tz: number) { idle = false; fly = null; camera.position.set(x, y, z); controls.target.set(tx, ty, tz); dirty = true; } } });
  return api;
}
