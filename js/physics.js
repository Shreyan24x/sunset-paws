/* Pure game maths: ball flight, wall, keeper and the result of a kick. No drawing here.
   Axes: x = left/right, y = height, z = distance from the ball towards the goal. */
(function (root) {
  const P = {
    GOAL_Z: 16, GOAL_W: 7, GOAL_H: 2.6, WALL_Z: 7.4, BALL_R: 0.19,
    FLIGHT: 1.15, ARC: 1.0, PENGUIN_W: 0.52, PENGUIN_H: 1.45, MAX_BEND: 3
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* aim = {x, y, bend}. At t=1 the ball is at (aim.x + wind, aim.y). */
  P.ballAt = function (aim, wind, t) {
    const hump = 4 * t * (1 - t);
    return {
      x: aim.x * t + aim.bend * hump + wind * t * t,
      y: P.BALL_R * (1 - t) + aim.y * t + P.ARC * hump,
      z: P.GOAL_Z * t
    };
  };

  /* Forgiving aim: a shot that would just miss the frame is nudged inside. */
  P.assist = function (aim, wind) {
    const half = P.GOAL_W / 2 - P.BALL_R - 0.05, top = P.GOAL_H - P.BALL_R - 0.05;
    let endX = aim.x + wind, y = Math.max(aim.y, P.BALL_R);
    if (Math.abs(endX) > half && Math.abs(endX) < half + 0.55) endX = Math.sign(endX) * half;
    if (y > top && y < top + 0.45) y = top;
    return { x: endX - wind, y, bend: clamp(aim.bend, -P.MAX_BEND, P.MAX_BEND) };
  };

  /* Where the wall penguins stand at a given clock time */
  P.wallAt = function (level, mods, time) {
    const w = level.wall;
    if (!w) return [];
    const n = Math.max(1, w.n - (mods.nap ? 1 : 0));
    const centre = w.x + w.slide * Math.sin(time * 1.1);
    return Array.from({ length: n }, (_, i) => centre + (i - (n - 1) / 2) * P.PENGUIN_W);
  };

  P.jumpAt = function (level, mods, t) {
    if (!level.wall) return 0;
    const h = level.wall.jump * (mods.nap ? 0.4 : 1);
    return h * Math.max(0, Math.sin(Math.PI * clamp(t / 0.85, 0, 1)));
  };

  P.keeperIdle = (level, time) => level.keeper.pace * Math.sin(time * 1.25);

  /* The keeper first guesses from the ball's starting direction, then corrects late.
     That is why a bending shot can fool him. */
  P.stepKeeper = function (level, mods, keeper, aim, wind, t, dt) {
    if (t * P.FLIGHT < level.keeper.react) return;
    const speed = level.keeper.speed * (mods.fish ? 0.65 : 1);
    const end = P.ballAt(aim, wind, 1);
    const guess = t < 0.6 ? end.x + aim.bend * 1.6 : end.x;
    const move = (from, to) => from + clamp(to - from, -speed * dt, speed * dt);
    keeper.x = move(keeper.x, clamp(guess, -2.9, 2.9));
    keeper.y = move(keeper.y, clamp(end.y, 0.7, 1.7));
  };

  P.wallHit = function (level, mods, aim, wind, time) {
    const t = P.WALL_Z / P.GOAL_Z, b = P.ballAt(aim, wind, t);
    const top = P.PENGUIN_H + P.jumpAt(level, mods, t), bottom = P.jumpAt(level, mods, t) * 0.4;
    return P.wallAt(level, mods, time).some(px =>
      Math.abs(b.x - px) < P.PENGUIN_W / 2 + P.BALL_R * 0.5 && b.y - P.BALL_R * 0.5 < top && b.y > bottom - P.BALL_R);
  };

  /* Result when the ball reaches the goal line */
  P.atGoalLine = function (aim, wind, keeper) {
    const b = P.ballAt(aim, wind, 1), half = P.GOAL_W / 2;
    const dx = Math.abs(b.x) - half, dy = b.y - P.GOAL_H;
    if (dx > P.BALL_R || dy > P.BALL_R) return 'wide';
    if (dx > -P.BALL_R * 0.6 || dy > -P.BALL_R * 0.6) return 'post';
    const ex = (b.x - keeper.x) / 0.8, ey = (b.y - keeper.y) / 0.85;
    return ex * ex + ey * ey < 1 ? 'save' : 'goal';
  };

  root.Physics = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
