// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The public address. Set SITE_URL in the Vercel project once a domain is chosen.
const site = process.env.SITE_URL ?? 'https://forgeloop-site.vercel.app';

export default defineConfig({
  site,
  devToolbar: { enabled: false },
  // Compression drops the space where a line break meets a link; keep text as written.
  compressHTML: false,
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
});
