import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router-dom/') ||
            id.includes('node_modules/@remix-run/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            id.includes('node_modules/html2pdf.js/') ||
            id.includes('node_modules/jspdf/') ||
            id.includes('node_modules/html2canvas/') ||
            id.includes('node_modules/canvg/') ||
            id.includes('node_modules/dompurify/') ||
            id.includes('node_modules/fflate/')
          ) {
            return 'vendor-pdf';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/axios/') || id.includes('node_modules/react-hot-toast/')) {
            return 'vendor-utils';
          }
        },
      },
    },
  },
});
