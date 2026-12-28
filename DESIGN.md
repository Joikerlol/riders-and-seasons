# A Year to Reign: design brief

A medieval RTS for phones, in pixel art. Your orders travel by rider, and every match lasts one year.

## The twist

**Orders travel by messenger.** The king is a real unit on the map. Troops near him obey at once. Troops farther away wait for a rider to reach them, and enemies can intercept that rider.

**A match is one year.** The seasons change the map and the economy, and they give every match a natural ending.

**Why they work together:** you plan ahead instead of tapping fast. Example: you send a rider to call your army back before the river thaws and strands it, and he is ambushed on the road.

## Messengers

- The king has a command radius. Orders inside it are instant.
- Orders outside it send a rider, who is visible on the map with his route drawn.
- If the rider is killed, the order is lost and the troops carry on with their last one.
- Moving the king toward the front speeds up command but puts him at risk.

**Main risk:** delay could feel like lag. The rider and route must always be visible, and delays should last a few seconds.

## Seasons

| Season | Harvest | Effect on play |
| --- | --- | --- |
| Spring | 2x | Rivers are open and block movement, so only the bridges cross. The time to fill your stores. |
| Summer | 1x | The fords open and roads are at their best. The main season for campaigns. |
| Autumn | 1x | The last normal harvest before winter. |
| Winter | 0.5x | Rivers freeze into new attack routes. Armies far from home freeze. |

## Fighting

With equal gold, spearmen beat knights, knights beat archers and archers beat spearmen, each with a good part of the army left. `tools/balance.js` checks this.

The king is a weak fighter who should stay behind his army. Resting at his castle puts him inside it, safe until it falls. Squads heal in their own team's villages, or half as fast beside their own castle, and the king only inside his castle, so holding ground matters after every fight.

Scout towers extend the king's ring. A squad builds one where it stands, they warn of approaching enemies, and rivals can burn them.

## Food and siege

- All food comes from workers, a unit you command like any other, except that they obey from anywhere without a rider. They work at fixed fields beside villages and castles, take a few seconds to set up, and cannot fight. Raiding them starves a rival.
- Food is spent in two ways only: raising soldiers (35 for spearmen or archers, 70 for knights, 100 for a trebuchet) and healing them. Healing costs the same food per man as raising him, in a village or at the castle. The king heals free. Villages across the river do not heal anyone: supplies do not reach that far, so an army deep in enemy land has to come home to recover. A sign beside each village flag shows which kind it is. With no food, squads stop healing but suffer nothing else. Squads used to eat all the time, which made fields look idle from summer on.
- There is a gold mine near the river for each player, with room for two teams of workers. The mines are neutral, so whoever controls the far bank can work those too. A team digs 18 gold a minute in any season, so the natural rhythm is to farm in spring and mine in winter. In the code, workers are still called `farmer`.
- Each squad has a stance, changed at once without a rider. Defensive (the default) follows an enemy up to 4 tiles from its post or road, then turns back. Aggressive chases until he is dead, lost in the fog, or the player says otherwise, and stays where the hunt ends. Computer squads have no stance: they give up 7 to 9 tiles from their post.
- Matches against the computer are written down on the device (`src/record.js`) and can be shared as a text file from the end screen. `tools/analyze.js` reads one.
- Everyone starts with two teams of workers, 240 gold and 110 food, and no soldiers. What army to raise, or whether to raise workers first, is the first decision.
- From summer, the castle of a lord who holds no village loses 2 health a second.
- The hard computer picks one of nine plans in secret at the start of a one-on-one match (hold, ambush, rush, flank, pincer, siege, boom, cavalry, volley; two on two always uses hold). A plan only changes its opening and first strike, and it goes back to hold when it is losing badly. In all of them the army stands at the forward village, fights as one on one enemy squad at a time, and retakes lost villages together. When winning it keeps the ground it took and camps just outside the enemy castle's reach, only badly hurt squads leave to heal, and a trebuchet is bought when it is winning and waits at the front.
- Known weakness, left in on purpose for now: it often attacks the castle at the start of summer before its trebuchet and full army are ready, which can let a beaten player back in.
- `tools/rivals` holds practice opponents copied from recorded matches.
- Each player can lead 2 teams of workers, plus 1 for every village held.
- Early leads used to decide matches: the side ahead on villages at 4 minutes won 96% of simulated games. Villages now pay less and the castle more. For a while the side behind also earned extra gold; that was dropped, because nobody should be paid for playing badly, and because it mostly dragged matches out to a tie. Comebacks should come from outplaying the rival.
- Castles never repair themselves, so a siege that fails still counts.
- The king has 90 health and takes 50% more harm while fighting, so any full squad beats him alone. He never starts a fight himself: tapping the ground makes him ride past enemies, tapping an enemy makes him charge.
- A trebuchet has 40 health, so one squad that reaches it ends the siege within seconds. It needs guards. Left alone it breaks a full castle in about a minute and a half.
- Soldiers hit 25% harder within 208 map pixels (13 tiles) of their own standing castle, exactly as far as the castle sees in fog, so a lord who falls behind can still make a stand. In two on two only his own castle counts.
- Fog of war hides enemy troops and riders, never land or buildings, so a player always knows where to go but not what waits there. Sight in map pixels: tower 230, castle 208, archers and knights 170, spearmen and king 150, village 140, trebuchet and riders 110, workers 90. A squad that loses its target goes to where it last saw it. Computer players live by the same fog. In online matches the host's browser still sends the whole field, so the fog is a courtesy between friends, not protection from cheating.
- Spearmen cost 70 gold. At 60, an army of nothing but spearmen beat the normal computer 87% of the time.
- Every soldier can damage a castle, but its archers make that costly. Trebuchets are the safe way.
- A market is bought during the match, not given at the start, so it is a choice against raising squads. It stands at a fixed spot beside the castle, takes 15 seconds to build and can be burned. 50 gold buys 32 food, or 50 food sells for 22 gold. Each deal makes the next one about 12% worse, and prices recover over time, so it covers shortages but never replaces farmers.
- The trebuchet is the most expensive unit, available from summer so nobody wins by a spring rush. It is slow, must stand still to set up, outranges a castle and only strikes castles.

## Mobile controls

- Everything is playable with thumbs, with no precise tapping.
- Players select squads, not single soldiers.
- Tap a squad, then tap a target. Drag to move the camera and pinch to zoom.

## Look and sound

- Simple pixel art with clear silhouettes that read on a small screen.
- One palette per season, so the time of year is obvious at a glance.
- One classy medieval main theme, "Candlelight in the Keep": harp, flute, mellow strings and bells, with no buzzing synth tones. Pieces for each season and for sieges are written and can come later.

## Playable demo

Two maps, one on one and two on two, against the computer or friends online, over one 16 minute year. It includes a light economy (gold, food, villages and farms), five kinds of unit, riders, all four seasons and three difficulty levels.

It answers one question: **is commanding by messenger fun?** If not, we change the delay, the king's ring or the idea itself before building more.

Choices made for the demo, all open to change:

- It runs in the browser.
- A year is 16 minutes, four per season. The river freezes 20 seconds into winter and thaws 45 seconds before the end.
- It works in portrait and landscape.
- If a king dies, his side loses. In two on two, his men and villages pass to his ally instead.
- Up to four friends can play online with a short code.

## Still to decide

- Whether to stay in the browser or move to app stores
- Campaign, and how far to take multiplayer beyond friend matches
- More maps, factions and buildings
