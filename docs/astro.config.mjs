import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import keystatic from '@keystatic/astro';

const isDevServer = ['dev', 'start'].includes(process.env.npm_lifecycle_event);

export default defineConfig({
  site: 'https://rixabhh.github.io',
  base: '/',
  output: isDevServer ? 'server' : 'static',
  integrations: [
    react(),
    tailwind({
      applyBaseStyles: false,
    }),
    isDevServer && keystatic(),
  ].filter(Boolean),
  vite: {
    worker: {
      format: 'es',
    },
  },
  transitions: true,
});
