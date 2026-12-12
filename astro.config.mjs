// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  // Absolute URLs for og:image and canonical. Swap when a real domain exists.
  site: 'https://portfolio-ariezdayson10-5242s-projects.vercel.app',

  vite: {
    plugins: [tailwindcss()]
  },

  integrations: [react()]
});
