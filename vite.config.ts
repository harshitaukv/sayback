import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React app lives in client/. In development, API calls are proxied to the Express server.
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: {
    outDir: '../dist/client',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
