import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'JAYARASA_');
  const proxy = {
    '/api': { target: env.JAYARASA_API_TARGET || 'http://localhost:8080', changeOrigin: true },
  };

  return { plugins: [react()], server: { proxy }, preview: { proxy } };
});
