import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

declare const process: { env: Record<string, string | undefined> };

// Extra host names are supplied per run (e.g. a preview URL), so no environment
// specific host is ever committed to the repository.
const extraHosts = (process.env.VITE_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

export default defineConfig(({ command }) => ({
  // A production build uses relative asset paths, so the same files work from
  // any folder — GitHub Pages serves this app from /the-piano-app/.
  base: command === 'build' ? './' : '/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    ...(extraHosts.length ? { allowedHosts: extraHosts } : {}),
  },
}));
