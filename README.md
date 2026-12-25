# Riders and Seasons

A medieval pixel-art RTS for mobile. Your orders travel by rider, and every match lasts one year.

**Status:** first playable demo, against a computer rival or a friend online. A match lasts up to 16 minutes.

## Play

Play it at https://joikerlol.github.io/riders-and-seasons/

To run it yourself, open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is nothing to build or install.

- Tap a squad, then tap where it should go. Drag to look around and pinch to zoom.
- Troops inside the king's ring obey at once. Others wait for a rider, who can be cut down on the way.
- Spearmen beat knights, knights beat archers, archers beat spearmen.
- Win by killing the rival king or razing his keep. At the year's end, whoever holds more villages wins.

## Play a friend

Tap **Play a friend**, then **Host a match**, and send the link or the five-letter code. The host plays blue, the guest plays red.

The two browsers talk through free public MQTT test relays (`broker.emqx.io` and `broker.hivemq.com`). Match data on them is public and there is no promise of uptime, which is fine for a demo but not for a release. The host's browser runs the match, so if the host closes the page, the match ends.

If two phones can't find each other, open `check.html` on both. It tests the relays from that phone and says what works.

When you change any file in `src/`, raise the version everywhere it appears: `version.json`, `VERSION` in `src/main.js`, and `index.html` and `check.html` (the `?v=` numbers and the title screen). Phones keep old copies, and players on an older version then update themselves. If the messages between players change, raise `PROTO` in `src/main.js` too.

## Code

| File | What it does |
| --- | --- |
| `src/sim.js` | All the rules: map, seasons, riders, fighting, food. No drawing. |
| `src/ai.js` | The rival king. He obeys the same rider rules as the player. |
| `src/art.js` | Pixel art, drawn in code. |
| `src/music.js` | The theme and sound effects, played live by the browser. |
| `src/net.js` | The connection between two players. |
| `src/title.js`, `src/main.js` | Title screen, drawing, touch controls and panels. |
| `tools/simulate.js` | Plays whole matches without a screen: `node tools/simulate.js 30 1` |

See [DESIGN.md](DESIGN.md) for the design brief.
