# A Year to Reign

A medieval pixel-art RTS for mobile. Your orders travel by rider, and every match lasts one year.

**Status:** first playable demo, one on one or two on two, against the computer or friends online. A match lasts up to 16 minutes.

## Play

Play it at https://joikerlol.github.io/riders-and-seasons/

To run it yourself, open `index.html` through any web server, for example `python3 -m http.server` in this folder. There is nothing to build or install.

- Tap a squad, then tap where it should go. Drag to look around and pinch to zoom.
- Troops inside the king's ring obey at once. Others wait for a rider, who can be cut down on the way. Workers never need a rider.
- Spearmen beat knights, knights beat archers, archers beat spearmen.
- Workers either grow food in fields or dig gold at the mines near the river, and can switch at any time. The season multiplies the harvest (spring 2x, summer and autumn 1x, winter 0.5x) but not the mine. The mines are neutral: each has room for two teams, from any side. Workers cannot fight.
- The side holding fewer villages earns extra gold until it catches up.
- Squads heal inside a village of their own team, or half as fast beside their own castle. A king resting at his castle is inside it: nobody can touch him there while it stands, his orders still carry, and it is the only place he heals.
- Any squad can build a scout tower (80 gold, two at most) where it stands. Troops near it obey at once, riders to squads beyond it start there, and it warns of enemies. Rivals can burn it.
- The king is fragile. He rides past enemies and fights only when told to charge one, and takes 50% more harm while he fights. Trebuchets break in seconds when any squad reaches them.
- Troops hit 25% harder near their own castle, inside the coloured ring shown while a squad is picked.
- Fog of war can be switched on or off for each match. The land and buildings always show, but enemy troops and riders only near your own squads, villages, towers and castle. Allies share their sight.
- Every soldier can damage a castle, slowly. Castles never repair themselves. Squads ordered to attack a building ignore the king and keep striking it.
- A market (120 gold, one per castle) trades gold and food. Each deal worsens the price for a while, and rivals can burn it.
- The trebuchet is the most expensive unit and can be built from summer on. It only strikes castles, from outside their archers' range, and must stand still to set up.
- Win by killing the rival king or razing his keep. At the year's end, whoever holds more villages wins.
- In two on two, a fallen lord's men and villages pass to his ally. A team loses when both its lords have fallen.

## Play friends

Tap **Play friends**, host one on one or two on two, and send the link or the five-letter code. In two on two, up to four people pick seats, and the computer plays any seat left empty. If someone drops out, the computer takes over after 20 seconds and hands the seat back when they return.

The two browsers talk through free public MQTT test relays (`broker.emqx.io` and `broker.hivemq.com`). Match data on them is public and there is no promise of uptime, which is fine for a demo but not for a release. The host's browser runs the match, so if the host closes the page, the match ends.

If two phones can't find each other, open `check.html` on both. It tests the relays from that phone and says what works.

When you change any file in `src/`, raise the version everywhere it appears: `version.json`, `VERSION` in `src/main.js`, and `index.html` and `check.html` (the `?v=` numbers and the title screen). Phones keep old copies, and players on an older version then update themselves. If the messages between players change, raise `PROTO` in `src/main.js` too.

## Code

| File | What it does |
| --- | --- |
| `src/sim.js` | All the rules: map, seasons, riders, fighting, food. No drawing. |
| `src/ai.js` | The rival king. He obeys the same rider rules as the player. |
| `src/art.js` | Pixel art, drawn in code. |
| `src/village.js` | The villages: farmhouse, windmill and barn, in every season. |
| `src/guide.js` | The How to Play pages. |
| `src/music.js` | The theme and sound effects, played live by the browser. |
| `src/net.js` | The connection between two players. |
| `src/title.js`, `src/main.js` | Title screen, drawing, touch controls and panels. |
| `tools/balance.js` | Finds what is too strong: unit value, even-gold fights and one-trick strategies: `node tools/balance.js 10 duel all` |
| `tools/simulate.js` | Plays whole matches without a screen: `node tools/simulate.js 30 1 duel` or `... teams` |

See [DESIGN.md](DESIGN.md) for the design brief.

Numerals: cut from Fira Sans, SIL Open Font License 1.1 (see `tools/digits.py`).
