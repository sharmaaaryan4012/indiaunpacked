// What fingers and mice do on the scene, kept apart from what the camera does with it.
//   Trackpad: two fingers move, pinch zooms, Shift or Option with two fingers turns.   Mouse: drag moves, wheel zooms, right-drag turns.
//   Phone: two fingers, or one sideways, move; pinch zooms; twist turns. One finger up or down always scrolls the page.
export interface Rig {
  move(dx: number, dy: number, x: number, y: number): number; // screen pixels the ground should follow; returns the share it could
  turn(across: number, up: number): void; // radians
  hold(x: number, y: number): void; // the point a zoom closes in on, fixed for as long as the gesture lasts
  zoom(by: number, eased: boolean): void; // natural log of the change in distance
  widest(): boolean; tap(x: number, y: number, touch: boolean): void; stop(): void; glide(vx: number, vy: number, x: number, y: number): void; done(): void;
}
// A trackpad starts a swipe with a pixel or two, moves sideways as well, and reports whole pixels. A mouse wheel jumps by a
// notch: 120 on Windows and Linux, 4.0002 and its multiples on a Mac.
const isPad = (e: WheelEvent) => { const w = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY, y = Math.abs(e.deltaY); return e.deltaMode === 0 && (e.deltaX !== 0 || y < 4 || (Number.isInteger(y) && (w === undefined ? y < 50 : Math.abs(w + 3 * e.deltaY) < 1))); };

export function listen(stage: HTMLElement, canvas: HTMLElement, rig: Rig) {
  stage.style.touchAction = 'pan-y'; canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab';

  // ---------- Wheel and trackpad ----------
  let mode: 'page' | 'move' | 'zoom' | 'turn' = 'move', last = 0, stuck = 0, ended = 0, hx = 0, hy = 0;
  stage.addEventListener('wheel', (e) => {
    const now = performance.now(), fresh = now - last > 240, unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit, was = mode; last = now;
    if (e.ctrlKey) mode = 'zoom';
    else if (fresh || was === 'zoom' && isPad(e)) {
      // One gesture does one thing from start to end. A swipe the scene cannot follow belongs to the page, so the story is
      // always one swipe away from the widest view, and a page that has been scrolled stays in charge until it is back.
      const pad = isPad(e), down = dy > 0 && dy > Math.abs(dx);
      if (stage.getBoundingClientRect().top < -4) mode = 'page'; else if (e.shiftKey || e.altKey) mode = 'turn';
      else if (pad) mode = down && rig.move(0, 0, e.clientX, e.clientY) < 0.15 ? 'page' : 'move'; else mode = down && rig.widest() ? 'page' : 'zoom';
      stuck = 0;
    }
    if (mode === 'page') return; e.preventDefault(); rig.stop();
    if (mode === 'zoom') { if (fresh || was !== 'zoom' || Math.hypot(e.clientX - hx, e.clientY - hy) > 24) { hx = e.clientX; hy = e.clientY; rig.hold(hx, hy); } rig.zoom(Math.max(-0.5, Math.min(0.5, dy * (e.ctrlKey ? 0.012 : 0.0016))), true); }
    else if (mode === 'turn') rig.turn(dx * 0.004, e.shiftKey ? 0 : -dy * 0.003);
    else if (rig.move(-dx, -dy, e.clientX, e.clientY) < 0.15 && dy > 0) { stuck += dy; if (stuck > 700) mode = 'page'; } else stuck = 0;
    clearTimeout(ended); ended = window.setTimeout(() => rig.done(), 180);
  }, { passive: false });
  // Safari reports a trackpad pinch and twist as its own gesture.
  let scale = 1, spin = 0; type G = UIEvent & { scale: number; rotation: number; clientX: number; clientY: number };
  stage.addEventListener('gesturestart', (e) => { e.preventDefault(); if (at.size) return; const g = e as G; scale = 1; spin = 0; rig.stop(); rig.hold(g.clientX, g.clientY); });
  stage.addEventListener('gesturechange', (e) => { e.preventDefault(); if (at.size) return; const g = e as G; rig.zoom(Math.log(scale / g.scale), false); rig.turn(((spin - g.rotation) * Math.PI) / 180, 0); scale = g.scale; spin = g.rotation; });
  stage.addEventListener('gestureend', (e) => { e.preventDefault(); rig.done(); });

  // ---------- Mouse drag and touch ----------
  const at = new Map<number, { x: number; y: number }>(); let start = { x: 0, y: 0, t: 0 }, dragging = false, many = false, turning = false, twist = 0, twisting = false, vx = 0, vy = 0, vt = 0;
  const pair = () => { const [a, b] = [...at.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x) }; };
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 1) return; rig.stop(); at.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (at.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now() }; dragging = many = twisting = false; twist = vx = vy = 0; turning = e.button === 2 || e.shiftKey || e.altKey; }
    if (at.size === 2) { many = true; const p = pair(); rig.hold(p.x, p.y); for (const id of at.keys()) stage.setPointerCapture(id); }
  });
  stage.addEventListener('pointermove', (e) => {
    const p = at.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (at.size === 2) {
      const a = pair(); p.x = e.clientX; p.y = e.clientY; const b = pair(); let r = b.a - a.a; if (r > Math.PI) r -= 2 * Math.PI; if (r < -Math.PI) r += 2 * Math.PI;
      rig.move(b.x - a.x, b.y - a.y, b.x, b.y); rig.zoom(Math.log(a.d / b.d), false); twist += r; if (Math.abs(twist) > 0.16) twisting = true; if (twisting) rig.turn(-r, 0); return;
    }
    if (at.size > 2) { p.x = e.clientX; p.y = e.clientY; return; }
    if (!dragging) { if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < (e.pointerType === 'mouse' ? 5 : 10)) return; dragging = true; stage.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; }
    p.x = e.clientX; p.y = e.clientY; if (turning) { rig.turn(-dx * 0.005, dy * 0.004); return; }
    rig.move(dx, dy, e.clientX, e.clientY); const now = performance.now(), k = Math.min(1, (now - vt) / 60), t = Math.max(8, now - vt); vx += (dx / t - vx) * k; vy += (dy / t - vy) * k; vt = now;
  });
  const up = (e: PointerEvent) => {
    if (!at.delete(e.pointerId)) return; canvas.style.cursor = 'grab'; const moved = dragging || many;
    if (e.type === 'pointerup' && !moved && e.button === 0 && performance.now() - start.t < 500 && e.target === canvas) rig.tap(e.clientX, e.clientY, e.pointerType !== 'mouse');
    if (at.size) return; if (e.type === 'pointerup' && dragging && !many && !turning && performance.now() - vt < 60) rig.glide(vx, vy, e.clientX, e.clientY); if (moved) rig.done();
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  // A drag that began on a name is not a click on it.
  stage.addEventListener('click', (e) => { if (dragging || many) { e.stopPropagation(); e.preventDefault(); } }, true);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  // Two fingers belong to the scene, never to the page.
  for (const t of ['touchstart', 'touchmove']) stage.addEventListener(t, (e) => { if ((e as TouchEvent).touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
}
