import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Base path supports both root/relative hosting (Vercel, Netlify, local preview)
// and subpath hosting on GitHub Pages via VITE_BASE_PATH="/<repo-name>/".
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const base = env.VITE_BASE_PATH || './';

  return {
    base,
    plugins: [react()],
  };
});
