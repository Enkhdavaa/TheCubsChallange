import { handleApi } from "./api.ts";
import { Env } from "./bindings.ts";

// Cloudflare runs this for /api/; everything else is a file from dist/
export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return new URL(request.url).pathname.startsWith("/api/")
      ? handleApi(request, env)
      : env.ASSETS.fetch(request);
  },
};
