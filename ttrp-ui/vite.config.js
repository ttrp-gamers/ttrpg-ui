import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  const backendBaseUrl = (
    env.VITE_BACKEND_BASE_URL || 'http://localhost:8080'
  ).replace(/\/+$/, '');

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: backendBaseUrl,
          changeOrigin: true,
        },
      },
    },
    resolve: {
      alias: {
        'react': path.resolve(import.meta.dirname, './node_modules/react'),
        'react-dom': path.resolve(import.meta.dirname, './node_modules/react-dom'),
      },
    },
  };
});