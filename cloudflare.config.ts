import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "joetorreggiani-site",
    compatibilityDate: "2026-10-06",
    // Attach the custom domain. Requires the zone active in the Cloudflare
    // account (nameservers switched at Namecheap). See INFRA-IDS.local.md
    // for the migration state.
    domains: ["joetorreggiani.com"],
    observability: {
      enabled: true,
    },
    assets: {
      // Serve the generated 404.html with a 404 status for unknown paths.
      notFoundHandling: "404-page",
    },
  },
});
