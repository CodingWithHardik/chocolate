# How it works

## The one trick

Every pixel of the card PNGs in `public/` becomes a small 3D cube. A card is about 7,900 cubes drawn in one call, and one vertex shader moves them all: flying together, bursting, melting, being bitten. Change a PNG and the game changes with it.

Everything else on screen comes from the same drawings: the colours, the frame around the page, the striped wrapper, the shop.

## Where things are

`src/game/` is plain TypeScript and three.js. It knows nothing about React.

| File | Does |
|---|---|
| `cards.ts` | The nine cards, their odds, their numbers, and the text in a gift link |
| `art.ts` | Reads the PNGs into cubes |
| `voxels.ts` | The shader, and one card or bar made of cubes |
| `paper.ts` | The striped paper behind a card, which pours in like chocolate |
| `stage.ts` | Canvas, camera, animation timing, photos |
| `look.ts` | Where the player looks: motion sensor, mouse or finger |
| `hunt.ts` | The loose cards: floating, being grabbed, running away |
| `outside.ts` | Cards at real coordinates |
| `shop.ts` | The chocolate shop you see without a camera |
| `sound.ts` | Every sound, made in code. There are no audio files |
| `box.ts` | The saved cards, in the browser's local storage |
| `game.ts` | Puts it together: which screen, what happens next |

`src/components/` is React. It shows buttons and text for `game.state` and calls methods on the game. It never touches the 3D.

## Numbers worth changing

| What | Where |
|---|---|
| How long to hold each card | `hunt.ts` |
| Odds of foil and gold | `rollFinish` in `cards.ts` |
| When the giant bar falls | `keep` in `game.ts` |
| How close you must be outdoors | `REACH` in `hunt.ts` |
| Cards per area outdoors | `outside.ts` |

## Outdoor cards

The map is cut into squares of about 60 metres. The square's coordinates and today's date go into a random number generator that always gives the same answer for the same input. So everybody near you sees the same cards, and there is no server.

## Why it is like this

- **No sign-in to play.** People at a demo get one or two minutes. The login code is still there and shows up once its keys are set.
- **Cards live in the browser.** No database to set up. A gift is only a link: the card's numbers are in it.
- **Hold instead of tap.** Holding the hand on a moving card is a small chase. Tapping it was over at once.
- **A shop when there is no camera.** Many people say no to the camera, and laptops at a stall often point at nothing. The game is complete either way.
- **The giant bar after two cards**, so a short visit still ends big.
- **Only colours and shapes from the drawings.** New screens should use the same pixel size (`--u` in `globals.css`) and the same reds, blues and golds.

## Good to know

- `next dev` puts the running game in `window.game` and the saved cards in `window.box`. `game.stage.advance(1 / 60)` moves the game one frame, which helps when testing.
- After 90 seconds without input the game goes back to the front page, ready for the next visitor.
- **New player** in the box empties it.
- iPhones ask for motion access after the first tap. If somebody says no, they can drag.
- The reviewer page and `/api/requests` are placeholders for now.
