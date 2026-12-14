/* Level and power-up data. Edit numbers here to change difficulty.
   Distances are in metres. Wall: n = penguins, x = centre, jump = hop height, slide = sideways travel.
   Keeper: speed = dive speed, pace = side-to-side travel, react = seconds before diving. */
(function (root) {
  const LEVELS = [
    { name: 'First Kick',     goals: 2, kicks: 5, wall: null,
      keeper: { speed: 1.2, pace: 0,   react: .50 } },
    { name: 'Meet the Wall',  goals: 3, kicks: 6, wall: { n: 2, x: -0.6, jump: 0,   slide: 0 },
      keeper: { speed: 1.6, pace: 0,   react: .45 } },
    { name: 'Pacing Paws',    goals: 3, kicks: 6, wall: { n: 2, x: 0.6,  jump: 0,   slide: 0 },
      keeper: { speed: 1.8, pace: 1.4, react: .42 } },
    { name: 'Happy Hops',     goals: 3, kicks: 6, wall: { n: 3, x: -0.6, jump: .35, slide: 0 },
      keeper: { speed: 2.0, pace: 1.0, react: .40 }, target: true },
    { name: 'Waddle Wall',    goals: 3, kicks: 6, wall: { n: 3, x: 0,    jump: 0,   slide: 1.3 },
      keeper: { speed: 2.1, pace: 1.4, react: .38 }, target: true },
    { name: 'Golden Hoop',    goals: 4, kicks: 7, wall: { n: 3, x: 0.5,  jump: .35, slide: 0 },
      keeper: { speed: 2.3, pace: 1.6, react: .36 }, target: true, ring: true },
    { name: 'Evening Breeze', goals: 4, kicks: 7, wall: { n: 3, x: -0.5, jump: .3,  slide: .6 },
      keeper: { speed: 2.4, pace: 1.6, react: .34 }, ring: true, wind: 1.0 },
    { name: 'Sunset Final',   goals: 5, kicks: 8, wall: { n: 4, x: 0,    jump: .35, slide: 1.0 },
      keeper: { speed: 2.6, pace: 1.8, react: .32 }, target: true, ring: true, wind: 1.3 }
  ];

  const POWERS = [
    { id: 'lucky',   icon: '🌟', name: 'Lucky Star',  text: 'Targets and hoops score double' },
    { id: 'cushion', icon: '🧸', name: 'Soft Landing', text: 'Your next miss keeps the combo' },
    { id: 'sparks',  icon: '✨', name: 'Twin Sparks', text: 'Your next goal scores x2' },
    { id: 'paws',    icon: '🐾', name: 'Hot Paws',    text: 'Every 5th goal scores x3' },
    { id: 'nap',     icon: '💤', name: 'Penguin Nap', text: 'Walls lose a penguin and hop lower' },
    { id: 'fish',    icon: '🐟', name: 'Fish Snack',  text: 'Cat keeper dives slower' },
    { id: 'spare',   icon: '🧶', name: 'Spare Ball',  text: 'One extra kick right now' }
  ];

  root.LEVELS = LEVELS;
  root.POWERS = POWERS;
  if (typeof module !== 'undefined') module.exports = { LEVELS, POWERS };
})(typeof window !== 'undefined' ? window : globalThis);
