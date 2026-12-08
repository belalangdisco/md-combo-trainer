import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5178,
    proxy: {
      '/mdm-api': {
        target: 'https://www.masterduelmeta.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/mdm-api/, ''),
      },
    },
  },
});
