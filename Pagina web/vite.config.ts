import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// "npm run build" compila dos veces: el sitio y, con isSsrBuild, el programa que escribe las páginas
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  build: { manifest: !isSsrBuild, copyPublicDir: !isSsrBuild },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
}));
