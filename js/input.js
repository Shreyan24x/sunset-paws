/* Controls. Touch/pen: swipe, and the bow of the swipe bends the ball.
   Mouse: hover to aim, wheel or A/D to bend, click to kick. */
const Input = (() => {
  const canvas = document.getElementById('game');
  const MIN_SWIPE = 45;      // shorter drags cancel the kick
  const GAIN = 1.15;         // a short thumb movement still reaches the corners
  let api = null, path = null, bend = 0, mouse = null;

  const ballScreen = () => Render.project(0, Physics.BALL_R, 0);

  /* Turn a swipe into an aim: end point = target, sideways bulge = bend */
  function fromSwipe(points) {
    const a = points[0], z = points[points.length - 1];
    const dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy);
    if (len < MIN_SWIPE || dy > -30) return null;
    let bulge = 0;
    for (const p of points) {
      const d = ((p.x - a.x) * -dy + (p.y - a.y) * dx) / len;   // + means right of the straight line
      if (Math.abs(d) > Math.abs(bulge)) bulge = d;
    }
    bulge = Math.sign(bulge) * Math.max(0, Math.abs(bulge) - 7); // ignore small wobbles
    const o = ballScreen();
    const goal = Render.unprojectGoal(o.x + dx * GAIN, o.y + dy * GAIN);
    return { x: goal.x, y: goal.y, bend: bulge / 32 };
  }

  function mouseAim() {
    if (!mouse || mouse.y > ballScreen().y - 40) return null;
    const g = Render.unprojectGoal(mouse.x, mouse.y);
    return { x: g.x, y: g.y, bend };
  }

  function setBend(v) {
    bend = Math.max(-Physics.MAX_BEND, Math.min(Physics.MAX_BEND, v));
    document.getElementById('bend-dot').style.left = 50 + bend / Physics.MAX_BEND * 50 + '%';
    if (mouse) api.aim(mouseAim());
  }

  function init(handlers) {
    api = handlers;
    canvas.addEventListener('pointerdown', e => {
      if (!api.ready()) return;
      const p = Render.toLogical(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        if (e.button === 0) { mouse = p; api.kick(mouseAim()); }
        return;
      }
      const o = ballScreen();
      if (Math.hypot(p.x - o.x, p.y - o.y) > 110) return;        // generous grab area around the ball
      canvas.setPointerCapture(e.pointerId);
      path = [p];
    });
    canvas.addEventListener('pointermove', e => {
      const p = Render.toLogical(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') { mouse = p; if (api.ready()) api.aim(mouseAim()); return; }
      if (!path || !e.isPrimary) return;
      path.push(p);
      api.aim(fromSwipe(path), path);
    });
    canvas.addEventListener('pointerup', () => {
      if (!path) return;
      const aim = fromSwipe(path);
      path = null;
      if (aim && api.ready()) api.kick(aim); else api.aim(null);
    });
    canvas.addEventListener('pointercancel', () => { path = null; api.aim(null); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (api.ready()) setBend(bend + Math.sign(e.deltaY) * .25); }, { passive: false });
    canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (api.ready()) setBend(0); });
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (k === 'escape') api.pause();
      if (!api.ready()) return;
      if (k === 'a' || k === 'arrowleft') setBend(bend - .25);
      if (k === 'd' || k === 'arrowright') setBend(bend + .25);
      if (k === ' ') { e.preventDefault(); api.kick(mouseAim()); }
    });
  }

  return { init, reset() { path = null; setBend(0); } , refresh() { if (mouse && !path) api.aim(mouseAim()); } };
})();
