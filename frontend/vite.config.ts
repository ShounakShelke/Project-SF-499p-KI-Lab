import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    react({
      babel: {
        plugins: [
          [
            '@stylexjs/babel-plugin',
            {
              dev: mode === 'development',
              runtimeInjection: true,
              genConditionalClasses: true,
              treeshaking: true,
              unstable_moduleResolution: {
                type: 'commonJS',
                rootDir: path.resolve(__dirname),
              },
            },
          ],
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
}));
