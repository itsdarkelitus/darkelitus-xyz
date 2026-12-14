
import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://darkelitus.xyz',
  integrations: [
    vue({ devtools: false }),
    sitemap(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
