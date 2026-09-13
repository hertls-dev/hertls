import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0'
  },
  build: {
    /**
     * The icon artwork files are 400–850KB each and trip the default 500KB warning, whose advice
     * is to split them out with a dynamic import — which is exactly how they are already loaded.
     * They are data, fetched only when an export needs that one set at that one weight, and they
     * never enter the chunk the app boots from. The limit is raised rather than the warning
     * ignored, so a genuinely oversized *app* chunk still gets flagged.
     */
    chunkSizeWarningLimit: 900
  }
});
