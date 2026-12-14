/* Game flow: levels, kicks, scoring, combo, power-ups and screens. */
(() => {
  const $ = id => document.getElementById(id);
  const P = Physics;
  const newRun = () => ({ score: 0, streak: 0, goals: 0, curves: 0, corners: 0, best: 0, shots: 0, mods: {} });

  let save = { unlocked: 1, stars: [] };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem('paws-save'))); } catch (e) {}
  const store = () => { try { localStorage.setItem('paws-save', JSON.stringify(save)); } catch (e) {} };

  const state = {
    index: 0, level: LEVELS[0], run: newRun(), atStart: newRun(), mods: {},
    time: 0, mode: 'menu', playing: false, ready: false,
    keeper: { x: 0, y: 1, dive: 0, mood: '' }, ball: { x: 0, y: P.BALL_R, z: 0 }, wall: [],
    shot: null, aim: null, swipe: null, wind: 0, spin: 0, shake: 0, bits: [], fanMood: '',
    target: null, ring: null, made: 0, left: 0, pause: 0, pendingPower: 0
  };

  /* ---------- screens ---------- */
  function show(name) {
    ['menu', 'levels', 'help', 'power', 'pause', 'result'].forEach(n => $('screen-' + n).classList.toggle('hidden', n !== name));
    state.mode = name || 'play';
    state.playing = !name || name === 'power' || name === 'pause';
    $('hud').classList.toggle('hidden', !!name);
    if (name) { $('hint').classList.add('hidden'); $('banner').classList.add('hidden'); }
  }

  function levelGrid() {
    $('level-grid').innerHTML = LEVELS.map((l, i) => {
      const s = save.stars[i] || 0;
      return `<button data-level="${i}" ${i >= save.unlocked ? 'disabled' : ''}><b>${i >= save.unlocked ? '🔒' : i + 1}</b>${l.name}<em>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</em></button>`;
    }).join('');
  }

  /* ---------- level setup ---------- */
  function startLevel(i, keepRun) {
    if (!keepRun) state.run = newRun();
    state.index = i;
    state.level = LEVELS[i];
    state.atStart = JSON.parse(JSON.stringify(state.run));
    state.mods = state.run.mods;
    state.made = 0;
    state.left = state.level.kicks;
    state.pendingPower = 0;
    state.bits = [];
    show(null);
    nextKick();
  }
  function retry() {
    state.run = JSON.parse(JSON.stringify(state.atStart));
    startLevel(state.index, true);
  }

  function nextKick() {
    const l = state.level;
    state.shot = null; state.aim = null; state.swipe = null;
    state.ball = { x: 0, y: P.BALL_R, z: 0 };
    state.keeper = { x: P.keeperIdle(l, state.time), y: 1, dive: 0, mood: '' };
    state.fanMood = '';
    state.wind = l.wind ? l.wind * (Math.random() < .5 ? -1 : 1) : 0;
    const side = Math.random() < .5 ? -1 : 1;
    state.target = l.target ? { x: side * 2.75, y: 1.9, r: .42 } : null;
    state.ring = l.ring ? { x: -side * (1.2 + Math.random() * 1.2), y: 1.2 + Math.random() * .6, r: .5 } : null;
    state.ready = true;
    $('banner').classList.add('hidden');
    Input.reset();
    hint();
    hud();
  }

  function hint() {
    const touch = matchMedia('(pointer: coarse)').matches;
    const tips = [
      touch ? 'Swipe up from the ball. Bow your swipe to bend it' : 'Aim with the mouse, scroll to bend, click to kick',
      'Go over the penguins, or bend around them',
      'The cat is pacing. Time your kick!',
      'Penguins hop now. Bend around them. Bullseye = bonus',
      'The wall slides. Wait for a gap',
      'Shoot through the gold hoop for bonus points',
      touch ? 'Wind pushes the ball. Aim a little against it' : 'Wind pushes the ball. The dotted line includes it',
      'Final level. You have got this!'
    ];
    $('hint').textContent = tips[state.index];
    $('hint').classList.remove('hidden');
  }

  function hud() {
    const r = state.run;
    $('hud-level').textContent = 'LEVEL ' + (state.index + 1);
    $('hud-score').textContent = r.score.toLocaleString();
    $('hud-goals').textContent = `${state.made}/${state.level.goals}`;
    $('hud-kicks').textContent = state.left;
    $('hud-combo').textContent = r.streak > 1 ? `Combo x${multiplier(r.streak)}` : '';
    $('hud-wind').textContent = state.wind ? `Wind ${state.wind > 0 ? '→' : '←'} ${Math.abs(state.wind).toFixed(1)}` : '';
    $('hud-powers').textContent = POWERS.filter(p => r.mods[p.id]).map(p => p.icon).join('');
  }

  /* ---------- kicking and scoring ---------- */
  const multiplier = streak => Math.min(4, 1 + .5 * Math.max(0, streak - 1));

  function kick(raw) {
    if (!state.ready || !raw) return;
    const aim = P.assist(raw, state.wind);
    state.ready = false; state.aim = null; state.swipe = null;
    state.left--; state.run.shots++;
    state.shot = { aim, t: 0, wallAt: state.time, checkedWall: false, result: null, after: 0, through: false };
    $('hint').classList.add('hidden');
    Sound.kick();
    hud();
  }

  function resolve(result) {
    const s = state.shot, r = state.run, m = r.mods, l = state.level;
    s.result = result;
    const end = P.ballAt(s.aim, state.wind, 1);
    if (result === 'goal') {
      r.streak++; r.goals++; state.made++;
      const tags = [];
      let pts = 100 + Math.round(Math.abs(end.x) * 12 + end.y * 10);
      if (Math.abs(s.aim.bend) > .5) { pts += 40; r.curves++; tags.push('CURVE'); }
      if (l.wall && Math.abs(s.aim.bend) > .5) { const b = P.ballAt(s.aim, state.wind, P.WALL_Z / P.GOAL_Z); if (b.y < P.PENGUIN_H + l.wall.jump) { pts += 60; tags.push('AROUND THE WALL'); } }
      if (Math.abs(end.x) > 2.4 && end.y > 1.7) { pts += 80; r.corners++; tags.push('TOP CORNER'); }
      const bonus = m.lucky ? 2 : 1;
      if (state.target && Math.hypot(end.x - state.target.x, end.y - state.target.y) < state.target.r + P.BALL_R) { pts += 150 * bonus; tags.push('BULLSEYE'); }
      if (state.ring && Math.hypot(end.x - state.ring.x, end.y - state.ring.y) < state.ring.r) { pts += 120 * bonus; tags.push('THROUGH THE HOOP'); }
      let mult = multiplier(r.streak);
      if (m.sparks) { mult *= 2; delete m.sparks; }
      if (m.paws && r.goals % 5 === 0) mult *= 3;
      pts = Math.round(pts * mult);
      r.score += pts; r.best = Math.max(r.best, pts);
      if (r.goals % 3 === 0) state.pendingPower++;
      banner('GOAL!', `+${pts}${mult > 1 ? ` (x${mult})` : ''}`, tags.join(' · '));
      state.fanMood = 'happy'; state.keeper.mood = 'sad'; state.shake = 1;
      confetti(); Sound.goal();
    } else {
      if (m.cushion) delete m.cushion; else r.streak = 0;
      const text = { save: ['SAVED!', 'The cat got it'], wall: ['BLOCKED!', 'Penguin power'], wide: ['MISSED', 'Just wide'], post: ['CLANG!', 'Off the post'] }[result];
      banner(text[0], text[1], '', true);
      state.fanMood = 'sad'; state.keeper.mood = 'happy';
      if (result === 'save') Sound.save(); else if (result === 'wide') Sound.miss(); else Sound.thud();
    }
    hud();
  }

  function banner(title, sub, tags, miss) {
    const b = $('banner');
    b.querySelector('h2').textContent = title;
    b.querySelector('p').textContent = sub;
    b.querySelector('span').textContent = tags;
    b.classList.toggle('miss', !!miss);
    b.classList.remove('hidden');
  }

  function confetti() {
    const colors = ['#ff6f91', '#ffd166', '#9be7c4', '#8fa0ff', '#fff4e3'];
    for (let i = 0; i < 90; i++) state.bits.push({ x: Math.random() * 360, y: -Math.random() * 200, vx: (Math.random() - .5) * 60, vy: 120 + Math.random() * 180, a: Math.random() * 6, color: colors[i % 5] });
  }

  /* ---------- after each kick ---------- */
  function afterKick() {
    const won = state.made >= state.level.goals;
    const lost = !won && state.left < state.level.goals - state.made;
    $('banner').classList.add('hidden');
    if (state.pendingPower && !lost) return offerPowers();
    if (won || lost) return finish(won);
    nextKick();
  }

  function offerPowers() {
    state.pendingPower--;
    const lastLevelDone = state.index === LEVELS.length - 1 && state.made >= state.level.goals;
    if (lastLevelDone) return finish(true);
    const pool = POWERS.filter(p => !state.run.mods[p.id] && !(p.id === 'nap' && !state.level.wall));
    pool.sort(() => Math.random() - .5);
    $('power-list').innerHTML = pool.slice(0, 3).map(p => `<button data-power="${p.id}"><span>${p.icon}</span><div>${p.name}<small>${p.text}</small></div></button>`).join('');
    state.shot = null;
    show('power');
    state.pickedAt = performance.now();
  }

  function takePower(id) {
    if (performance.now() - state.pickedAt < 500) return;     // stops accidental taps
    Sound.pick();
    if (id === 'spare') state.left++; else state.run.mods[id] = true;
    show(null);
    afterKick();
  }

  function finish(won) {
    const l = state.level, r = state.run, last = state.index === LEVELS.length - 1;
    const stars = !won ? 0 : state.left >= 2 ? 3 : state.left === 1 ? 2 : 1;
    if (won) {
      save.stars[state.index] = Math.max(save.stars[state.index] || 0, stars);
      save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, state.index + 2));
      store();
    }
    $('result-title').textContent = !won ? 'Out of kicks' : last ? 'Rooftop Champion!' : `${l.name} cleared!`;
    $('result-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const accuracy = r.shots ? Math.round(r.goals / r.shots * 100) : 0;
    $('result-stats').innerHTML = [['Score', r.score.toLocaleString()], ['Goals', r.goals], ['Accuracy', accuracy + '%'], ['Curve goals', r.curves], ['Top corners', r.corners], ['Best shot', r.best]]
      .map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
    $('btn-next').classList.toggle('hidden', !won || last);
    state.shot = null; state.ready = false;
    show('result');
  }

  /* ---------- main loop ---------- */
  function update(dt) {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 1.6);
    state.bits.forEach(c => { c.x += c.vx * dt; c.y += c.vy * dt; c.a += dt * 6; });
    state.bits = state.bits.filter(c => c.y < 900);
    const l = state.level, m = state.mods, s = state.shot, k = state.keeper;
    if (!s) {
      if (state.mode !== 'result') { k.x = P.keeperIdle(l, state.time); k.dive = 0; state.wall = P.wallAt(l, m, state.time); }
      return;
    }
    state.spin += dt * (6 + s.aim.bend * 4) * (s.result ? .3 : 1);
    if (!s.result) {
      s.t = Math.min(1, s.t + dt / P.FLIGHT);
      P.stepKeeper(l, m, k, s.aim, state.wind, s.t, dt);
      state.ball = P.ballAt(s.aim, state.wind, s.t);
      const end = P.ballAt(s.aim, state.wind, 1);
      const lean = Math.max(-1, Math.min(1, (end.x - k.x) * .8));
      if (s.t * P.FLIGHT > l.keeper.react) k.dive += (lean - k.dive) * Math.min(1, dt * 6);
      if (!s.checkedWall && s.t >= P.WALL_Z / P.GOAL_Z) {
        s.checkedWall = true;
        if (P.wallHit(l, m, s.aim, state.wind, s.wallAt)) return resolve('wall');
      }
      if (s.t >= 1) resolve(P.atGoalLine(s.aim, state.wind, k));
    } else {
      s.after += dt;
      const b = state.ball;
      if (s.result === 'goal') { b.z = Math.min(P.GOAL_Z + 1.2, b.z + dt * 6); b.y = Math.max(P.BALL_R, b.y - dt * s.after * 9); }
      else if (s.result === 'wide') { b.z += dt * 10; }
      else { b.z = Math.max(2, b.z - dt * 6); b.x += dt * (b.x < k.x ? -2.5 : 2.5); b.y = Math.max(P.BALL_R, b.y + dt * (2 - s.after * 9)); }
      if (s.after > 1.35) afterKick();
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.033, (now - last) / 1000);
    last = now;
    if (state.mode !== 'pause' && state.mode !== 'power') {
      update(dt);
      /* wall keeps moving while aiming with a still mouse, so refresh the preview */
      if (state.ready && state.mode === 'play' && !state.swipe) Input.refresh();
    }
    Render.draw(state);
    Render.drawRadar(state);
    requestAnimationFrame(frame);
  }

  /* ---------- events ---------- */
  function pause() {
    if (state.mode === 'play') show('pause');
    else if (state.mode === 'pause') { show(null); if (state.ready) hint(); }
  }
  const soundLabels = () => document.querySelectorAll('.sound-label').forEach(b => b.textContent = 'Sound: ' + (Sound.on ? 'on' : 'off'));
  const actions = {
    play: () => startLevel(Math.min(save.unlocked, LEVELS.length) - 1),
    levels: () => { levelGrid(); show('levels'); },
    help: () => show('help'),
    menu: () => { state.shot = null; state.ready = false; state.aim = null; state.ball = { x: 0, y: P.BALL_R, z: 0 }; show('menu'); },
    resume: pause,
    retry,
    next: () => startLevel(state.index + 1, true),
    sound: () => { Sound.toggle(); soundLabels(); }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    Sound.unlock();
    b.blur();
    if (b.id === 'btn-pause') pause();
    else if (b.dataset.action) actions[b.dataset.action]();
    else if (b.dataset.level) startLevel(+b.dataset.level);
    else if (b.dataset.power) takePower(b.dataset.power);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode === 'play') show('pause'); });
  window.addEventListener('resize', Render.resize);

  Input.init({
    ready: () => state.ready && state.mode === 'play',
    aim: (aim, path) => { state.aim = aim && P.assist(aim, state.wind); state.swipe = path || null; },
    kick,
    pause
  });
  soundLabels();
  Render.resize();
  requestAnimationFrame(frame);
  window.__paws = state;                       // handy for debugging in the console
})();
