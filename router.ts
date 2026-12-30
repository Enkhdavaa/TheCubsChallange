import { Router } from "@oak/oak";

export const router = new Router();

// Where the game used to be; public/_redirects does this on Cloudflare
router.redirect("/game.html", "/", 301);
