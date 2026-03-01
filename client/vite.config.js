import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    proxy: {
      '/api': { target: 'https://localhost:3000', secure: false, changeOrigin: true },
      '/ws':  { target: 'wss://localhost:3000',  secure: false, ws: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
