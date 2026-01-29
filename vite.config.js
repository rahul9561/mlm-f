import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['viem'], // ✅ prevent Vite from trying to optimize viem
  },
server: {
    host: true,  // ✅ Allows external devices to connect (required for ngrok/mobile)
    allowedHosts: ['.ngrok-free.app'],  // ✅ Allows any ngrok domain
  },
});
