import { defineConfig } from 'vite';

// Хост предпросмотра передаётся через переменную окружения PREVIEW_HOST (не хранится в файле).
const allowedHosts = process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : [];

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3002,
    strictPort: true,
    allowedHosts,
  },
  preview: {
    host: '0.0.0.0',
    port: 3002,
    allowedHosts,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
});
