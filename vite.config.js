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
    rollupOptions: {
      output: {
        // 무거운 라이브러리만 따로 떼어 청크를 나눈다. React 계열은 나누면 청크 초기화 순서가
        // 엉켜 화면이 비는 일이 있어(createContext undefined) 건드리지 않는다.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('three')) return 'vendor-three';
          if (id.includes('pdfjs') || id.includes('jspdf')) return 'vendor-pdf';
          if (id.includes('firebase')) return 'vendor-firebase';
          return undefined;
        },
      },
    },
    // gzip 크기 리포트는 빌드 속도만 늦추고, 이 환경에서는 간헐적 SIGSEGV 로 빌드를 죽였다
    // (2026-12-16 배포가 두 번 중단됨). 산출물에는 영향이 없어 끈다.
    reportCompressedSize: false,
  },
});
