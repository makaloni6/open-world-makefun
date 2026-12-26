# Kindlemoor: The Lamplighter's Road

[![Best open world game](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/makaloni6/open-world-makefun/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/makaloni6/open-world-makefun/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

![Wren stands in Candlewick square, weighing two ways to grey Mount Hollowhorn](screenshots/1-candlewick-square.jpg)

A third-person open world for desktop browsers. The great lamps of Kindlemoor have gone out and the colour has gone with
them. You are Wren, the last lamplighter. Light a lamp and its light rolls out over the land, and everything it touches
comes back: towns, fields, sea and the map itself. Your goal is always on screen: bring colour back to the island, with the
next place to go, what to do there and every way of getting there.

![Colour rolls out from Wick Mill and reaches the rooftops of Candlewick](screenshots/2-colour-returns.jpg)

## Play

```bash
node serve.ts
```

Open <http://localhost:8080> in desktop Chrome. There is nothing to install or build, and the game makes no network requests.

| Key | Does |
| --- | --- |
| W A S D, mouse | Walk or steer, look around |
| Shift, Space | Run, jump (Space again in the air opens the kitewing) |
| E | Talk, gather, ride, step off. Hold it to light a lamp |
| H | Whistle for the windrover |
| M, T | Island map, switch between road and trail |
| P | Pause |

## The island

- **One seamless island, 1.6 km across**, from orchards and deep wood to red terraces, a snow peak and an outer isle.
- **Two towns** of jettied timber houses, shops and market stalls: Candlewick round its bell tower and fountain, and
  Saltmere on its quay.
- **Twelve landmarks** you can see from far off and walk up to. Six of them hold a great lamp.
- **Six tasks.** After the first, take the next four in any order. Each lamp gives you something that changes how you
  travel. When all five outer lamps burn, a causeway rises to the Hearth Spire.
- **Choose your way.** A fingerpost for each way there names it and gives its time, how much of your flame the dark will burn
  and how many things are still to find beside it. Roads are lamplit. Trails are shorter and dark. From a height, the kitewing is a third way.
- **Three ways to travel besides walking:** the windrover, a cart that sails the roads; skiffs at the docks; and the kitewing. The wind helps or hinders the cart and the boats.
- **Ten residents** with work, hints and gossip to share, neighbours out on their errands, and sheep and gulls who have none.
- **24 old sparks** hidden off the roads. Each makes your lantern burn longer.
- An ending, then free roaming or a fresh start. Your journey is kept in the browser.

## How it is made

Hand-written JavaScript modules and WebGL 2, with no libraries. The terrain, buildings, characters, map and sound are all generated in code.

| Folder | Holds |
| --- | --- |
| `game/src/world` | The atlas of places and roads, the terrain and route finding |
| `game/src/models` | The two towns, landmarks, trees, people and craft |
| `game/src/render` | The WebGL 2 renderer, with a finish for each material: tile, stone, timber, brass, glass |
| `game/src/play` | Movement, craft, lamps, tasks, ways there, townsfolk and sound |
| `game/src/ui` | The HUD, minimap and island map |

`main.ts` packs the entry: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

MIT licensed.
