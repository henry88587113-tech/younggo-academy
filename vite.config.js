import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// 플레이온(영고) — Base44 독립(Standalone) 빌드
// GitHub Pages: https://henry88587113-tech.github.io/younggo-academy/
export default defineConfig({
  base: '/younggo-academy/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2000,
  },
});
