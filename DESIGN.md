# Riders and Seasons: design brief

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

| Season | Effect on play |
| --- | --- |
| Spring | Rivers are open and block movement. Fields are planted. |
| Summer | Roads are at their best. The main season for campaigns. |
| Autumn | The harvest comes in and decides who can eat in winter. |
| Winter | Rivers freeze into new attack routes. Armies far from food starve. |

## Mobile controls

- Everything is playable with thumbs, with no precise tapping.
- Players select squads, not single soldiers.
- Tap a squad, then tap a target. Drag to move the camera and pinch to zoom.

## Look and sound

- Simple pixel art with clear silhouettes that read on a small screen.
- One palette per season, so the time of year is obvious at a glance.
- One classy medieval main theme to start. Seasonal variations of it can come later.

## First prototype

One small map with a king, two squads, one enemy squad, riders and a river that freezes. No economy, menus or multiplayer.

It answers one question: **is commanding by messenger fun?** If not, we change the delay, the king's radius or the idea itself before building more.

## Still to decide

- Engine, and whether to launch in the browser or in app stores first
- Match length
- Portrait or landscape
- What happens when a king dies
- Single-player, multiplayer or both
