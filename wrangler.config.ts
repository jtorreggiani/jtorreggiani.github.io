import { defineWranglerConfig } from "wrangler/experimental-config";

// Jekyll's production build output (JEKYLL_ENV=production bundle exec jekyll
// build — see the `build`/`deploy` recipes in justfile). Jekyll output is plain
// static files, so no framework switch is needed: the Worker serves _site/ as-is.
// NOTE: the build is NOT run by `cf deploy` — always deploy via `just deploy`,
// which builds first. A bare `cf deploy` uploads whatever _site/ contains.
export default defineWranglerConfig({
  "assetsDirectory": "_site",
});
