import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/wow-augment-chess/' : '/',
  server: {
    port: 5173,
  },
}));
