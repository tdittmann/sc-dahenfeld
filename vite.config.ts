/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/**
 * Strict Content-Security-Policy for the built app: only the app itself and the API origin
 * (articles, images and team logos come from the club website). Ionic needs inline styles.
 * Added only to the build: the dev server needs a websocket for hot reload.
 */
function csp(apiBase: string): Plugin {
  const api = new URL(apiBase).origin;
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api}`,
    "font-src 'self'",
    `connect-src 'self' ${api}`,
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  return {
    name: 'scd-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head' },
    ],
  };
}

// Capacitor serves the build from `webDir` (capacitor.config.json: "www"), so the output folder
// stays the same as in the Angular app.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiBase = env.VITE_API_BASE || 'https://sc-dahenfeld.de/api/index.php/v1/';

  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

  return {
    plugins: [vue(), csp(apiBase)],
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      outDir: 'www',
      emptyOutDir: true,
      target: ['es2020', 'safari14', 'chrome90'],
    },
    test: {
      // API/store tests run in Node (Node's fetch rejects jsdom's AbortSignal); DOM tests opt in
      // with `// @vitest-environment jsdom` at the top of the file.
      environment: 'node',
      globals: false,
      setupFiles: ['tests/setup.ts'],
      include: ['tests/**/*.spec.ts'],
      env: { VITE_API_BASE: 'https://api.test/v1/' },
      server: { deps: { inline: ['@ionic/vue', '@ionic/core'] } },
    },
  };
});
