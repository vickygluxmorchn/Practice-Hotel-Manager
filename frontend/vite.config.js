import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const root = fileURLToPath(new URL('.', import.meta.url));

// Two pages:
//   /login.html  staff sign-in (the page you start from)
//   /admin.html  the manager dashboard (requires a signed-in staff account)
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(root, 'index.html'),
        login: resolve(root, 'login.html'),
        admin: resolve(root, 'admin.html'),
      },
    },
  },
});
