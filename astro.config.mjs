// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  // Absolute URLs for og:image and canonical. Swap when a real domain exists.
  site: 'https://portfolio-chi-two-t09ziu4bvr.vercel.app',

  vite: {
    plugins: [tailwindcss()]
  },

  integrations: [react()]
});