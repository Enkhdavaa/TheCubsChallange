# The Cubs Challenge

The holiday challenge page (`index.html`) and The Cubs Run Club, a running game
(`game.html`).

## Working on it

- `deno task dev` starts the site on http://localhost:5173
- `deno task leaderboard` adds the leaderboard, with its own test database (needs
  Node 22.19 or newer). Without it the game works, but hides the leaderboard
- `deno task check` and `deno task build` are what CI runs

## Hosting

The site runs on Cloudflare, with the leaderboard:
https://thecubschallenge.cubs-run-club.workers.dev

The setup is in `wrangler.jsonc` and `src/worker`. Scores are in the D1 database
`cubs-leaderboard`, which was created to stay in the EU. To publish by hand:

```bash
npx wrangler@4 deploy
```

After adding a file to `migrations/`, update the database before publishing:

```bash
npx wrangler@4 d1 migrations apply cubs-leaderboard --remote
```

To publish on every push to master instead, connect this repository in the
Cloudflare dashboard: Workers & Pages, `thecubschallenge`, Settings, Builds. Leave
the build command empty and keep `npx wrangler deploy` as the deploy command.

### The old address

Deno Deploy still serves the site too, without the leaderboard, until it
[shuts down in April 2027](https://deno.com/blog/cloudflare). Best times, stars
and outfits are kept per address in each player's browser, so they start again on
the new one. Once nobody uses the old address, `server.ts`, `router.ts`, the
`deploy` section of `deno.json` and the `@oak/oak` import can go.

## Leaderboard

Players join with a nickname that everyone can see. The database holds the
nickname, outfit, best times and when they were set. A secret key in the player's
browser proves who they are; only its hash is stored. "Leave" deletes everything.

The server checks that a run could have been played: it took long enough, was
never faster than the game allows, and didn't use more energy than there was
(`src/worker/verifyRun.ts`). Someone determined can still fake a believable time.
When changing speeds, energy or courses, check that real runs still get through.

To remove someone:

```bash
npx wrangler@4 d1 execute cubs-leaderboard --remote --command "DELETE FROM scores WHERE player_id = (SELECT id FROM players WHERE name = 'NAME'); DELETE FROM players WHERE name = 'NAME'"
```
