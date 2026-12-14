/* All sound is generated with the Web Audio API, so there are no audio files. */
const Sound = (() => {
  let ctx = null, on = true, timer = null, step = 0;
  try { on = localStorage.getItem('paws-sound') !== 'off'; } catch (e) {}

  function tone(freq, dur, type = 'sine', vol = .15, delay = 0, slide = 0) {
    if (!ctx || !on) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .015);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + .05);
  }

  /* A soft, slow loop of broken chords for the sunset mood */
  const CHORDS = [[262, 330, 392, 494], [220, 262, 330, 392], [175, 262, 330, 349], [196, 247, 294, 392]];
  function music() {
    const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
    tone(chord[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]] * 2, .5, 'triangle', .025);
    if (step % 8 === 0) tone(chord[0] / 2, 1.6, 'sine', .05);
    step++;
  }

  return {
    get on() { return on; },
    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx && AC) ctx = new AC();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (!timer) timer = setInterval(() => { if (!document.hidden) music(); }, 320);
    },
    toggle() { on = !on; try { localStorage.setItem('paws-sound', on ? 'on' : 'off'); } catch (e) {} },
    kick() { tone(160, .14, 'sine', .4, 0, -100); },
    goal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, 'triangle', .18, i * .09)); },
    save() { tone(700, .25, 'square', .06, 0, 500); tone(500, .3, 'sine', .15, .1, -200); },
    thud() { tone(110, .2, 'square', .15, 0, -60); },
    miss() { tone(330, .25, 'triangle', .15, 0, -80); tone(220, .4, 'triangle', .15, .18, -60); },
    pick() { tone(880, .12, 'triangle', .15); tone(1320, .2, 'triangle', .12, .08); }
  };
})();
