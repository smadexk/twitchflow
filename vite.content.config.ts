import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Content scripts cannot be ES modules, so they are bundled separately as a single IIFE.
export default defineConfig({
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, 'src/content/index.ts'),
      name: 'TwitchFlowContent',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
  },
});
