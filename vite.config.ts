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
          // Match whole package folders: a bare '/react/' also matched
          // '@tiptap/react/', pulling the whole editor into vendor-react and
          // creating a chunk cycle that left React undefined at startup.
          const isPkg = (name: string) => id.includes(`/node_modules/${name}/`);
          if (
            isPkg('react') ||
            isPkg('react-dom') ||
            isPkg('react-router-dom') ||
            isPkg('react-router') ||
            isPkg('scheduler')
          ) {
            return 'vendor-react';
          }
          if (id.includes('@tanstack/react-query') || id.includes('@tanstack/react-table')) {
            return 'vendor-tanstack';
          }
          // Tiny helpers shared by ProseMirror (docs) and CodeMirror (markdown
          // editor). Left alone they land in the CodeMirror chunk and the docs
          // page downloads the whole editor just to reach them.
          if (isPkg('crelt') || isPkg('w3c-keyname') || isPkg('style-mod')) {
            return 'vendor-editor-shared';
          }
          if (id.includes('md-editor-rt')) {
            return 'vendor-md-editor';
          }
          if (id.includes('@codemirror/lang-')) {
            return 'vendor-codemirror-langs';
          }
          if (id.includes('@lezer')) {
            return 'vendor-lezer';
          }
          if (id.includes('codemirror')) {
            return 'vendor-codemirror-core';
          }
          if (id.includes('react-quill') || id.includes('/quill/') || id.includes('parchment')) {
            return 'vendor-quill';
          }
          // Kept apart so a page that only formats dates doesn't download the
          // calendar and the maps library with it
          if (id.includes('/moment/')) {
            return 'vendor-moment';
          }
          if (id.includes('react-big-calendar')) {
            return 'vendor-calendar';
          }
          if (id.includes('leaflet')) {
            return 'vendor-leaflet';
          }
          if (id.includes('/exceljs/')) {
            return 'vendor-excel';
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
