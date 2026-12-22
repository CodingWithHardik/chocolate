# Wild Chocolate

Pokemon Card Stuff but for Chocolate.

Chocolate cards are loose around you. Look around with your camera, hold your hand on one before it runs, then keep it, eat it, melt it into a better one or give it to a friend.

## The idea

- Random lat/lon for different levels of chocolate card
- Read the camera and show it in the site
- Track the user's position and direction
- If a card is within sight, render it in 3D above the camera screen, with its size and skew based on position and direction

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). It works without any setup.

Camera, motion sensors and location only work over HTTPS or on `localhost`. To try it on a phone, deploy it or put an HTTPS tunnel in front of it.

### Hack Club sign-in (optional)

Put these in `.env.local`, which git ignores. With them set, the box shows a sign-in link.

```
HACKCLUB_CLIENT_ID=
HACKCLUB_CLIENT_SECRET=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:3000
```

## How to play

| | Laptop | Phone |
|---|---|---|
| Look around | Mouse to the side, or arrow keys | Turn around with the phone, or drag |
| Grab a card | Keep the hand on it | Keep it in the middle |
| Eat | Click it | Tap it |

- **Go hunting**: cards in the room around you, over your camera. Without a camera you are in the chocolate shop.
- **Hunt outside**: cards at real coordinates near you. They change every day and everybody nearby sees the same ones. Get within 40 metres to grab one.
- **Milk, white, dark**: easy, harder, hardest. Each comes plain, in foil or in gold. That makes nine to find.
- **Catch two** and something big falls from the ceiling.
- **Three of the same** melt into one better card. **Eat three** for a sugar rush.
- **Give it away**: your friend scans the code and the card leaves your box.

Cards are saved in the browser, so there is no account and no server to run.

## Code

[docs/how-it-works.md](docs/how-it-works.md) explains where everything is and why.

Built with Next.js, React and three.js. The cards are drawn in Aseprite; the `.ase` files are in `public/`.
