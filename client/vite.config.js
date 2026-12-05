import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // En dev, /api/... est redirigé vers le backend (évite les problèmes CORS).
    proxy: { '/api': 'http://localhost:3000' },
  },
});
