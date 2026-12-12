import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/react-router-dom/') ||
            id.includes('/react-router/')
          ) {
            return 'vendor-react';
          }
          if (id.includes('@tanstack/react-query') || id.includes('@tanstack/react-table')) {
            return 'vendor-tanstack';
          }
          if (
            id.includes('md-editor-rt') ||
            id.includes('react-quill') ||
            id.includes('codemirror')
          ) {
            return 'vendor-editors';
          }
          if (
            id.includes('react-big-calendar') ||
            id.includes('/moment/') ||
            id.includes('leaflet')
          ) {
            return 'vendor-calendar-maps';
          }
          if (id.includes('/xlsx/')) {
            return 'vendor-xlsx';
          }
          if (
            id.includes('lucide-react') ||
            id.includes('framer-motion') ||
            id.includes('react-toastify')
          ) {
            return 'vendor-ui';
          }
          return undefined;
        },
      },
    },
  },
});
