# Sunset Paws: rooftop free kicks

A browser game written in plain HTML, CSS and JavaScript. No libraries, images or audio files.

## Run it
Double-click `index.html`. To try it on a phone, host the folder (for example with GitHub Pages),
or open `sunset-paws-play.html` (the same game in one file).

## Controls
- Phone: swipe from the ball. The end of the swipe is the target and the bow of the swipe is the bend.
- Laptop: mouse to aim, wheel or A/D to bend, click or Space to kick. A top-view radar is shown.

## Files
| File | What it does |
|---|---|
| index.html | Screens and layout |
| css/style.css | Styling, phone and laptop layouts |
| js/levels.js | The 8 levels and the power-ups |
| js/physics.js | Ball path, wall collision, keeper, goal check |
| js/render.js | 3D-style drawing on canvas, radar |
| js/input.js | Swipe and mouse/keyboard controls |
| js/audio.js | Sounds and music made with the Web Audio API |
| js/game.js | Game loop, scoring, combo, screens, saved progress |

## How the main parts work (useful for a viva)
- **Projection:** a point (x, y, z) is scaled by `FOCAL / (z + CAM_BACK)`, so far things look smaller.
- **Ball path:** for t from 0 to 1, `x = targetX*t + bend*4t(1-t) + wind*t*t`. The `4t(1-t)` term is a
  parabola that is zero at both ends and largest halfway, so it curves the shot without moving the target.
  Height uses the same term.
- **Swipe to bend:** the largest sideways distance of the finger from a straight start-to-end line.
- **Keeper:** dives at a limited speed. Early on he guesses from the ball's starting direction,
  so bent shots can fool him.
- **Friendly aim:** shots that would only just miss the frame are nudged inside.

## Scoring
100 plus placement points, with bonuses for curve, going around the wall, top corner, bullseye and hoop.
Goals in a row multiply the score (x1.5, x2 ... up to x4). Every 3 goals you pick 1 of 3 power-ups.
Stars depend on the kicks you have left: 2 or more = 3 stars, 1 = 2 stars, 0 = 1 star.
