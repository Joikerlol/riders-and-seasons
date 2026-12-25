# Riders and Seasons

A medieval pixel-art RTS for mobile. Your orders travel by rider, and every match lasts one year.

**Status:** first playable demo, one player against a computer rival. A match lasts up to 16 minutes.

## Play

Open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is nothing to build or install.

- Tap a squad, then tap where it should go. Drag to look around and pinch to zoom.
- Troops inside the king's ring obey at once. Others wait for a rider, who can be cut down on the way.
- Spearmen beat knights, knights beat archers, archers beat spearmen.
- Win by killing the rival king or razing his keep. At the year's end, whoever holds more villages wins.

## Code

| File | What it does |
| --- | --- |
| `src/sim.js` | All the rules: map, seasons, riders, fighting, food. No drawing. |
| `src/ai.js` | The rival king. He obeys the same rider rules as the player. |
| `src/art.js` | Pixel art, drawn in code. |
| `src/music.js` | The theme and sound effects, played live by the browser. |
| `src/title.js`, `src/main.js` | Title screen, drawing, touch controls and panels. |
| `tools/simulate.js` | Plays whole matches without a screen: `node tools/simulate.js 30 1` |

See [DESIGN.md](DESIGN.md) for the design brief.
