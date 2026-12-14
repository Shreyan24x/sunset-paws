/* Everything drawn on the canvases. The world is projected into a simple 3D view. */
const Render = (() => {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const radar = document.getElementById('radar'), rx = radar.getContext('2d');
  const CAM_BACK = 8, CAM_H = 3.2, FOCAL = 1011, W = 360;
  let H = 700, horizon = 150, scale = 1, offX = 0, back = null;

  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    scale = Math.min(r.width / W, r.height / 620);
    offX = (r.width - W * scale) / 2;
    H = r.height / scale;
    horizon = H * 0.77 - FOCAL * (CAM_H - Physics.BALL_R) / CAM_BACK;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, 0);
    back = null;
  }

  const project = (x, y, z) => {
    const s = FOCAL / (z + CAM_BACK);
    return { x: W / 2 + x * s, y: horizon + (CAM_H - y) * s, s };
  };
  const unprojectGoal = (sx, sy) => {
    const s = FOCAL / (Physics.GOAL_Z + CAM_BACK);
    return { x: (sx - W / 2) / s, y: CAM_H - (sy - horizon) / s };
  };
  const toLogical = (px, py) => {
    const r = canvas.getBoundingClientRect();
    return { x: (px - r.left - offX) / scale, y: (py - r.top) / scale };
  };

  /* ---------- small helpers ---------- */
  function ellipse(c, x, y, a, b, fill, rot = 0) {
    c.beginPath(); c.ellipse(x, y, a, b, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
  }
  function line(points, width, color) {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  const rand = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

  /* ---------- background (drawn once, then reused) ---------- */
  function makeBackground() {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext('2d');
    g.setTransform(ctx.getTransform());
    const left = -offX / scale - 2, width = W - left * 2;
    const roof = horizon + 40;                       // back edge of the rooftop

    const sky = g.createLinearGradient(0, 0, 0, roof);
    sky.addColorStop(0, '#3b2a6b'); sky.addColorStop(.45, '#a14f86'); sky.addColorStop(.75, '#ff8c7a'); sky.addColorStop(1, '#ffd08a');
    g.fillStyle = sky; g.fillRect(left, 0, width, roof);
    for (let i = 0; i < 40; i++) ellipse(g, left + rand(i) * width, rand(i + 50) * horizon * .5, 1, 1, 'rgba(255,244,227,.7)');
    ellipse(g, 270, horizon - 5, 70, 70, 'rgba(255,224,150,.25)');
    ellipse(g, 270, horizon - 5, 44, 44, '#ffe29a');
    [[60, horizon - 75, 1], [200, horizon - 110, .7], [320, horizon - 70, .8]].forEach(([x, y, k]) => {
      [[0, 0, 26, 10], [20, 4, 20, 8], [-22, 4, 18, 7], [2, -7, 15, 10]].forEach(([dx, dy, a, b]) =>
        ellipse(g, x + dx * k, y + dy * k, a * k, b * k, 'rgba(255,208,200,.55)'));
    });
    [['#8c4a7c', 75, 0], ['#5d3668', 50, 100]].forEach(([color, tall, seed]) => {
      for (let x = left, i = seed; x < left + width; i++) {
        const bw = 26 + rand(i) * 30, bh = 18 + rand(i + 7) * tall;
        g.fillStyle = color; g.fillRect(x, roof - bh - 14, bw, bh + 14);
        g.fillStyle = 'rgba(255,214,130,.75)';
        for (let wy = roof - bh - 6; wy < roof - 22; wy += 11)
          for (let wx = x + 5; wx < x + bw - 6; wx += 9)
            if (rand(wx * 3 + wy) > .68) g.fillRect(wx, wy, 3, 4);
        x += bw + 3;
      }
    });
    /* parapet wall */
    g.fillStyle = '#d97a74'; g.fillRect(left, roof - 16, width, 22);
    g.fillStyle = '#f6b29a'; g.fillRect(left, roof - 20, width, 6);
    /* floor */
    const floor = g.createLinearGradient(0, roof, 0, H);
    floor.addColorStop(0, '#3f8f7e'); floor.addColorStop(1, '#63b596');
    g.fillStyle = floor; g.fillRect(left, roof + 6, width, H - roof);
    const stripe = (z1, z2) => {
      const a = project(0, 0, z1).y, b = project(0, 0, z2).y;
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(left, b, width, a - b);
    };
    for (let z = -4; z < 20; z += 4) stripe(z, z + 2);
    /* pitch lines */
    g.strokeStyle = 'rgba(255,244,227,.75)'; g.lineWidth = 2;
    const path = pts => { g.beginPath(); pts.forEach(([x, z], i) => { const p = project(x, 0, z); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke(); };
    path([[-9, 16], [9, 16]]);
    path([[-5.5, 16], [-5.5, 11], [5.5, 11], [5.5, 16]]);
    const spot = project(0, 0, 0);
    ellipse(g, spot.x, spot.y + 6, 24, 8, 'rgba(255,244,227,.55)');
    /* potted plants */
    [-4.9, 4.9].forEach((x, i) => {
      const p = project(x, 0, 14.5), s = p.s / 45;
      g.fillStyle = '#c85f5a'; g.fillRect(p.x - 9 * s, p.y - 16 * s, 18 * s, 16 * s);
      [[0, -28, 11], [-9, -21, 8], [9, -22, 9]].forEach(([dx, dy, r]) => ellipse(g, p.x + dx * s, p.y + dy * s, r * s, r * s, '#2f7d62'));
      ellipse(g, p.x + (i ? -3 : 3) * s, p.y - 32 * s, 3 * s, 3 * s, '#ff9fb2');
    });
    return c;
  }

  function fairyLights(time) {
    const y0 = horizon - 130;
    const pts = [];
    for (let x = -20; x <= W + 20; x += 10) pts.push({ x, y: y0 + Math.sin((x + 20) / (W + 40) * Math.PI) * 24 });
    line(pts, 1.2, '#2a1a47');
    for (let i = 2; i < pts.length; i += 4) {
      const a = .7 + .3 * Math.sin(time * 3 + i);
      ellipse(ctx, pts[i].x, pts[i].y + 5, 8, 8, `rgba(255,220,130,${a * .25})`);
      ellipse(ctx, pts[i].x, pts[i].y + 5, 3, 4, `rgba(255,230,160,${a})`);
    }
  }

  function goal(shake) {
    const P = Physics, half = P.GOAL_W / 2, z = P.GOAL_Z;
    const at = (x, y, d = 0) => project(x, y, z + d);
    const wob = () => shake ? (Math.random() - .5) * shake * 8 : 0;
    ctx.save();
    for (let x = -half; x <= half + .01; x += P.GOAL_W / 18) {
      const a = at(x, P.GOAL_H), b = at(x * .96, 0, 1.6);
      line([a, { x: (a.x + b.x) / 2 + wob(), y: (a.y + b.y) / 2 - 8 + wob() }, b], .7, 'rgba(255,244,227,.4)');
    }
    for (let y = .3; y < P.GOAL_H; y += .33)
      line([at(-half, y, .6), { x: W / 2 + wob(), y: at(0, y, .9).y + wob() }, at(half, y, .6)], .7, 'rgba(255,244,227,.4)');
    line([at(-half, 0), at(-half, P.GOAL_H), at(half, P.GOAL_H), at(half, 0)], 5, '#fff4e3');
    ctx.restore();
  }

  function target(t, time) {
    const p = project(t.x, t.y, Physics.GOAL_Z), r = t.r * p.s * (1 + Math.sin(time * 5) * .06);
    ['#ff6f91', '#fff4e3', '#ff6f91', '#fff4e3'].forEach((c, i) => ellipse(ctx, p.x, p.y, r * (1 - i * .23), r * (1 - i * .23), c));
  }
  function ring(t) {
    const p = project(t.x, t.y, Physics.GOAL_Z);
    ctx.beginPath(); ctx.arc(p.x, p.y, t.r * p.s, 0, 7);
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,209,102,.35)'; ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd166'; ctx.stroke();
  }

  /* The cat keeper: k = {x, y}, dive = -1..1 */
  function cat(k, dive, mood) {
    const base = project(k.x, 0, Physics.GOAL_Z - .2), s = base.s / 42;
    const lift = Math.abs(dive) * (k.y - .8) * base.s;
    ellipse(ctx, base.x, base.y, 20 * s, 4 * s, 'rgba(30,10,50,.25)');
    ctx.save();
    ctx.translate(base.x, base.y - 26 * s - lift);
    ctx.rotate(dive * 1.05);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    const limb = (x1, y1, x2, y2, w) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, y1 + 4, x2, y2); ctx.lineWidth = w; ctx.strokeStyle = '#f59a4a'; ctx.stroke(); };
    limb(12, 14, 26, 8 + Math.sin(performance.now() / 250) * 5, 6);                  // tail
    limb(-7, 16, -9, 25, 9); limb(7, 16, 9, 25, 9);                                  // legs
    const up = mood === 'sad' ? 16 : -20;
    limb(-12, 0, -25, up, 8); limb(12, 0, 25, up, 8);                                // arms
    ellipse(ctx, -26, up - 1, 7, 7, '#9be7c4'); ellipse(ctx, 26, up - 1, 7, 7, '#9be7c4'); // gloves
    ellipse(ctx, 0, 6, 15, 17, '#f59a4a'); ellipse(ctx, 0, 10, 9, 11, '#fff4e3');
    [-1, 1].forEach(d => {
      ctx.fillStyle = '#f59a4a'; ctx.beginPath(); ctx.moveTo(d * 16, -16); ctx.lineTo(d * 14, -37); ctx.lineTo(d * 3, -28); ctx.fill();
      ctx.fillStyle = '#ff9fb2'; ctx.beginPath(); ctx.moveTo(d * 13, -21); ctx.lineTo(d * 12.5, -31); ctx.lineTo(d * 7, -27); ctx.fill();
    });
    ellipse(ctx, 0, -16, 18, 15, '#f59a4a'); ellipse(ctx, 0, -11, 10, 7, '#fff4e3');
    face(0, -18, 7, mood);
    ellipse(ctx, 0, -13, 2.2, 1.6, '#d9536f');
    ctx.strokeStyle = 'rgba(70,30,60,.6)'; ctx.lineWidth = .8;
    [-1, 1].forEach(d => [-2, 2].forEach(o => { ctx.beginPath(); ctx.moveTo(d * 8, -11 + o / 2); ctx.lineTo(d * 21, -11 + o * 1.8); ctx.stroke(); }));
    ctx.restore();
  }

  function face(x, y, gap, mood) {
    ctx.strokeStyle = '#3b2358'; ctx.lineWidth = 1.8;
    [-gap, gap].forEach(dx => {
      if (mood === 'happy') { ctx.beginPath(); ctx.arc(x + dx, y + 1, 3, Math.PI, 0); ctx.stroke(); }
      else if (mood === 'sad') { ctx.beginPath(); ctx.arc(x + dx, y - 1, 3, 0, Math.PI); ctx.stroke(); }
      else { ellipse(ctx, x + dx, y, 2.6, 3.2, '#3b2358'); ellipse(ctx, x + dx + .9, y - 1.1, .9, .9, '#fff'); }
    });
  }

  function penguin(x, jump, i, time) {
    const ground = project(x, 0, Physics.WALL_Z), p = project(x, jump, Physics.WALL_Z);
    const s = p.s * Physics.PENGUIN_H / 60;
    ellipse(ctx, ground.x, ground.y, 17 * s, 4 * s, 'rgba(30,10,50,.28)');
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s * .8, s);
    ctx.rotate(Math.sin(time * 4 + i * 2) * .03);
    ellipse(ctx, -7, -2, 7, 3, '#ffb14e'); ellipse(ctx, 7, -2, 7, 3, '#ffb14e');
    ellipse(ctx, -15, -25, 4, 13, '#3f4a85', .35); ellipse(ctx, 15, -25, 4, 13, '#3f4a85', -.35);
    ellipse(ctx, 0, -30, 16, 29, '#3f4a85');
    ellipse(ctx, 0, -23, 11.5, 20, '#fff4e3'); ellipse(ctx, -5, -44, 7, 8, '#fff4e3'); ellipse(ctx, 5, -44, 7, 8, '#fff4e3');
    face(0, -45, 5, jump > .1 ? 'happy' : '');
    ctx.fillStyle = '#ffb14e'; ctx.beginPath(); ctx.moveTo(-4, -40); ctx.lineTo(4, -40); ctx.lineTo(0, -35); ctx.fill();
    ellipse(ctx, -9, -38, 2.6, 1.8, 'rgba(255,111,145,.6)'); ellipse(ctx, 9, -38, 2.6, 1.8, 'rgba(255,111,145,.6)');
    ctx.fillStyle = i % 2 ? '#ff6f91' : '#ffd166'; ctx.fillRect(-13, -33, 26, 5); ctx.fillRect(5, -30, 5, 11);
    ctx.restore();
  }

  function ball(b, spin) {
    const p = project(b.x, b.y, b.z), g = project(b.x, 0, b.z), r = Physics.BALL_R * p.s;
    ellipse(ctx, g.x, g.y + 2, r, r * .3, 'rgba(30,10,50,.3)');
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(spin);
    ellipse(ctx, 0, 0, r, r, '#fff4e3');
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip();
    ellipse(ctx, 0, 0, r * .34, r * .34, '#ff6f91');
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; ellipse(ctx, Math.cos(a) * r * .95, Math.sin(a) * r * .95, r * .3, r * .3, '#7a5aa8'); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.strokeStyle = '#3b2358'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }

  /* Dotted preview of the whole flight, plus a marker where it ends */
  function preview(aim, wind) {
    for (let i = 2; i <= 22; i++) {
      const b = Physics.ballAt(aim, wind, i / 22), p = project(b.x, b.y, b.z);
      ellipse(ctx, p.x, p.y, 3.4 - i * .07, 3.4 - i * .07, `rgba(255,244,227,${.95 - i * .015})`);
    }
    const e = Physics.ballAt(aim, wind, 1), p = project(e.x, e.y, e.z);
    const off = Math.abs(e.x) > Physics.GOAL_W / 2 || e.y > Physics.GOAL_H;
    const color = off ? '#ff6f91' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke();
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => line([{ x: p.x + dx * 5, y: p.y + dy * 5 }, { x: p.x + dx * 14, y: p.y + dy * 14 }], 2, color));
  }

  /* Little bunny fan in the corner that reacts to each kick */
  function fan(mood, time) {
    const x = 36, y = H - 78 - (mood === 'happy' ? Math.abs(Math.sin(time * 9)) * 10 : 0);
    ellipse(ctx, x, y, 27, 27, mood === 'happy' ? '#9be7c4' : mood === 'sad' ? '#ff6f91' : '#ffd166');
    ellipse(ctx, x, y, 24, 24, '#5d3668');
    ellipse(ctx, x - 7, y - 11, 5, 13, '#fff4e3', -.2); ellipse(ctx, x + 7, y - 11, 5, 13, '#fff4e3', .2);
    ellipse(ctx, x - 7, y - 11, 2, 9, '#ff9fb2', -.2); ellipse(ctx, x + 7, y - 11, 2, 9, '#ff9fb2', .2);
    ellipse(ctx, x, y + 6, 15, 13, '#fff4e3');
    face(x, y + 3, 6, mood);
    ellipse(ctx, x, y + 9, 2, 1.5, '#d9536f');
  }

  function draw(state) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!back) { ctx.restore(); back = makeBackground(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    ctx.drawImage(back, 0, 0); ctx.restore();
    const { time, level, keeper, shot, mods } = state;
    fairyLights(time);
    goal(state.shake);
    if (state.ring) ring(state.ring);
    if (state.target) target(state.target, time);
    const t = shot ? shot.t : 0, b = state.ball;
    const behindGoal = b.z > Physics.GOAL_Z - .3, behindWall = b.z > Physics.WALL_Z;
    cat(keeper, keeper.dive, keeper.mood);
    if (behindGoal || behindWall) ball(b, state.spin);
    const jump = shot ? Physics.jumpAt(level, mods, Math.min(t, 1)) : 0;
    state.wall.forEach((x, i) => penguin(x, jump, i, time));
    if (!behindWall && !behindGoal) ball(b, state.spin);
    if (!shot && state.aim && !state.swipe) preview(state.aim, state.wind);
    if (!shot && state.ready && !state.aim) {
      const p = project(0, Physics.BALL_R, 0), pulse = (time * .8) % 1;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 + pulse * 12, 0, 7); ctx.strokeStyle = `rgba(255,244,227,${1 - pulse})`; ctx.lineWidth = 2.5; ctx.stroke();
    }
    if (state.swipe && state.swipe.length > 1) line(state.swipe, 6, 'rgba(255,244,227,.45)');
    state.bits.forEach(c => { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = c.color; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); });
    if (state.playing) fan(state.fanMood, time);
  }

  /* Top-down radar for laptop players */
  function drawRadar(state) {
    if (!radar.offsetParent) return;
    const X = x => 120 + x * 22, Z = z => 296 - z * 16.5, P = Physics;
    rx.clearRect(0, 0, 240, 320);
    rx.strokeStyle = 'rgba(155,231,196,.25)'; rx.lineWidth = 1;
    [60, 120, 180, 240].forEach(r => { rx.beginPath(); rx.arc(X(0), Z(0), r, Math.PI, 0); rx.stroke(); });
    rx.strokeStyle = '#fff4e3'; rx.lineWidth = 3;
    rx.beginPath(); rx.moveTo(X(-3.5), Z(16) - 10); rx.lineTo(X(-3.5), Z(16)); rx.moveTo(X(3.5), Z(16) - 10); rx.lineTo(X(3.5), Z(16)); rx.stroke();
    state.wall.forEach(x => ellipse(rx, X(x), Z(P.WALL_Z), P.PENGUIN_W * 11, 5, '#8fa0ff'));
    ellipse(rx, X(state.keeper.x), Z(15.6), 10, 7, '#f59a4a');
    if (state.aim && !state.shot) {
      rx.beginPath();
      for (let i = 0; i <= 30; i++) { const b = P.ballAt(state.aim, state.wind, i / 30); i ? rx.lineTo(X(b.x), Z(b.z)) : rx.moveTo(X(b.x), Z(b.z)); }
      rx.setLineDash([5, 4]); rx.strokeStyle = '#ffd166'; rx.lineWidth = 2; rx.stroke(); rx.setLineDash([]);
    }
    ellipse(rx, X(state.ball.x), Z(state.ball.z), 6, 6, '#ff6f91');
    if (state.wind) { rx.fillStyle = '#9be7c4'; rx.font = 'bold 12px sans-serif'; rx.fillText(`wind ${state.wind > 0 ? '→' : '←'} ${Math.abs(state.wind).toFixed(1)}`, 10, 18); }
  }

  return { resize, draw, drawRadar, project, unprojectGoal, toLogical };
})();
